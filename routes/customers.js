const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { pool } = require('../db');
const { hashPassword, makeSalt, verifyPassword, createSession, destroySession, requireCustomer } = require('../auth');
const { tryTemplateOrDrop } = require('../whatsapp');
const { uploadImage } = require('../storage');

const TPL_PASSWORD_RESET = process.env.WHATSAPP_TEMPLATE_PASSWORD_RESET || 'password_reset';

// Accepts a Pakistani mobile number in ANY of the common ways someone might
// type it - "03001234567", "3001234567", "923001234567", "+923001234567",
// with spaces/dashes in between - and returns it in ONE canonical form
// (03XXXXXXXXX) if and only if it's actually a valid-shaped mobile number.
// Returns null for anything else (too short, too long, landline-shaped,
// random junk). This is what closes off "just add an extra digit to dodge
// the duplicate-account check" - a 12-digit number is rejected outright as
// an invalid number, not silently accepted as if it were a different real
// person's number. It's a FORMAT check, not proof the number is reachable
// or that this person owns it - actually verifying that would need SMS/
// WhatsApp OTP delivery, a bigger feature than requested here.
function normalizePakMobile(raw) {
  if (!raw) return null;
  let digits = String(raw).replace(/[^0-9]/g, '');
  if (digits.startsWith('0092')) digits = digits.slice(2);
  if (digits.startsWith('92') && digits.length === 12) digits = '0' + digits.slice(2);
  if (digits.length !== 11) return null;
  if (!digits.startsWith('03')) return null;
  return digits;
}

function publicFields(row) {
  return {
    id: row.id, name: row.name, shop_name: row.shop_name, phone: row.phone, whatsapp: row.whatsapp,
    address: row.address, customer_type: row.customer_type, account_type: row.account_type || 'business',
    verified: row.verified !== false, // NULL (pre-migration rows) counts as verified too
    verification_expires_at: row.verification_expires_at || null,
  };
}

// 6 digits, never starts with 0.
function generateVerificationCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}
const VERIFICATION_TTL_MS = 30 * 60 * 60 * 1000; // 30 hours

// Short, easy-to-type temporary password: e.g. "K7QX9PLM"
function generateTempPassword() {
  return crypto.randomBytes(6).toString('hex').toUpperCase().slice(0, 8);
}

// POST /api/customers/signup
// body: { customer_type: 'new'|'old', account_type: 'business'|'personal', name, shop_name, phone, whatsapp, address, password }
// shop_name/phone/address only required when customer_type is 'new' - same
// rule the old per-order form used to apply, just asked once now. shop_name
// specifically is only required (and only meaningful) for a 'business'
// account - a 'personal' (home) account skips it entirely.
router.post('/signup', async (req, res, next) => {
  try {
    const { customer_type, account_type, name, shop_name, phone, whatsapp, address, password } = req.body;
    if (customer_type !== 'new' && customer_type !== 'old') {
      return res.status(400).json({ error: 'Please select whether you are a new or existing customer.' });
    }
    const accountType = account_type === 'personal' ? 'personal' : 'business';
    if (!name || !name.trim()) return res.status(400).json({ error: 'Please enter your name.' });
    if (!whatsapp || !whatsapp.trim()) return res.status(400).json({ error: 'Please enter your WhatsApp number.' });
    const normalizedWhatsapp = normalizePakMobile(whatsapp);
    if (!normalizedWhatsapp) {
      return res.status(400).json({ error: 'Please enter a valid Pakistani mobile number (e.g. 03001234567).' });
    }
    let normalizedPhone = '';
    if (customer_type === 'new' && phone) {
      normalizedPhone = normalizePakMobile(phone);
      if (!normalizedPhone) {
        return res.status(400).json({ error: 'Please enter a valid Pakistani mobile number for Phone (e.g. 03001234567).' });
      }
    }
    if (!password || password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    if (customer_type === 'new' && (!phone || !address)) {
      return res.status(400).json({ error: 'Phone number and address are required.' });
    }
    if (customer_type === 'new' && accountType === 'business' && !shop_name) {
      return res.status(400).json({ error: 'Shop name is required.' });
    }

    const existing = await pool.query('SELECT id FROM customers WHERE whatsapp=$1', [normalizedWhatsapp]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'An account with this WhatsApp number already exists. Please log in instead.' });
    }

    const salt = makeSalt();
    const hash = hashPassword(password, salt);
    // Account is created and logged in RIGHT NOW - signup never blocks on
    // verification. verified=false + a code + a 30-hour deadline just ride
    // along; the shop frontend shows the "enter your code" banner, and the
    // Admin Portal / DMS are where the Owner/Manager SEE the code to go
    // WhatsApp it to the customer themselves.
    const code = generateVerificationCode();
    const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS);
    const { rows } = await pool.query(
      `INSERT INTO customers (customer_type, account_type, name, shop_name, phone, whatsapp, address, password_hash, password_salt, verified, verification_code, verification_expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,FALSE,$10,$11) RETURNING *`,
      [customer_type, accountType, name.trim(), accountType === 'business' ? (shop_name || '').trim() : '', normalizedPhone, normalizedWhatsapp, (address || '').trim(), hash, salt, code, expiresAt]
    );
    const token = await createSession('customer', rows[0].id);
    res.json({ token, customer: publicFields(rows[0]) });
  } catch (err) { next(err); }
});

// POST /api/customers/login - body: { whatsapp, password }
router.post('/login', async (req, res, next) => {
  try {
    const { whatsapp, password } = req.body;
    const normalized = normalizePakMobile(whatsapp) || (whatsapp || '').trim();
    const { rows } = await pool.query('SELECT * FROM customers WHERE whatsapp=$1', [normalized]);
    const account = rows[0];
    if (!account || !verifyPassword(password || '', account.password_hash, account.password_salt)) {
      return res.status(401).json({ error: 'WhatsApp number or password is incorrect.' });
    }
    // Password's right, but the 30-hour window to enter the verification
    // code ran out first - no normal session; send them to the code-entry
    // screen (POST /verify-login), which needs password AND code together.
    const isExpiredUnverified = account.verified === false && account.verification_expires_at && new Date(account.verification_expires_at) < new Date();
    if (isExpiredUnverified) {
      return res.status(403).json({ error: 'Your verification code expired. Please enter the code sent to your WhatsApp to continue.', needs_verification: true });
    }
    if (account.blocked) {
      return res.status(403).json({ error: 'Your account has been disabled. Please contact us.' });
    }
    const token = await createSession('customer', account.id);
    res.json({ token, customer: publicFields(account) });
  } catch (err) { next(err); }
});

router.post('/logout', async (req, res) => {
  await destroySession((req.headers.authorization || '').replace('Bearer ', '').trim());
  res.json({ ok: true });
});

// POST /api/customers/verify-login - body: { whatsapp, password, code }
// For an account PAST its 30-hour window (login refused it with
// needs_verification): needs the password AND the code the Owner/Manager
// WhatsApp'd them. Success marks the account verified for good.
router.post('/verify-login', async (req, res, next) => {
  try {
    const { whatsapp, password, code } = req.body;
    const normalized = normalizePakMobile(whatsapp) || (whatsapp || '').trim();
    const { rows } = await pool.query('SELECT * FROM customers WHERE whatsapp=$1', [normalized]);
    const account = rows[0];
    if (!account || !verifyPassword(password || '', account.password_hash, account.password_salt)) {
      return res.status(401).json({ error: 'WhatsApp number or password is incorrect.' });
    }
    if (account.verified) {
      const token = await createSession('customer', account.id);
      return res.json({ token, customer: publicFields(account) });
    }
    if (!code || !String(code).trim()) return res.status(400).json({ error: 'Please enter your verification code.' });
    if (String(code).trim() !== account.verification_code) return res.status(400).json({ error: 'That code is incorrect.' });
    const { rows: updated } = await pool.query('UPDATE customers SET verified=TRUE, verification_code=NULL WHERE id=$1 RETURNING *', [account.id]);
    const token = await createSession('customer', account.id);
    res.json({ token, customer: publicFields(updated[0]) });
  } catch (err) { next(err); }
});

// POST /api/customers/me/verify - body: { code }
// Account still WITHIN its 30-hour window and logged in: the "enter your
// code" banner posts here. Wrong code just errors and lets them retry.
router.post('/me/verify', requireCustomer, async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM customers WHERE id=$1', [req.customerId]);
    const account = rows[0];
    if (!account) return res.status(404).json({ error: 'Account not found.' });
    if (account.verified) return res.json({ customer: publicFields(account) });
    const { code } = req.body;
    if (!code || !String(code).trim()) return res.status(400).json({ error: 'Please enter your verification code.' });
    if (String(code).trim() !== account.verification_code) return res.status(400).json({ error: 'That code is incorrect.' });
    const { rows: updated } = await pool.query('UPDATE customers SET verified=TRUE, verification_code=NULL WHERE id=$1 RETURNING *', [account.id]);
    res.json({ customer: publicFields(updated[0]) });
  } catch (err) { next(err); }
});

router.get('/me', requireCustomer, async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM customers WHERE id=$1', [req.customerId]);
    if (!rows[0]) return res.status(404).json({ error: 'Account not found.' });
    if (rows[0].blocked) return res.status(403).json({ error: 'Your account has been disabled. Please contact us.' });
    res.json({ customer: publicFields(rows[0]) });
  } catch (err) { next(err); }
});

// GET /api/customers/me/orders - the shopper's own order history, newest
// first, each with its line items - powers the storefront's "My Orders".
router.get('/me/orders', requireCustomer, async (req, res, next) => {
  try {
    const { rows: orders } = await pool.query('SELECT * FROM orders WHERE customer_id=$1 ORDER BY order_date DESC', [req.customerId]);
    const { rows: items } = await pool.query(
      `SELECT oi.* FROM order_items oi JOIN orders o ON oi.order_id = o.id WHERE o.customer_id=$1 ORDER BY oi.id`,
      [req.customerId]
    );
    const byOrder = {};
    for (const it of items) { (byOrder[it.order_id] = byOrder[it.order_id] || []).push(it); }
    res.json({ orders: orders.map(o => ({ ...o, items: byOrder[o.id] || [] })) });
  } catch (err) { next(err); }
});

// PUT /api/customers/me - lets a shopper fix their shop name / phone /
// address later. WhatsApp number is not editable here since it is the
// login identifier - changing it would need its own verification step.
router.put('/me', requireCustomer, async (req, res, next) => {
  try {
    const { name, shop_name, phone, address } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'Please enter your name.' });
    let normalizedPhone = '';
    if (phone) {
      normalizedPhone = normalizePakMobile(phone);
      if (!normalizedPhone) return res.status(400).json({ error: 'Please enter a valid Pakistani mobile number for Phone (e.g. 03001234567).' });
    }
    const { rows } = await pool.query(
      `UPDATE customers SET name=$1, shop_name=$2, phone=$3, address=$4 WHERE id=$5 RETURNING *`,
      [name.trim(), (shop_name || '').trim(), normalizedPhone, (address || '').trim(), req.customerId]
    );
    res.json({ customer: publicFields(rows[0]) });
  } catch (err) { next(err); }
});

// PUT /api/customers/me/password - change password from inside the account
// (Settings). Requires the current password so a stolen/left-open session
// can't be used to lock the real owner out.
router.put('/me/password', requireCustomer, async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body;
    if (!current_password) return res.status(400).json({ error: 'Please enter your current password.' });
    if (!new_password || new_password.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters.' });

    const { rows } = await pool.query('SELECT * FROM customers WHERE id=$1', [req.customerId]);
    const account = rows[0];
    if (!account || !verifyPassword(current_password, account.password_hash, account.password_salt)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const salt = makeSalt();
    const hash = hashPassword(new_password, salt);
    await pool.query('UPDATE customers SET password_hash=$1, password_salt=$2 WHERE id=$3', [hash, salt, req.customerId]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// POST /api/customers/forgot-password - body: { whatsapp }
// A plain (non-hashed) password is never stored anywhere, so the original
// password can't be recovered or sent back - instead this generates a new
// temporary password and saves it. It shows up in the admin panel under
// Settings -> Password Resets, so the store owner can forward it to the
// customer on WhatsApp themselves.
// Always returns the same generic message, whether or not the number is
// registered, so this can't be used to check which numbers have accounts.
router.post('/forgot-password', async (req, res, next) => {
  try {
    const whatsapp = normalizePakMobile(req.body.whatsapp) || (req.body.whatsapp || '').trim();
    if (!whatsapp) return res.status(400).json({ error: 'Please enter your WhatsApp number.' });

    const { rows } = await pool.query('SELECT * FROM customers WHERE whatsapp=$1', [whatsapp]);
    const account = rows[0];
    // Only ever creates a request (and only ever appears in the admin's
    // Password Resets list) when this WhatsApp number matches a real,
    // non-blocked account - a random/unregistered number produces nothing
    // for the admin to see, so there's nothing to accidentally hand out.
    if (account && !account.blocked) {
      // A short cooldown stops the same number from being spammed to keep
      // invalidating the real owner's password over and over.
      const recent = await pool.query(
        `SELECT id FROM password_resets WHERE customer_id=$1 AND created_at > NOW() - INTERVAL '5 minutes'`,
        [account.id]
      );
      if (recent.rows.length === 0) {
        const tempPassword = generateTempPassword();
        const salt = makeSalt();
        const hash = hashPassword(tempPassword, salt);
        await pool.query('UPDATE customers SET password_hash=$1, password_salt=$2 WHERE id=$3', [hash, salt, account.id]);
        await pool.query(
          `INSERT INTO password_resets (customer_id, whatsapp, customer_name, temp_password) VALUES ($1,$2,$3,$4)`,
          [account.id, account.whatsapp, account.name, tempPassword]
        );
        // Try to deliver it automatically first (see whatsapp.js for the
        // exact template to create in Meta's WhatsApp Manager) - the row
        // just inserted above stays either way, as a record AND as a
        // fallback the Admin Portal's "Password Resets" list can still show
        // (marked "sent" or not) in case the automatic send fails for this
        // number for any reason.
        const { rows: storeRows } = await pool.query('SELECT store_name FROM store_settings WHERE id=1');
        const storeName = storeRows[0]?.store_name || 'Our Store';
        const sent = await tryTemplateOrDrop(account.whatsapp, TPL_PASSWORD_RESET, [tempPassword, storeName]);
        if (sent) {
          await pool.query(`UPDATE password_resets SET sent=true WHERE customer_id=$1 AND temp_password=$2`, [account.id, tempPassword]);
        }
      }
    }
    res.json({ ok: true, message: 'If this WhatsApp number has an account, a new password is ready - our team will send it to you on WhatsApp shortly.' });
  } catch (err) { next(err); }
});

// ---- Favorites / Wishlist ----

// GET /api/customers/me/favorites - product ids the shopper has saved,
// plus the full product rows (only active ones - a favorite pointing at a
// since-removed product just quietly stops showing up).
router.get('/me/favorites', requireCustomer, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.* FROM favorites f JOIN products p ON p.id = f.product_id
       WHERE f.customer_id=$1 AND p.active=true ORDER BY f.created_at DESC`,
      [req.customerId]
    );
    res.json({ products: rows });
  } catch (err) { next(err); }
});

// POST /api/customers/me/favorites - body: { product_id }
router.post('/me/favorites', requireCustomer, async (req, res, next) => {
  try {
    const productId = Number(req.body.product_id);
    if (!productId) return res.status(400).json({ error: 'Missing product.' });
    await pool.query(
      `INSERT INTO favorites (customer_id, product_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
      [req.customerId, productId]
    );
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// DELETE /api/customers/me/favorites/:productId
router.delete('/me/favorites/:productId', requireCustomer, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM favorites WHERE customer_id=$1 AND product_id=$2', [req.customerId, req.params.productId]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---- Returns ----

// POST /api/customers/me/upload-image - body: { data: "data:image/...;base64,...", filename }
// One photo per call (bill / product photo for a return request). The
// storefront shrinks the photo first, so it stays well under the host's
// request-size limit; storage.js enforces a 3MB cap regardless.
router.post('/me/upload-image', requireCustomer, async (req, res, next) => {
  try {
    const { data } = req.body;
    if (!data) return res.status(400).json({ error: 'No photo received.' });
    const url = await uploadImage(data, 'return-' + req.customerId);
    res.json({ url });
  } catch (err) { next(err); }
});

const RETURN_REASONS = ['Damaged / broken', 'Wrong item received', 'Expired / near expiry', 'Quantity mismatch', 'Quality issue', 'Other'];
const isHttpUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u) && u.length < 1000;

// GET /api/customers/me/returns - the shopper's own return requests.
router.get('/me/returns', requireCustomer, async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM return_requests WHERE customer_id=$1 ORDER BY created_at DESC', [req.customerId]);
    res.json({ returns: rows });
  } catch (err) { next(err); }
});

// POST /api/customers/me/returns
// body: { order_id, items: [{ order_item_id, quantity }], reason, details, bill_image, photos: [] }
router.post('/me/returns', requireCustomer, async (req, res, next) => {
  try {
    const { order_id, items, reason, details, bill_image, photos } = req.body;
    if (!Number.isInteger(Number(order_id))) return res.status(400).json({ error: 'Please choose the order you want to return items from.' });
    if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: 'Select at least one item to return.' });
    if (!RETURN_REASONS.includes(reason)) return res.status(400).json({ error: 'Please choose a reason for the return.' });
    if (!isHttpUrl(bill_image)) return res.status(400).json({ error: 'Please attach a photo of your bill.' });
    const photoList = Array.isArray(photos) ? photos.filter(isHttpUrl).slice(0, 3) : [];

    const { rows: oRows } = await pool.query('SELECT * FROM orders WHERE id=$1 AND customer_id=$2', [Number(order_id), req.customerId]);
    const order = oRows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.status !== 'confirmed') return res.status(400).json({ error: 'Only confirmed orders can be returned.' });

    const { rows: sRows } = await pool.query('SELECT return_window_days FROM store_settings WHERE id=1');
    const windowDays = (sRows[0] && sRows[0].return_window_days) || 7;
    const since = new Date(order.confirmed_at || order.order_date);
    if (Date.now() - since.getTime() > windowDays * 86400000) {
      return res.status(400).json({ error: `The ${windowDays}-day return window for this order has closed. Please contact us on WhatsApp.` });
    }

    const { rows: open } = await pool.query(`SELECT id FROM return_requests WHERE order_id=$1 AND status IN ('pending','approved')`, [order.id]);
    if (open.length) return res.status(400).json({ error: `You already have an open return request (#${open[0].id}) for this order.` });

    const { rows: oi } = await pool.query('SELECT * FROM order_items WHERE order_id=$1', [order.id]);
    const picked = [];
    for (const it of items) {
      const line = oi.find((x) => x.id === Number(it.order_item_id));
      if (!line) return res.status(400).json({ error: 'One of the selected items is not part of this order.' });
      const have = Number(line.confirmed_quantity != null ? line.confirmed_quantity : line.quantity);
      const qty = Number(it.quantity);
      if (!(qty > 0) || qty > have) return res.status(400).json({ error: `Invalid quantity for ${line.product_name} (you received ${have}).` });
      if (picked.some((x) => x.order_item_id === line.id)) continue;
      picked.push({ order_item_id: line.id, product_name: line.product_name, unit: line.unit, quantity: qty, price: Number(line.price) });
    }
    if (!picked.length) return res.status(400).json({ error: 'Select at least one item to return.' });

    const { rows: cRows } = await pool.query('SELECT * FROM customers WHERE id=$1', [req.customerId]);
    const cust = cRows[0] || {};
    const { rows } = await pool.query(
      `INSERT INTO return_requests (order_id, customer_id, customer_name, whatsapp, phone, items, reason, details, bill_image, photos)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [order.id, req.customerId, cust.name || order.customer_name, cust.whatsapp || order.whatsapp, cust.phone || order.phone,
        JSON.stringify(picked), reason, String(details || '').trim().slice(0, 1000), bill_image, JSON.stringify(photoList)]
    );
    res.json({ return: rows[0] });
  } catch (err) { next(err); }
});

module.exports = router;
