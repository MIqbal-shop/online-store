const { Pool } = require('pg');

// ============================================================================
// Uses Postgres (meant to be a free Supabase project), NOT a local SQLite
// file like the DMS uses - a Render *free* web service has NO persistent
// disk, so any local file (including a SQLite .db file) is wiped every time
// the service redeploys, restarts, or wakes up from sleep. A real hosted
// database is the only way orders/products actually survive on the free
// tier. Set DATABASE_URL (Supabase gives you this) as an environment
// variable - see README.md for exact steps.
// ============================================================================

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set - the app cannot start without it. See README.md.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Supabase's pooled connection requires SSL; rejectUnauthorized:false is
  // the standard/expected setting for their managed certs.
  ssl: { rejectUnauthorized: false },
});

async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_auth (
      id INTEGER PRIMARY KEY DEFAULT 1,
      username TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      api_key TEXT NOT NULL,
      CONSTRAINT single_row CHECK (id = 1)
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      price NUMERIC NOT NULL DEFAULT 0,
      unit TEXT DEFAULT '',
      image TEXT,
      description TEXT,
      active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      customer_type TEXT,
      customer_name TEXT,
      shop_name TEXT,
      phone TEXT,
      whatsapp TEXT,
      address TEXT,
      status TEXT DEFAULT 'new',
      order_date TIMESTAMP DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
      product_name TEXT,
      quantity NUMERIC,
      unit TEXT,
      price NUMERIC
    )
  `);
  // Real shopper accounts - signed up once, logged in on every future visit.
  // customer_type is asked at sign-up (are you already one of our
  // distributor's customers, or brand new to us) and reused for every
  // order after that, instead of being asked again each time.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS customers (
      id SERIAL PRIMARY KEY,
      customer_type TEXT DEFAULT 'new',
      name TEXT NOT NULL,
      shop_name TEXT,
      phone TEXT,
      whatsapp TEXT UNIQUE NOT NULL,
      address TEXT,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  // Orders now link back to the account that placed them (their profile is
  // still snapshotted onto customer_name/shop_name/etc at order time, so a
  // later profile edit never rewrites order history).
  await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_id INTEGER REFERENCES customers(id)`);

  // Phone verification - NOT sent automatically via any WhatsApp API. A
  // 6-digit code is generated at signup and shown to the Owner/Manager in
  // the Admin Portal AND in DMS (synced via /api/orders/feed/verifications,
  // see routes/feed.js) - a real person reads it and WhatsApps it to the
  // customer themselves, from their own phone. This is what proves the
  // number is really theirs, without needing the Meta Business API at all.
  // DEFAULT TRUE on `verified` is deliberate: every customer who already
  // existed before this column was added is grandfathered in as verified;
  // only customers who sign up AFTER this ships get verified=false
  // explicitly at signup time.
  await pool.query(`ALTER TABLE customers ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT TRUE`);
  await pool.query(`ALTER TABLE customers ADD COLUMN IF NOT EXISTS verification_code TEXT`);
  // TIMESTAMPTZ (not plain TIMESTAMP): this is compared against NOW() and
  // against JS Dates, so it has to mean one exact instant regardless of the
  // server's / session's timezone (a plain TIMESTAMP would silently be off by
  // the UTC offset anywhere the app ran in a non-UTC timezone, e.g. locally
  // in Pakistan).
  await pool.query(`ALTER TABLE customers ADD COLUMN IF NOT EXISTS verification_expires_at TIMESTAMPTZ`);
  // If an earlier deploy already created it as plain TIMESTAMP, convert it in
  // place (its values were written as UTC wall-clock time by the Vercel/
  // Supabase runtime, hence AT TIME ZONE 'UTC'). A no-op once it's TIMESTAMPTZ.
  try {
    const { rows: colRows } = await pool.query(
      `SELECT data_type FROM information_schema.columns WHERE table_name='customers' AND column_name='verification_expires_at'`
    );
    if (colRows[0] && colRows[0].data_type === 'timestamp without time zone') {
      await pool.query(`ALTER TABLE customers ALTER COLUMN verification_expires_at TYPE TIMESTAMPTZ USING verification_expires_at AT TIME ZONE 'UTC'`);
    }
  } catch (e) {
    console.error('[db] verification_expires_at timezone migration skipped:', e.message);
  }

  // Login sessions live here, NOT in server memory - this app runs on
  // serverless (Vercel), where each request can land on a different,
  // independent instance with its own blank memory. A token created by one
  // instance would be invisible to another, so "logged in" would randomly
  // flicker to "please log in again". Storing sessions in Postgres means
  // every instance checks the same source of truth.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      kind TEXT NOT NULL,           -- 'admin' | 'customer'
      subject_id INTEGER,           -- customer id (null for the single admin account)
      expires_at TIMESTAMP NOT NULL
    )
  `);

  // Optional multi-level packing for a product - mirrors how the DMS
  // itself thinks about stock: a product can be sold as a single simple
  // unit, OR as Carton+Pieces, OR as Carton+Box+Pieces, each level with its
  // own price. packing_type picks which of these applies; the unused price
  // columns for whichever mode isn't selected just stay NULL.
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS packing_type TEXT DEFAULT 'single'`);
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS price_carton NUMERIC`);
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS price_box NUMERIC`);
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS price_piece NUMERIC`);
  // Superseded by packing_type/price_carton/price_box/price_piece above -
  // drop if they exist from an earlier version of this schema.
  await pool.query(`ALTER TABLE products DROP COLUMN IF EXISTS unit_2`);
  await pool.query(`ALTER TABLE products DROP COLUMN IF EXISTS price_2`);
  // Store branding - editable from the admin panel (Settings tab), so the
  // shop name/tagline/logo can be changed any time without touching code.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS store_settings (
      id INTEGER PRIMARY KEY DEFAULT 1,
      store_name TEXT DEFAULT 'IQBAL TRADER',
      tagline TEXT DEFAULT 'Order directly from your shop',
      logo_image TEXT,
      CONSTRAINT single_row CHECK (id = 1)
    )
  `);
  const seed = await pool.query('SELECT id FROM store_settings WHERE id=1');
  if (seed.rows.length === 0) {
    await pool.query(`INSERT INTO store_settings (id, store_name, tagline) VALUES (1, 'IQBAL TRADER', 'Order directly from your shop')`);
  }

  // Homepage banner (shown above the products, fades out as the customer
  // scrolls down) and the shop's public contact details shown alongside it.
  // Stored as JSON lists now (multiple banner photos that auto-rotate, and
  // up to a few WhatsApp/phone/email entries) - the older single-value
  // columns are kept so nothing already saved is lost; the API falls back
  // to them the first time it reads an empty list.
  await pool.query(`ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS banner_image TEXT`);
  await pool.query(`ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS contact_whatsapp TEXT`);
  await pool.query(`ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS contact_phone TEXT`);
  await pool.query(`ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS contact_email TEXT`);
  await pool.query(`ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS banner_images JSONB DEFAULT '[]'::jsonb`);
  await pool.query(`ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS contact_whatsapp_list JSONB DEFAULT '[]'::jsonb`);
  await pool.query(`ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS contact_phone_list JSONB DEFAULT '[]'::jsonb`);
  await pool.query(`ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS contact_email_list JSONB DEFAULT '[]'::jsonb`);

  // The number the floating "chat with us" button (bottom-right, on every
  // screen) opens - deliberately its own separate setting from the
  // Contact-dropdown numbers above, since the owner wants control over
  // which specific number that particular always-visible button goes to,
  // independent of whatever's listed under "Contact".
  await pool.query(`ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS floating_whatsapp TEXT`);

  // Forgot-password requests - a customer can't recover their old password
  // (only a secure hash of it is ever stored), so "forgot password" instead
  // generates a new temporary one here. Since there's no WhatsApp API wired
  // up, the admin sees it in the panel and forwards it to the customer
  // manually (Settings -> Password Resets).
  await pool.query(`
    CREATE TABLE IF NOT EXISTS password_resets (
      id SERIAL PRIMARY KEY,
      customer_id INTEGER REFERENCES customers(id) ON DELETE CASCADE,
      whatsapp TEXT NOT NULL,
      customer_name TEXT,
      temp_password TEXT NOT NULL,
      sent BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  // In-stock toggle (admin flips this per product - no numeric quantity
  // tracking, just "can customers order this right now or not") and an
  // optional category, used for the storefront's search/filter bar.
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS in_stock BOOLEAN DEFAULT TRUE`);
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS category TEXT DEFAULT ''`);
  // Brand / manufacturer name (e.g. "Bona Papa") - separate from category
  // (e.g. "Diapers") so the storefront can filter by either one.
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS company TEXT DEFAULT ''`);

  // A whole-number percent (e.g. 15 for "15% off"), applied to every price
  // (piece/box/carton alike) - see unitOptions()/applyDiscount() in
  // public/store.js. 0 or NULL means "no discount", the normal case for
  // most products - a badge and struck-through price only appear on the
  // storefront when this is actually set above 0.
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS discount_percent INTEGER DEFAULT 0`);

  // Optional note a customer can attach at checkout (e.g. "deliver after 5pm").
  await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS note TEXT DEFAULT ''`);

  // Lets the admin block a problem account from logging in, without
  // deleting their history.
  await pool.query(`ALTER TABLE customers ADD COLUMN IF NOT EXISTS blocked BOOLEAN DEFAULT FALSE`);
  // account_type distinguishes a shop/business account (asks for shop
  // name, used for bulk/wholesale-style ordering) from a personal/home
  // account (no shop name needed) - chosen once at sign-up.
  await pool.query(`ALTER TABLE customers ADD COLUMN IF NOT EXISTS account_type TEXT DEFAULT 'business'`);

  // Wishlist - a simple join table, one row per (customer, product) they've
  // saved. No extra columns needed; the primary key doubles as the
  // "already saved?" check.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS favorites (
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TIMESTAMP DEFAULT NOW(),
      PRIMARY KEY (customer_id, product_id)
    )
  `);

  // Ratings/reviews - covers a specific product (product_id set) as well as
  // general feedback about the service/website as a whole (target_type
  // 'general', product_id null). customer_name is snapshotted at review
  // time so it still reads fine even if the account is later renamed.
  // Each customer can leave only ONE review per product, and only one
  // general review - submitting again edits their existing one instead of
  // piling up duplicates (enforced by the two partial unique indexes below).
  await pool.query(`
    CREATE TABLE IF NOT EXISTS reviews (
      id SERIAL PRIMARY KEY,
      target_type TEXT NOT NULL DEFAULT 'product', -- 'product' | 'general'
      product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      customer_name TEXT,
      rating INTEGER NOT NULL,
      comment TEXT DEFAULT '',
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS reviews_one_per_customer_product
    ON reviews (customer_id, product_id) WHERE target_type = 'product'
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS reviews_one_general_per_customer
    ON reviews (customer_id) WHERE target_type = 'general'
  `);

  // ---- Order confirmation with quantity adjustments, kept in sync across
  // whichever side confirms it (Admin Portal here, or the DMS app later) ----
  //
  // quantity on order_items always stays exactly what the customer asked
  // for - it's never overwritten, so "what did they order" is never lost.
  // confirmed_quantity is filled in ONLY at confirm time: normally it's set
  // equal to quantity (nothing changed), but if the shop can't fully cover
  // an item, it's set to whatever amount is actually being sent instead.
  // Any difference between quantity and confirmed_quantity is what
  // "altered" on the order flags, and it's what the bill and the WhatsApp
  // change-notice message are built from - never the original ordered
  // amount. NULL means "not confirmed yet".
  await pool.query(`ALTER TABLE order_items ADD COLUMN IF NOT EXISTS confirmed_quantity NUMERIC`);
  await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS altered BOOLEAN DEFAULT FALSE`);
  // confirmed_via records which system actually pressed the confirm/cancel
  // button ('admin' = Admin Portal, 'dms' = the DMS app) purely for
  // reference - either one is equally able to do it, and whichever happens
  // first is simply what sticks, since both write to this same table.
  await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS confirmed_via TEXT`);
  await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMP`);

  // "Under review" - a not-yet-decided staging step: staff proposed some
  // (possibly adjusted) quantities and messaged the customer about them,
  // but haven't actually confirmed the order yet. review_quantity is what
  // was proposed; it's separate from confirmed_quantity, which only gets
  // set once the order is genuinely finalized. Kept in this same database
  // (not just one app's local state) so it's visible - and settable -
  // from both the Admin Portal and the DMS app equally, same as
  // confirm/cancel already are.
  await pool.query(`ALTER TABLE order_items ADD COLUMN IF NOT EXISTS review_quantity NUMERIC`);
  await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS review_pending BOOLEAN DEFAULT FALSE`);

  // ---- Customer deletion, with a mandatory 48-hour cool-off ----
  //
  // Deleting a customer account is a two-step, admin-only action:
  //   1. Admin requests deletion -> pending_deletion=true, deletion_requested_at=NOW().
  //      Admin can cancel this at any time (clears both fields again).
  //   2. Only once 48 hours have passed does the actual DELETE endpoint do
  //      anything - it's rejected outright before that, even if called
  //      directly. There's no auto-delete: after the 48 hours the admin
  //      panel simply stops offering "Cancel" and instead asks for one
  //      final Yes/No, and nothing is removed until that Yes actually
  //      happens.
  // Deleting the customer row cascades (via the FK below) to their orders,
  // order_items, favorites, and reviews - on both this site AND the DMS
  // app, since the DMS only ever mirrors what this database has.
  await pool.query(`ALTER TABLE customers ADD COLUMN IF NOT EXISTS pending_deletion BOOLEAN DEFAULT FALSE`);
  await pool.query(`ALTER TABLE customers ADD COLUMN IF NOT EXISTS deletion_requested_at TIMESTAMP`);

  // orders.customer_id originally had no ON DELETE behaviour (NO ACTION),
  // which would block deleting a customer who has any order history.
  // Re-create the constraint with CASCADE so removing the customer removes
  // their orders (and, via order_items' own CASCADE, their order lines)
  // in one step.
  await pool.query(`ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_customer_id_fkey`);
  await pool.query(`ALTER TABLE orders ADD CONSTRAINT orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE`);

  // Tombstone of recently-deleted order ids - the DMS app only ever PULLS
  // from /api/orders/feed (it never gets pushed to), so without this it
  // would keep whatever copy of a deleted order it already synced. The
  // feed route includes recent entries from here so the DMS can remove its
  // own local copy on its very next sync. 60 days matches the feed's own
  // order window, so this never needs pruning beyond that.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS deleted_order_ids (
      order_id INTEGER PRIMARY KEY,
      deleted_at TIMESTAMP DEFAULT NOW()
    )
  `);

  // Admin can hide a review (e.g. abusive, spam, or just unfair) without
  // permanently deleting it - hidden ones are excluded from the storefront
  // and from the average-rating calculation, but stay visible to the admin
  // so they can be unhidden later. A separate, permanent Delete is still
  // available too.
  await pool.query(`ALTER TABLE reviews ADD COLUMN IF NOT EXISTS hidden BOOLEAN DEFAULT FALSE`);

  // "Notify me when back in stock" requests, raised from the storefront on
  // an out-of-stock product. One row per customer+product (re-requesting
  // just refreshes it - see the ON CONFLICT in routes/public.js), so the
  // admin panel's Stock Alerts tab can show one clean list with a ready
  // WhatsApp link per person to message once restocked.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS stock_notify_requests (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      customer_name TEXT,
      whatsapp TEXT,
      notified BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS stock_notify_one_per_customer_product
    ON stock_notify_requests (customer_id, product_id)
  `);

  // Multiple photos per product (up to a few), stored as Supabase Storage
  // URLs (not base64) - see storage.js. `image` stays as the single
  // "cover" photo (images[0]) so every existing query/UI that only reads
  // `image` keeps working untouched; `images` is the fuller gallery.
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'::jsonb`);
  // ---- Returns ----
  // A customer can ask to return items from a confirmed order (within the
  // return window), attaching a photo of the bill. The admin approves or
  // rejects it; on approval the admin picks HOW the goods come back
  // ('self' = customer brings them to the address, 'tcs' = customer sends
  // them by TCS/courier to the address) and the address + instructions are
  // shown to the customer on their Returns page. Policy text, window and
  // the receiving address are editable from the admin panel (Returns tab).
  await pool.query(`ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS return_policy TEXT`);
  await pool.query(`ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS return_window_days INTEGER DEFAULT 7`);
  await pool.query(`ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS return_address TEXT`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS return_requests (
      id SERIAL PRIMARY KEY,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      customer_name TEXT,
      whatsapp TEXT,
      phone TEXT,
      items JSONB NOT NULL DEFAULT '[]'::jsonb,
      reason TEXT,
      details TEXT,
      bill_image TEXT,
      photos JSONB DEFAULT '[]'::jsonb,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_note TEXT,
      return_method TEXT,
      return_address TEXT,
      return_phone TEXT,
      courier TEXT,
      tracking_no TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
}

module.exports = { pool, init };
