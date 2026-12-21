/* =====================================================================
   IQBAL TRADER - storefront (public/store.js)

   One-page app: every "page" is a hash route (#/products, #/cart ...)
   rendered into <main id="view">. All data still comes from the existing
   backend - nothing is hard-coded except wording and brand colours:
     GET  /api/store-info, /api/products, /api/reviews/summary, /api/reviews
     POST /api/customers/signup | login | logout | verify-login
     GET  /api/customers/me, /me/orders, /me/favorites, /me/notify-requests
     PUT  /api/customers/me, /me/password
     POST /api/orders, /api/reviews, /api/products/:id/notify-me
   ===================================================================== */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const money = (n) => 'Rs ' + Math.round(Number(n) || 0).toLocaleString('en-US');

  /* ---------------- Settings you may want to edit ---------------- */
  const CONFIG = {
    // false = anyone can browse the shop and only needs an account to place an
    // order / save favourites. true = the old behaviour (login screen first).
    REQUIRE_LOGIN_TO_BROWSE: false,
    // Shown in the announcement bar, cart and FAQ.
    FREE_SHIPPING_MIN: 2000,
    // Paste your page links here; an icon with an empty link is not shown.
    SOCIAL: { facebook: '', youtube: '', instagram: '' },
    // Colour theme: 'classic' (blue), 'emerald' (green + gold), 'royal' (purple + pink + gold), 'sunset' (teal + coral + cream), 'fire' (red + yellow + orange), 'electric' (bright blue + orange + aqua), 'candy' (pink + yellow + violet).
    THEME: 'classic',
    HERO_AUTOPLAY_MS: 6500,
    PAGE_SIZE: 24,
  };

  /* Brand look & feel. A product belongs to a brand when its "company" field
     contains `match`. Optional logo files go in public/brands/<slug>.png -
     until you add them a clean text wordmark is shown instead. */
  const BRANDS = [
    { slug: 'bona-papa', match: 'bona', name: 'Bona Papa', short: 'Baby Care & Paper Products', tag: 'Care for Your Little One', desc: 'Baby care and paper products made gentle for your little one.', h1: 'Gentle Care', h2: 'For Your Little One', b1: '#e8283a', b2: '#b3121f', wc: '#e8283a', wm: 'bona' },
    { slug: 'king', match: 'king', name: 'KING', short: 'Household Cleaning Products', tag: 'Clean & Fresh Everyday', desc: 'Household cleaning products that keep every corner sparkling.', h1: 'Clean & Fresh', h2: 'Every Day', b1: '#1146b8', b2: '#0a2a78', wc: '#e11d2e', wm: 'king' },
    { slug: 'parisa', match: 'parisa', name: 'PARISA', short: 'Detergents & Home Care', tag: 'Beauty with Care', desc: 'Detergents and home care products with a fresh, lasting fragrance.', h1: 'Beauty', h2: 'With Care', b1: '#6dae1e', b2: '#3d7a0f', wc: '#4c8f12', wm: 'parisa' },
    { slug: 'viking', match: 'viking', name: 'VIKING', short: 'Mosquito Control Products', tag: 'Protection You Can Trust', desc: 'Mosquito control products that protect your family day and night.', h1: 'Protection', h2: 'You Can Trust', b1: '#7a2bd0', b2: '#4b1491', wc: '#e11d2e', wm: 'viking' },
  ];
  const GENERIC_THEME = { b1: '#12307f', b2: '#0a1f5c', wc: '#0a1f5c', wm: 'generic', tag: 'Trusted Quality', short: 'Quality products' };

  /* ---------------- Language (English / Urdu) ---------------- */
  const I18N = {
    en: {
      annShipping: 'Free Shipping on Orders Above Rs. 2000', annOriginal: '100% Original Products', annSupport: '24/7 Customer Support',
      logoTag: 'Your Trusted Distribution Partner', searchProducts: 'Search for products...',
      navHome: 'Home', navBrands: 'Our Brands', navProducts: 'Products', navAbout: 'About Us', navContact: 'Contact Us', navTrack: 'Track Order', navFaq: 'FAQ', navOffers: 'Special Offers',
      wishlist: 'Wishlist', cart: 'Cart', account: 'Account', login: 'Login', myAccount: 'My Account', myOrders: 'My Orders', logOut: 'Log out',
      resetPassword: 'Reset password', resetPasswordNote: "Enter the WhatsApp number on your account. We'll send a new password to it.",
      whatsappNumber: 'WhatsApp number', sendNewPassword: 'Send new password',
      shopNow: 'Shop Now', viewAll: 'View All', viewAllBrands: 'View All Brands', viewAllProducts: 'View All Products',
      addToCart: 'Add to Cart', inStock: 'In Stock', outOfStock: 'Out of Stock', rateThis: 'Rate this',
      notifyText: 'Want a WhatsApp message when this is back in stock?', notifyMe: 'Notify me', notifyRequested: 'Requested ✓',
      exploreBrands: 'Explore Our Brands', exploreBrandsSub: 'Four Leading Brands – One Promise of Quality',
      popularProducts: 'Popular Products', popularSub: 'Top Selling Products for You',
      shopByCategory: 'Shop by Category', shopByCategorySub: 'Find exactly what your home or shop needs',
      trustedBadge: 'Trusted by Millions',
      statusConfirmed: 'Confirmed', statusCancelled: 'Cancelled', statusPending: 'Pending',
      back: 'Back', youMayAlsoLike: 'You may also like', total: 'Total', placeOrder: 'Place order',
      yourCart: 'Your Cart', cartEmpty: 'Your cart is empty.', checkout: 'Checkout',
    },
    ur: {
      annShipping: 'رپے 2000 سے اوپر کے آرڈر پر مفت شپنگ', annOriginal: '100% اصلی مصنوعات', annSupport: '24/7 کسٹمر سپورٹ',
      logoTag: 'آپ کا قابل اعتماد ڈسٹری بیوشن پارٹنر', searchProducts: 'مصنوعات تلاش کریں...',
      navHome: 'ہوم', navBrands: 'ہمارے برانڈز', navProducts: 'مصنوعات', navAbout: 'ہمارے بارے میں', navContact: 'رابطہ کریں', navTrack: 'آرڈر ٹریک کریں', navFaq: 'عمومی سوالات', navOffers: 'خصوصی آفرز',
      wishlist: 'پسندیدہ', cart: 'کارٹ', account: 'اکاؤنٹ', login: 'لاگ ان', myAccount: 'میرا اکاؤنٹ', myOrders: 'میرے آرڈرز', logOut: 'لاگ آؤٹ',
      resetPassword: 'پاسورڈ ری سیٹ کریں', resetPasswordNote: 'اپنے اکاؤنٹ کا واٹس ایپ نمبر لکھیں۔ ہم اس پر نیا پاسورڈ بھیج دیں گے۔',
      whatsappNumber: 'واٹس ایپ نمبر', sendNewPassword: 'نیا پاسورڈ بھیجیں',
      shopNow: 'ابھی خریدیں', viewAll: 'سب دیکھیں', viewAllBrands: 'تمام برانڈز', viewAllProducts: 'تمام مصنوعات',
      addToCart: 'کارٹ میں شامل کریں', inStock: 'دستیاب ہے', outOfStock: 'دستیاب نہیں', rateThis: 'ریٹ کریں',
      notifyText: 'جب یہ دوبارہ دستیاب ہو تو واٹس ایپ پیغام چاہیے؟', notifyMe: 'مطلع کریں', notifyRequested: 'درخواست بھیج دی ✓',
      exploreBrands: 'ہمارے برانڈز', exploreBrandsSub: 'چار نمایاں برانڈز – معیار کا ایک وعدہ',
      popularProducts: 'مقبول مصنوعات', popularSub: 'آپ کے لیے سب سے زیادہ بکنے والی مصنوعات',
      shopByCategory: 'کیٹگری کے مطابق خریداری', shopByCategorySub: 'اپنے گھر یا دکان کی ضرورت کی چیز تلاش کریں',
      trustedBadge: 'لاکھوں کا اعتماد',
      statusConfirmed: 'کنفرم', statusCancelled: 'منسوخ', statusPending: 'زیر التوا',
      back: 'واپس', youMayAlsoLike: 'آپ کو یہ بھی پسند آ سکتا ہے', total: 'کل رقم', placeOrder: 'آرڈر دیں',
      yourCart: 'آپ کا کارٹ', cartEmpty: 'آپ کا کارٹ خالی ہے۔', checkout: 'چیک آؤٹ',
    },
  };
  let lang = (() => { try { return localStorage.getItem('store_lang') || 'en'; } catch (e) { return 'en'; } })();
  const t = (key) => (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
  function applyI18n() {
    document.documentElement.lang = lang === 'ur' ? 'ur' : 'en';
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    $('langBtn').textContent = lang === 'ur' ? 'English' : 'اردو';
  }
  function setLang(next) {
    lang = next;
    try { localStorage.setItem('store_lang', lang); } catch (e) {}
    applyI18n();
    refreshHeader();
    renderNavMenus();
    renderFooter();
    route(true);
  }

  /* ---------------- Small helpers ---------------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim();
  const slugify = (s) => norm(s).replace(/\s+/g, '-');
  const view = () => $('view');
  const fmtDate = (d) => { try { return new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return String(d || ''); } };
  const safeGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const safeSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  function toast(msg, opts = {}) {
    const el = document.createElement('div');
    el.className = 'toast' + (opts.err ? ' err' : '');
    el.innerHTML = `${icon(opts.err ? 'x' : 'check')}<span>${esc(msg)}</span>${opts.href ? `<a href="${opts.href}">${esc(opts.linkText || 'View')}</a>` : ''}`;
    $('toastRoot').appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 320); }, opts.ms || 2800);
  }
  const navigate = (path) => { const target = '#' + path; if (location.hash === target) route(true); else location.hash = target; };

  /* ---------------- Session (token) handling ---------------- */
  const IDLE_LIMIT_MS = 30 * 60 * 1000;
  const markActive = () => { try { if (!localStorage.getItem('customer_token')) sessionStorage.setItem('last_active', String(Date.now())); } catch (e) {} };
  const idleTimedOut = () => {
    try {
      if (localStorage.getItem('customer_token')) return false;
      const last = Number(sessionStorage.getItem('last_active') || 0);
      return last > 0 && (Date.now() - last) > IDLE_LIMIT_MS;
    } catch (e) { return false; }
  };
  let token = '';
  try { token = localStorage.getItem('customer_token') || sessionStorage.getItem('customer_token') || ''; } catch (e) {}
  function persistToken(newToken, remember) {
    token = newToken;
    try {
      localStorage.removeItem('customer_token'); sessionStorage.removeItem('customer_token');
      if (remember) localStorage.setItem('customer_token', newToken); else sessionStorage.setItem('customer_token', newToken);
    } catch (e) {}
    markActive();
  }
  function clearPersistedToken() {
    token = '';
    try { localStorage.removeItem('customer_token'); sessionStorage.removeItem('customer_token'); sessionStorage.removeItem('last_active'); } catch (e) {}
  }

  /* ---------------- App state ---------------- */
  let customer = null;
  let store = {};
  let products = [];
  let cart = {};              // key "pid::unit" -> { product, unitKey, unitLabel, price, qty }
  let favoriteIds = new Set();
  let notifyRequestedIds = new Set();
  let reviewSummary = {};
  let selectedUnit = {};      // product_id -> unit key
  let productsLoaded = false;

  async function api(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch(path, { headers, ...opts });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || 'Something went wrong.');
      if (data.needs_verification) {
        err.needsVerification = true;
        // The 30-hour verification window closed while logged in: the server
        // already ended the session, so go to the login screen.
        if (token) endSession('Your verification time ended. Please log in and enter your code.');
      }
      throw err;
    }
    return data;
  }
  function endSession(message) {
    clearPersistedToken();
    customer = null;
    favoriteIds = new Set(); notifyRequestedIds = new Set();
    stopVerifyCountdown();
    refreshHeader();
    navigate('/login');
    if (message) setTimeout(() => { const el = $('loginError'); if (el) { el.textContent = message; el.style.display = 'block'; } }, 150);
  }

  /* ---------------- Brands, categories, products ---------------- */
  const themeOf = (p) => { const words = norm(p.company).split(' ').filter(Boolean); return words.length ? BRANDS.find((b) => words.some((w) => w.startsWith(b.match))) || null : null; };
  function getBrands() {
    const list = BRANDS.map((th) => ({ slug: th.slug, name: th.name, theme: th, products: products.filter((p) => themeOf(p) === th) }));
    const extra = new Map();
    products.forEach((p) => {
      const c = (p.company || '').trim();
      if (c && !themeOf(p)) { const s = slugify(c); if (!extra.has(s)) extra.set(s, { slug: s, name: c, theme: { ...GENERIC_THEME, name: c, desc: 'Quality products from ' + c + '.' }, products: [] }); extra.get(s).products.push(p); }
    });
    return [...list, ...extra.values()];
  }
  const brandOfProduct = (p) => { const th = themeOf(p); return th ? th.name : (p.company || '').trim(); };
  function getCategories() {
    const map = new Map();
    products.forEach((p) => {
      const c = (p.category || '').trim(); if (!c) return;
      if (!map.has(c)) map.set(c, { name: c, count: 0, image: '' });
      const e = map.get(c); e.count++;
      if (!e.image && productImg(p)) e.image = productImg(p);
    });
    return [...map.values()];
  }
  const productImg = (p) => (p.images && p.images[0]) || p.image || '';
  const productImgs = (p) => (p.images && p.images.length ? p.images : (p.image ? [p.image] : []));

  const applyDiscount = (price, p) => { const pct = Number(p.discount_percent) || 0; return pct > 0 ? Math.max(0, Math.round(price * (1 - pct / 100))) : price; };
  function unitOptions(p) {
    let base;
    if (p.packing_type === 'carton_box_piece') base = [{ key: 'piece', label: 'Piece', price: Number(p.price_piece) }, { key: 'box', label: 'Box', price: Number(p.price_box) }, { key: 'carton', label: 'Carton', price: Number(p.price_carton) }];
    else if (p.packing_type === 'carton_piece') base = [{ key: 'piece', label: 'Piece', price: Number(p.price_piece) }, { key: 'carton', label: 'Carton', price: Number(p.price_carton) }];
    else if (p.packing_type === 'box_piece') base = [{ key: 'piece', label: 'Piece', price: Number(p.price_piece) }, { key: 'box', label: 'Box', price: Number(p.price_box) }];
    else base = [{ key: 'single', label: p.unit, price: Number(p.price) }];
    return base.map((o) => ({ ...o, originalPrice: o.price, price: applyDiscount(o.price, p) }));
  }
  function currentInfo(p) { const opts = unitOptions(p); return { options: opts, info: opts.find((o) => o.key === selectedUnit[p.id]) || opts[0] }; }
  const cartKey = (pid, unitKey) => pid + '::' + unitKey;
  function priceHtml(info, p) {
    const pct = Number(p.discount_percent) || 0;
    if (pct > 0 && info.originalPrice > info.price) return `<span class="price-now">${money(info.price)}</span><span class="price-was">${money(info.originalPrice)}</span>`;
    return `<span class="price-now">${money(info.price)}</span>`;
  }
  const stars = (avg) => { const r = Math.max(0, Math.min(5, Math.round(Number(avg) || 0))); return icon('star-fill').repeat(r) + icon('star').repeat(5 - r); };

  async function loadProducts() {
    try {
      const data = await fetch('/api/products').then((r) => r.json());
      products = data.products || [];
    } catch (e) { console.error(e); products = []; }
    try { reviewSummary = (await fetch('/api/reviews/summary').then((r) => r.json())).summary || {}; } catch (e) { reviewSummary = {}; }
    productsLoaded = true;
    hydrateCart();
    renderNavMenus();
    renderFooter();
    refreshHeader();
  }
  async function loadStoreInfo() {
    try {
      store = (await fetch('/api/store-info').then((r) => r.json())).store || {};
    } catch (e) { console.error(e); store = {}; }
    const name = store.store_name || 'IQBAL TRADER';
    document.title = name;
    $('brandName').textContent = name;
    $('drawerBrand').textContent = name;
    if (store.tagline && lang === 'en' && store.tagline !== 'Order directly from your shop') $('brandTag').textContent = store.tagline;
    const mark = $('brandMark');
    if (store.logo_image) { mark.innerHTML = `<img src="${esc(store.logo_image)}" alt="${esc(name)}" />`; } else { mark.textContent = name.trim().slice(0, 2).toUpperCase(); }
    renderSocial();
    renderFloatingWhatsApp();
  }
  async function loadFavoriteIds() {
    if (!customer) { favoriteIds = new Set(); return; }
    try { favoriteIds = new Set(((await api('/api/customers/me/favorites')).products || []).map((p) => p.id)); } catch (e) { console.error(e); }
    refreshHeader();
  }
  async function loadNotifyIds() {
    if (!customer) { notifyRequestedIds = new Set(); return; }
    try { notifyRequestedIds = new Set((await api('/api/customers/me/notify-requests')).product_ids || []); } catch (e) { console.error(e); }
  }

  /* ---------------- Cart (kept in the browser, prices refreshed from the database) ---------------- */
  function saveCart() {
    const slim = {};
    Object.entries(cart).forEach(([k, l]) => { slim[k] = { pid: l.product.id, unitKey: l.unitKey, qty: l.qty }; });
    safeSet('iqbal_cart', JSON.stringify(slim));
  }
  function hydrateCart() {
    let slim = {};
    try { slim = JSON.parse(safeGet('iqbal_cart') || '{}') || {}; } catch (e) { slim = {}; }
    const next = {};
    Object.values(slim).forEach((s) => {
      const p = products.find((x) => x.id === s.pid);
      if (!p || p.in_stock === false) return;
      const opt = unitOptions(p).find((o) => o.key === s.unitKey);
      if (!opt) return;
      next[cartKey(p.id, opt.key)] = { product: p, unitKey: opt.key, unitLabel: opt.label, price: opt.price, qty: Math.max(1, Number(s.qty) || 1) };
    });
    cart = next;
    saveCart();
  }
  const cartCount = () => Object.values(cart).reduce((s, l) => s + l.qty, 0);
  const cartTotal = () => Object.values(cart).reduce((s, l) => s + l.qty * (l.price || 0), 0);

  function changeQty(product, info, delta, silent) {
    const key = cartKey(product.id, info.key);
    const cur = cart[key] ? cart[key].qty : 0;
    const next = Math.max(0, cur + delta);
    if (next === 0) delete cart[key];
    else cart[key] = { product, unitKey: info.key, unitLabel: info.label, price: info.price, qty: next };
    saveCart();
    refreshHeader(delta > 0);
    afterCartChange(product.id);
    if (delta > 0 && cur === 0 && !silent) toast(product.name + ' added to cart', { href: '#/cart', linkText: 'View cart' });
  }
  function setLineQty(key, qty) {
    const l = cart[key]; if (!l) return;
    if (qty <= 0) delete cart[key]; else l.qty = qty;
    saveCart(); refreshHeader(); afterCartChange(l.product.id);
  }
  function afterCartChange(pid) {
    const r = currentRoute.name;
    if (r === 'cart') renderCart();
    else if (r === 'checkout') renderCheckout();
    else if (r === 'product') renderPdInfo();
    else refreshCards(pid);
  }

  /* ---------------- Header, menus, footer ---------------- */
  function refreshHeader(bump) {
    const c = cartCount();
    $('cartCount').textContent = c; $('cartLine').textContent = '(' + c + ')';
    $('wishCount').textContent = favoriteIds.size; $('wishLine').textContent = '(' + favoriteIds.size + ')';
    if (bump) { const b = $('cartCount'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
    $('cartCount').style.display = c ? '' : 'none';
    $('wishCount').style.display = favoriteIds.size ? '' : 'none';
    if (customer) {
      $('accountLine1').textContent = 'Hi, ' + (customer.name || '').split(' ')[0];
      $('accountLine2').textContent = t('myAccount');
    } else {
      $('accountLine1').textContent = t('account'); $('accountLine2').textContent = t('login');
    }
    renderAccountMenu();
    renderDrawer();
  }
  function renderAccountMenu() {
    const m = $('accountMenu');
    if (!customer) { m.innerHTML = ''; return; }
    m.innerHTML = `
      <div class="dd-head"><b>${esc(customer.name)}</b><small>${esc(customer.shop_name || customer.whatsapp || '')}</small></div>
      <a class="dd-link" href="#/account">${icon('user')}${t('myAccount')}</a>
      <a class="dd-link" href="#/orders">${icon('package')}${t('myOrders')}</a>
      <a class="dd-link" href="#/wishlist">${icon('heart')}${t('wishlist')}</a>
      <a class="dd-link" href="#/track">${icon('truck')}${t('navTrack')}</a>
      <a class="dd-link" href="#/returns">${icon('rotate')}Returns</a>
      <a class="dd-link" href="#/account?tab=password">${icon('shield')}Settings</a>
      <button class="dd-link danger" type="button" data-act="logout">${icon('logout')}${t('logOut')}</button>`;
  }
  function renderNavMenus() {
    const brands = getBrands();
    $('brandsMenu').innerHTML = brands.map((b) => `<a class="dd-link" href="#/brand/${b.slug}"><span class="dd-dot" style="background:${b.theme.b1}"></span>${esc(b.name)}</a>`).join('')
      + `<a class="dd-link" href="#/brands">${icon('arrow-right', 'ic-flip')}${t('viewAllBrands')}</a>`;
    const cats = getCategories();
    $('productsMenu').innerHTML = `<a class="dd-link" href="#/products">${icon('package')}${t('viewAllProducts')}</a>`
      + cats.map((c) => `<a class="dd-link" href="#/products?category=${encodeURIComponent(c.name)}">${icon('chev-right', 'ic-flip')}${esc(c.name)}</a>`).join('');
  }
  function renderDrawer() {
    const brands = getBrands(); const cats = getCategories();
    const L = (href, ic, label, extra = '') => `<a class="dr-link ${extra}" href="${href}">${icon(ic)}<span>${label}</span></a>`;
    $('drawerBody').innerHTML =
      L('#/', 'home', t('navHome'))
      + L('#/brands', 'layout', t('navBrands'))
      + `<div class="dr-sub">${brands.map((b) => `<a href="#/brand/${b.slug}">${esc(b.name)}</a>`).join('')}</div>`
      + L('#/products', 'package', t('navProducts'))
      + (cats.length ? `<div class="dr-sub">${cats.map((c) => `<a href="#/products?category=${encodeURIComponent(c.name)}">${esc(c.name)}</a>`).join('')}</div>` : '')
      + L('#/about', 'help', t('navAbout')) + L('#/contact', 'phone', t('navContact')) + L('#/track', 'truck', t('navTrack')) + L('#/returns', 'rotate', 'Returns') + L('#/faq', 'help', t('navFaq'))
      + L('#/offers', 'flame', t('navOffers'), 'offers') + '<div class="dr-sep"></div>'
      + `<button class="dr-link" type="button" data-act="lang">${icon('help')}<span>${lang === 'ur' ? 'English' : 'اردو'}</span></button>`
      + (customer
        ? L('#/account', 'user', t('myAccount')) + L('#/orders', 'package', t('myOrders')) + L('#/wishlist', 'heart', t('wishlist'))
          + `<button class="dr-link" type="button" data-act="logout">${icon('logout')}<span>${t('logOut')}</span></button>`
        : L('#/login', 'user', t('login')) + L('#/register', 'user', 'Create account'));
  }
  const openDrawer = () => { $('drawer').classList.add('open'); $('drawer').setAttribute('aria-hidden', 'false'); $('drawerOverlay').hidden = false; document.body.style.overflow = 'hidden'; };
  const closeDrawer = () => { $('drawer').classList.remove('open'); $('drawer').setAttribute('aria-hidden', 'true'); $('drawerOverlay').hidden = true; document.body.style.overflow = ''; };

  function socialHtml() {
    return ['facebook', 'youtube', 'instagram'].filter((k) => CONFIG.SOCIAL[k]).map((k) => `<a href="${esc(CONFIG.SOCIAL[k])}" target="_blank" rel="noopener" aria-label="${k}">${icon(k)}</a>`).join('');
  }
  function renderSocial() { $('socialTop').innerHTML = socialHtml(); }

  function waNumber() {
    const raw = (store.floating_whatsapp || (store.contact_whatsapp && store.contact_whatsapp[0]) || '').toString();
    return raw.replace(/[^0-9]/g, '');
  }
  function renderFloatingWhatsApp() {
    let btn = $('floatingWhatsApp');
    const raw = (store.floating_whatsapp || '').trim();
    if (!raw) { if (btn) btn.remove(); return; }
    if (!btn) {
      btn = document.createElement('a'); btn.id = 'floatingWhatsApp'; btn.className = 'floating-whatsapp'; btn.target = '_blank'; btn.rel = 'noopener';
      btn.setAttribute('aria-label', 'Chat on WhatsApp'); btn.innerHTML = icon('whatsapp'); document.body.appendChild(btn);
    }
    btn.href = 'https://wa.me/' + raw.replace(/[^0-9]/g, '');
  }

  function renderFooter() {
    const brands = getBrands();
    const wa = (store.contact_whatsapp || []).filter(Boolean), ph = (store.contact_phone || []).filter(Boolean), em = (store.contact_email || []).filter(Boolean);
    const name = store.store_name || 'IQBAL TRADER';
    $('siteFooter').innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div class="footer-about">
            <div class="footer-logo"><span class="logo-mark">${store.logo_image ? `<img src="${esc(store.logo_image)}" alt="" />` : esc(name.slice(0, 2).toUpperCase())}</span><b>${esc(name)}</b></div>
            <p>${esc(name)} is a multi-brand distribution company bringing ${brands.slice(0, 4).map((b) => esc(b.name)).join(', ')} to homes and shops – original products, fair prices and dependable service.</p>
            <div class="social-row">${socialHtml()}</div>
          </div>
          <div><h4>Quick Links</h4><ul>
            <li><a href="#/">${t('navHome')}</a></li><li><a href="#/products">${t('navProducts')}</a></li><li><a href="#/offers">${t('navOffers')}</a></li>
            <li><a href="#/about">${t('navAbout')}</a></li><li><a href="#/contact">${t('navContact')}</a></li></ul></div>
          <div><h4>${t('navBrands')}</h4><ul>${brands.map((b) => `<li><a href="#/brand/${b.slug}">${esc(b.name)}</a></li>`).join('')}</ul></div>
          <div class="f-support"><h4>Customer Support</h4><ul>
            <li><a href="#/track">${t('navTrack')}</a></li><li><a href="#/orders">${t('myOrders')}</a></li><li><a href="#/faq">${t('navFaq')}</a></li><li><a href="#/returns">Returns</a></li>
            <li><a href="#/account">${t('myAccount')}</a></li><li><a href="#/wishlist">${t('wishlist')}</a></li></ul></div>
          <div><h4>Contact Information</h4><ul class="f-contact">
            ${wa.map((n) => `<li>${icon('whatsapp')}<a href="https://wa.me/${String(n).replace(/[^0-9]/g, '')}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}
            ${ph.map((n) => `<li>${icon('phone')}<a href="tel:${String(n).replace(/[^0-9+]/g, '')}">${esc(n)}</a></li>`).join('')}
            ${em.map((e) => `<li>${icon('mail')}<a href="mailto:${esc(e)}">${esc(e)}</a></li>`).join('')}
            ${(!wa.length && !ph.length && !em.length) ? `<li>${icon('headset')}<a href="#/contact">${t('navContact')}</a></li>` : ''}
          </ul></div>
        </div>
        <div class="footer-bottom"><span>© ${new Date().getFullYear()} ${esc(name)}. All rights reserved.</span><span>100% Original Products · 24/7 Customer Support</span></div>
      </div>`;
  }

  /* ---------------- Search + suggestions ---------------- */
  let sgActive = -1, sgItems = [];
  function matchProducts(q) {
    const words = norm(q).split(' ').filter(Boolean);
    if (!words.length) return [];
    return products.filter((p) => { const hay = norm([p.name, p.company, p.category, p.description].join(' ')); return words.every((w) => hay.includes(w)); });
  }
  function showSuggest() {
    const q = $('searchInput').value.trim(); const box = $('searchSuggest');
    if (q.length < 1) { box.hidden = true; return; }
    const res = matchProducts(q); sgItems = res.slice(0, 6); sgActive = -1;
    if (!res.length) box.innerHTML = `<div class="sg-empty">No products found for “${esc(q)}”</div>`;
    else {
      box.innerHTML = sgItems.map((p, i) => {
        const info = currentInfo(p).info; const img = productImg(p);
        return `<button type="button" class="sg-item" data-i="${i}" data-pid="${p.id}"><span class="sg-img">${img ? `<img src="${esc(img)}" alt="" />` : ''}</span><span><div class="sg-name">${esc(p.name)}</div><div class="sg-sub">${esc(brandOfProduct(p) || p.category || '')}</div></span><span class="sg-price">${money(info.price)}</span></button>`;
      }).join('') + `<button type="button" class="sg-all" data-all="1">See all ${res.length} result${res.length === 1 ? '' : 's'}</button>`;
    }
    box.hidden = false;
  }
  const hideSuggest = () => { $('searchSuggest').hidden = true; sgActive = -1; };
  function wireSearch() {
    const input = $('searchInput');
    input.addEventListener('input', showSuggest);
    input.addEventListener('focus', showSuggest);
    input.addEventListener('keydown', (e) => {
      const els = $('searchSuggest').querySelectorAll('.sg-item');
      if (e.key === 'ArrowDown' && els.length) { e.preventDefault(); sgActive = (sgActive + 1) % els.length; }
      else if (e.key === 'ArrowUp' && els.length) { e.preventDefault(); sgActive = (sgActive - 1 + els.length) % els.length; }
      else if (e.key === 'Escape') { hideSuggest(); return; }
      else return;
      els.forEach((el, i) => el.classList.toggle('active', i === sgActive));
    });
    $('searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (sgActive >= 0 && sgItems[sgActive]) { const id = sgItems[sgActive].id; hideSuggest(); navigate('/product/' + id); return; }
      const q = input.value.trim(); hideSuggest(); input.blur();
      navigate(q ? '/products?q=' + encodeURIComponent(q) : '/products');
    });
    $('searchSuggest').addEventListener('click', (e) => {
      const item = e.target.closest('.sg-item'); const all = e.target.closest('.sg-all');
      if (item) { hideSuggest(); navigate('/product/' + item.dataset.pid); }
      else if (all) { const q = input.value.trim(); hideSuggest(); navigate('/products?q=' + encodeURIComponent(q)); }
    });
  }

  /* ---------------- Product card ---------------- */
  function cardDynamicHtml(p) {
    const { options, info } = currentInfo(p);
    const inStock = p.in_stock !== false;
    const qty = cart[cartKey(p.id, info.key)] ? cart[cartKey(p.id, info.key)].qty : 0;
    const toggle = options.length > 1 ? `<div class="unit-toggle">${options.map((o) => `<button type="button" class="unit-opt ${o.key === info.key ? 'active' : ''}" data-act="unit" data-pid="${p.id}" data-unit="${o.key}">${esc(o.label)}</button>`).join('')}</div>` : '';
    let actions;
    if (!inStock) {
      const req = notifyRequestedIds.has(p.id);
      actions = `<div class="notify-box"><span>${t('notifyText')}</span><button type="button" class="btn btn-yellow" data-act="notify" data-pid="${p.id}" ${req ? 'disabled' : ''}>${req ? t('notifyRequested') : t('notifyMe')}</button></div>`;
    } else if (qty === 0) {
      actions = `<div class="p-actions"><button type="button" class="btn btn-primary" data-act="add" data-pid="${p.id}">${icon('cart')}${t('addToCart')}</button></div>`;
    } else {
      actions = `<div class="p-actions"><div class="qty"><button type="button" data-act="dec" data-pid="${p.id}" aria-label="Decrease">${icon('minus')}</button><span>${qty}</span><button type="button" data-act="inc" data-pid="${p.id}" aria-label="Increase">${icon('plus')}</button></div></div>`;
    }
    return `<div class="unit-slot">${toggle}</div><div class="p-price">${priceHtml(info, p)}${info.label ? `<span class="price-unit">/ ${esc(info.label)}</span>` : ''}</div>${actions}`;
  }
  function productCard(p) {
    const inStock = p.in_stock !== false; const img = productImg(p); const pct = Number(p.discount_percent) || 0;
    const fav = favoriteIds.has(p.id); const sum = reviewSummary[p.id]; const brand = brandOfProduct(p);
    return `<article class="pcard ${inStock ? '' : 'oos'}" data-pid="${p.id}" data-open="${p.id}">
      <div class="p-img">
        ${pct > 0 ? `<span class="disc-badge">-${pct}%<small>OFF</small></span>` : ''}
        <button type="button" class="heart-btn ${fav ? 'on' : ''}" data-act="fav" data-pid="${p.id}" aria-label="${fav ? 'Remove from wishlist' : 'Add to wishlist'}">${icon(fav ? 'heart-fill' : 'heart')}</button>
        ${img ? `<img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy" />` : '<span class="p-noimg">No image</span>'}
        ${inStock ? '' : `<span class="oos-tag">${t('outOfStock')}</span>`}
      </div>
      <div class="p-body">
        ${brand ? `<div class="p-brand">${esc(brand)}</div>` : ''}
        <h3 class="p-name">${esc(p.name)}</h3>
        <div class="p-rating">${sum ? `${icon('star-fill')}<b>${sum.avg_rating}</b><span>(${sum.count})</span>` : `<button type="button" class="rate-link" data-act="rate" data-pid="${p.id}">☆ ${t('rateThis')}</button>`}</div>
        <div class="p-dyn">${cardDynamicHtml(p)}</div>
      </div></article>`;
  }
  function refreshCards(pid) {
    const p = products.find((x) => x.id === Number(pid)); if (!p) return;
    document.querySelectorAll(`.pcard[data-pid="${pid}"] .p-dyn`).forEach((el) => { el.innerHTML = cardDynamicHtml(p); });
  }
  function refreshHearts(pid) {
    const on = favoriteIds.has(Number(pid));
    document.querySelectorAll(`.heart-btn[data-pid="${pid}"]`).forEach((b) => { b.classList.toggle('on', on); b.innerHTML = icon(on ? 'heart-fill' : 'heart'); b.setAttribute('aria-label', on ? 'Remove from wishlist' : 'Add to wishlist'); });
  }

  /* ---------------- Favourites / notify / reviews ---------------- */
  function needLogin(msg) {
    toast(msg || 'Please log in to continue', { href: '#/login?next=' + encodeURIComponent(location.hash.slice(1) || '/'), linkText: 'Log in' });
  }
  async function toggleFavorite(pid) {
    if (!customer) return needLogin('Log in to save products to your wishlist');
    pid = Number(pid);
    const was = favoriteIds.has(pid);
    try {
      if (was) { favoriteIds.delete(pid); await api('/api/customers/me/favorites/' + pid, { method: 'DELETE' }); }
      else { favoriteIds.add(pid); await api('/api/customers/me/favorites', { method: 'POST', body: JSON.stringify({ product_id: pid }) }); toast('Saved to your wishlist', { href: '#/wishlist', linkText: 'View' }); }
    } catch (e) { if (was) favoriteIds.add(pid); else favoriteIds.delete(pid); toast(e.message, { err: true }); }
    refreshHeader(); refreshHearts(pid);
    if (currentRoute.name === 'wishlist') renderWishlist();
    else if (currentRoute.name === 'product') renderPdInfo();
  }
  async function requestNotify(pid) {
    if (!customer) return needLogin('Log in to get a stock notification');
    try { await api(`/api/products/${pid}/notify-me`, { method: 'POST' }); notifyRequestedIds.add(Number(pid)); refreshCards(pid); if (currentRoute.name === 'product') renderPdInfo(); toast("We'll message you on WhatsApp when it's back"); }
    catch (e) { toast(e.message, { err: true }); }
  }

  /* ---------------- Modals ---------------- */
  function openModal(inner, wide) {
    const root = $('modalRoot');
    root.innerHTML = `<div class="modal" style="${wide ? 'max-width:620px' : ''}" role="dialog" aria-modal="true">${inner}</div>`;
    root.hidden = false; document.body.style.overflow = 'hidden';
  }
  function closeModal() { $('modalRoot').hidden = true; $('modalRoot').innerHTML = ''; document.body.style.overflow = ''; }

  let reviewStar = 0;
  const starPickerHtml = () => `<div class="star-picker" id="starPicker">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-pick" data-star="${n}" aria-label="${n} star">${icon('star')}</button>`).join('')}</div>`;
  const reviewCards = (rs) => rs.length ? rs.map((r) => `<div class="review-card"><div class="rv-top"><b>${esc(r.customer_name || 'Customer')}</b><span class="rv-stars">${stars(r.rating)}</span></div>${r.comment ? `<div class="rv-c">${esc(r.comment)}</div>` : ''}<div class="rv-d">${esc(fmtDate(r.created_at))}</div></div>`).join('') : '<p class="muted">No reviews yet - be the first!</p>';
  async function openReviews(pid) {
    const general = pid === 'general';
    const p = general ? { id: 'general', name: 'Rate ' + (store.store_name || 'our shop') } : products.find((x) => x.id === Number(pid)); if (!p) return;
    reviewStar = 0;
    const sum = general ? null : reviewSummary[p.id];
    openModal(`
      <div class="modal-head"><h2>${esc(p.name)}</h2><button class="icon-btn" data-act="close-modal" aria-label="Close">${icon('x')}</button></div>
      ${sum ? `<div class="rev-summary"><span class="avg">${sum.avg_rating}</span><div><span class="stars">${stars(sum.avg_rating)}</span><span class="muted">${sum.count} review${sum.count === 1 ? '' : 's'}</span></div></div>` : ''}
      <div class="field"><label>Your rating</label>${starPickerHtml()}</div>
      <div class="field"><label for="rvComment">Your review (optional)</label><textarea id="rvComment" rows="2" placeholder="What did you think?"></textarea></div>
      <p class="form-error" id="rvError" style="display:none"></p>
      <button class="btn btn-primary btn-block" id="rvSubmit" data-act="submit-review" data-pid="${p.id}">Submit review</button>
      <div id="rvList" style="margin-top:18px"><p class="muted">Loading...</p></div>`, true);
    try { $('rvList').innerHTML = reviewCards((await fetch(general ? '/api/reviews?general=1' : '/api/reviews?product_id=' + p.id).then((r) => r.json())).reviews || []); } catch (e) { $('rvList').innerHTML = ''; }
  }
  async function submitReview(pid) {
    if (!customer) { closeModal(); return needLogin('Log in to write a review'); }
    const err = $('rvError'); err.style.display = 'none';
    if (!reviewStar) { err.textContent = 'Please pick a star rating.'; err.style.display = 'block'; return; }
    const btn = $('rvSubmit'); btn.disabled = true;
    try {
      await api('/api/reviews', { method: 'POST', body: JSON.stringify(pid === 'general' ? { target_type: 'general', rating: reviewStar, comment: $('rvComment').value.trim() } : { target_type: 'product', product_id: Number(pid), rating: reviewStar, comment: $('rvComment').value.trim() }) });
      reviewSummary = (await fetch('/api/reviews/summary').then((r) => r.json())).summary || {};
      toast(pid === 'general' ? 'Thank you for your feedback!' : 'Thank you for your review!');
      closeModal(); route(true);
    } catch (e) { err.textContent = e.message; err.style.display = 'block'; btn.disabled = false; }
  }

  /* ---------------- Routing ---------------- */
  let currentRoute = { name: '', parts: [], q: new URLSearchParams() };
  let lastPath = null, heroTimer = null, listLimit = CONFIG.PAGE_SIZE, listSig = '';
  function parseRoute() {
    const raw = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = raw.split('?');
    const parts = path.split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    const q = new URLSearchParams(qs || '');
    let name = parts[0] || 'home';
    if (name === 'brand') { name = 'products'; if (parts[1]) q.set('brand', parts[1]); }
    if (name === 'category') { name = 'products'; if (parts[1]) q.set('category', parts[1]); }
    if (name === 'search') name = 'products';
    return { name, parts, q, path: parts.join('/') };
  }
  const PROTECTED = new Set(['checkout', 'account', 'wishlist', 'orders']);
  const PAGE_TITLES = { home: '', brands: 'Our Brands', products: 'Products', product: 'Product', offers: 'Special Offers', cart: 'Cart', checkout: 'Checkout', login: 'Login', register: 'Create Account', account: 'My Account', wishlist: 'Wishlist', orders: 'My Orders', track: 'Track Order', about: 'About Us', contact: 'Contact Us', faq: 'FAQ', returns: 'Returns' };

  function route(force) {
    if (!bootDone) return;
    const r = parseRoute();
    if (CONFIG.REQUIRE_LOGIN_TO_BROWSE && !customer && r.name !== 'login' && r.name !== 'register') { location.replace('#/login'); return; }
    if (PROTECTED.has(r.name) && !customer) { location.replace('#/login?next=' + encodeURIComponent('/' + r.parts.join('/') + (r.q.toString() ? '?' + r.q.toString() : ''))); return; }
    if ((r.name === 'login' || r.name === 'register') && customer) { location.replace('#/'); return; }
    const samePage = lastPath === r.path && r.name === currentRoute.name;
    currentRoute = r; lastPath = r.path;
    if (heroTimer) { clearInterval(heroTimer); heroTimer = null; }
    closeDrawer(); hideSuggest(); $('accountMenu').hidden = true; $('accountBtn').setAttribute('aria-expanded', 'false');
    const fn = { home: renderHome, brands: renderBrandsPage, products: renderListing, offers: renderListing, product: renderProductPage, cart: renderCart, checkout: renderCheckout, login: renderLogin, register: renderRegister, account: renderAccount, wishlist: renderWishlist, orders: renderOrders, track: renderTrack, returns: renderReturns, about: renderAbout, contact: renderContact, faq: renderFaq }[r.name];
    document.title = (PAGE_TITLES[r.name] ? PAGE_TITLES[r.name] + ' | ' : '') + (store.store_name || 'IQBAL TRADER');
    const navKey = { product: 'products' }[r.name] || r.name;
    document.querySelectorAll('[data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === navKey));
    if (!samePage || force === 'top') window.scrollTo(0, 0);
    (fn || renderNotFound)();
    view().classList.remove('fade-in'); void view().offsetWidth; view().classList.add('fade-in');
  }

  /* ---------------- HOME ---------------- */
  const wordmark = (b, onLight) => {
    const th = b.theme || b;
    return `<span class="logo-slot"><img src="brands/${b.slug}.png" alt="${esc(b.name)}" onerror="this.parentNode.classList.add('nologo');this.remove()" /><span class="wordmark wm-${th.wm} ${onLight ? 'on-light' : ''}" style="--wc:${th.wc || '#0a1f5c'}">${esc(b.name)}</span></span>`;
  };
  function pickShowcase(list, n) {
    const withImg = list.filter((p) => productImg(p));
    const out = [], seen = new Set();
    withImg.forEach((p) => { const k = norm(p.company); if (out.length < n && !seen.has(k)) { seen.add(k); out.push(p); } });
    withImg.forEach((p) => { if (out.length < n && !out.includes(p)) out.push(p); });
    return out;
  }
  function showcaseHtml(list, badge) {
    if (!list.length) return `<div class="showcase"><div class="platform"></div></div>`;
    return `<div class="showcase">${badge ? `<div class="trust-badge">${icon('star-fill')}${esc(t('trustedBadge'))}</div>` : ''}<div class="platform"></div>${list.map((p) => `<a class="sp" href="#/product/${p.id}" aria-label="${esc(p.name)}"><img src="${esc(productImg(p))}" alt="${esc(p.name)}" />${brandOfProduct(p) ? `<span class="sp-brand">${esc(brandOfProduct(p))}</span>` : ''}</a>`).join('')}</div>`;
  }
  function buildSlides() {
    const brands = getBrands();
    const slides = [];
    const allShow = pickShowcase(products, 4);
    slides.push(`<div class="slide"><div class="slide-copy">
        <span class="slide-badge">Premium Quality Products</span>
        <h1 class="slide-title">Better Care<span class="script">Happier Family</span></h1>
        <div class="slide-tag"><span>Trusted Brands</span><i>•</i><span>Superior Quality</span><i>•</i><span>Everyday Care</span></div>
        <div class="slide-cta"><a class="btn btn-yellow btn-lg" href="#/products">${t('shopNow')}${icon('arrow-right', 'ic-flip')}</a></div>
        <div class="slide-logos">${brands.slice(0, 4).map((b) => `<a href="#/brand/${b.slug}" aria-label="${esc(b.name)}">${wordmark(b, true)}</a>`).join('')}</div>
      </div>${showcaseHtml(allShow, true)}</div>`);
    brands.slice(0, 4).forEach((b) => {
      if (!b.products.length) return;
      const th = b.theme;
      slides.push(`<div class="slide"><div class="slide-copy">
        <span class="slide-badge">${esc(th.short)}</span>
        <h1 class="slide-title">${esc(th.h1 || b.name)}<span class="script" style="color:${th.wc}">${esc(th.h2 || th.tag)}</span></h1>
        <div class="slide-tag"><span>${esc(th.desc || '')}</span></div>
        <div class="slide-cta"><a class="btn btn-primary btn-lg" href="#/brand/${b.slug}">Shop ${esc(b.name)}${icon('arrow-right', 'ic-flip')}</a></div>
        <div class="slide-logos">${wordmark(b, true)}</div>
      </div>${showcaseHtml(pickShowcase(b.products, 4), false)}</div>`);
    });
    (store.banner_images || []).filter(Boolean).forEach((url) => {
      slides.push(`<a class="slide photo" href="#/products" aria-label="${esc(t('shopNow'))}"><img src="${esc(url)}" alt="" /></a>`);
    });
    return slides;
  }
  function brandCardHtml(b) {
    const th = b.theme; const img = pickShowcase(b.products, 1)[0];
    return `<a class="brand-card" href="#/brand/${b.slug}" style="--b1:${th.b1};--b2:${th.b2}" aria-label="${esc(b.name)}">
      <span class="bc-count">${b.products.length} product${b.products.length === 1 ? '' : 's'}</span>
      <div class="bc-body"><span class="bc-logo">${wordmark(b)}</span><div class="bc-name">${esc(th.tag)}</div><div class="bc-desc">${esc(th.short)}</div></div>
      ${img ? `<span class="bc-img"><span><img src="${esc(productImg(img))}" alt="" loading="lazy" /></span></span>` : ''}
      <span class="bc-btn">${t('shopNow')}${icon('arrow-right', 'ic-flip ic-sm')}</span></a>`;
  }
  function popularProducts() {
    const score = (p) => { const s = reviewSummary[p.id]; return (s ? s.count * 10 + s.avg_rating : 0) + (Number(p.discount_percent) || 0) / 10; };
    return [...products].sort((a, b) => (b.in_stock !== false) - (a.in_stock !== false) || score(b) - score(a)).slice(0, 10);
  }
  function renderHome() {
    const brands = getBrands(); const cats = getCategories(); const pop = popularProducts();
    const slides = buildSlides();
    const promoShow = pickShowcase(products.filter((p) => { const th = themeOf(p); return th && th.slug !== 'bona-papa'; }), 3);
    view().innerHTML = `
      <section class="hero" aria-label="Featured">
        <div class="hero-viewport" id="heroViewport">${slides.join('')}</div>
        ${slides.length > 1 ? `<button class="hero-arrow prev" data-act="hero-prev" aria-label="Previous slide">${icon('chev-left', 'ic-flip')}</button><button class="hero-arrow next" data-act="hero-next" aria-label="Next slide">${icon('chev-right', 'ic-flip')}</button>
        <div class="hero-dots">${slides.map((_, i) => `<button type="button" data-act="hero-go" data-i="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}</div>` : ''}
      </section>
      <div class="container">
        <div class="benefits">
          <a class="benefit" href="#/faq">${icon('truck')}<div><b>Free Shipping</b><small>On Orders Above Rs. ${CONFIG.FREE_SHIPPING_MIN}</small></div></a>
          <a class="benefit" href="#/about">${icon('shield')}<div><b>100% Original</b><small>Products</small></div></a>
          <a class="benefit" href="#/contact">${icon('headset')}<div><b>24/7 Support</b><small>Always Here for You</small></div></a>
          <a class="benefit" href="#/returns">${icon('gift')}<div><b>Easy Returns</b><small>Hassle-Free</small></div></a>
          <a class="benefit" href="#/offers">${icon('tag')}<div><b>Special Offers</b><small>Best Prices</small></div></a>
        </div>

        <section class="section">
          <div class="section-head"><div><h2 class="section-title">${t('exploreBrands')}</h2><p class="section-sub">${t('exploreBrandsSub')}</p></div><a class="pill-link" href="#/brands">${t('viewAllBrands')}${icon('arrow-right', 'ic-flip ic-sm')}</a></div>
          <div class="brand-grid">${brands.map(brandCardHtml).join('')}</div>
        </section>

        ${pop.length ? `<section class="section">
          <div class="section-head"><div><h2 class="section-title">${icon('cart')}${t('popularProducts')}</h2><p class="section-sub">${t('popularSub')}</p></div><a class="pill-link plain" href="#/products">${t('viewAllProducts')}${icon('arrow-right', 'ic-flip ic-sm')}</a></div>
          <div class="carousel"><button class="car-btn prev" data-act="car" data-dir="-1" aria-label="Previous">${icon('chev-left', 'ic-flip')}</button><div class="car-track">${pop.map(productCard).join('')}</div><button class="car-btn next" data-act="car" data-dir="1" aria-label="Next">${icon('chev-right', 'ic-flip')}</button></div>
        </section>` : (productsLoaded ? '' : '<div class="skeleton" style="height:340px;margin-top:34px"></div>')}

        ${cats.length ? `<section class="section">
          <div class="section-head"><div><h2 class="section-title">${t('shopByCategory')}</h2><p class="section-sub">${t('shopByCategorySub')}</p></div></div>
          <div class="cat-grid">${cats.map((c) => `<a class="cat-card" href="#/products?category=${encodeURIComponent(c.name)}"><span class="cat-thumb">${c.image ? `<img src="${esc(c.image)}" alt="" loading="lazy" />` : icon('package')}</span><div><b>${esc(c.name)}</b><small>${c.count} product${c.count === 1 ? '' : 's'}</small></div><span class="go">${icon('chev-right', 'ic-flip')}</span></a>`).join('')}</div>
        </section>` : ''}

        <section class="section" id="homeReviews" hidden></section>

        <section class="section">
          <div class="promo">
            <div><span class="promo-kicker">Trusted Brands</span><h2>Keep Your Home <em>Clean &amp; Healthy</em> – Shop Our Trusted Brands.</h2><p>Original products from ${brands.slice(0, 4).map((b) => esc(b.name)).join(', ')} – delivered with care by ${esc(store.store_name || 'IQBAL TRADER')}.</p><a class="btn btn-yellow btn-lg" href="#/products">${t('shopNow')}${icon('arrow-right', 'ic-flip')}</a></div>
            <div class="promo-products">${promoShow.map((p) => `<a class="sp" href="#/product/${p.id}"><img src="${esc(productImg(p))}" alt="${esc(p.name)}" /></a>`).join('')}</div>
          </div>
        </section>
      </div>`;
    initHero(); initCarousels(); loadHomeReviews();
  }
  async function loadHomeReviews() {
    try {
      const rs = ((await fetch('/api/reviews?general=1').then((r) => r.json())).reviews || []).slice(0, 6);
      const box = $('homeReviews'); if (!box || currentRoute.name !== 'home') return;
      box.hidden = false;
      box.innerHTML = `<div class="section-head"><div><h2 class="section-title">What Our Customers Say</h2><p class="section-sub">Real feedback from our customers</p></div><button class="btn btn-outline btn-sm" data-act="rate" data-pid="general">${icon('star')}Write a review</button></div>` + (rs.length ? `<div class="home-reviews">${rs.map((r) => `<div class="hr-card"><span class="rv-stars">${stars(r.rating)}</span>${r.comment ? `<p>${esc(r.comment)}</p>` : ''}<b>${esc(r.customer_name || 'Customer')}</b></div>`).join('')}</div>` : '<div class="card"><p class="muted">No reviews yet – be the first to share your experience!</p></div>');
    } catch (e) { /* section stays hidden */ }
  }
  let heroIndex = 0;
  function initHero() {
    const vp = $('heroViewport'); if (!vp) return;
    const slides = [...vp.querySelectorAll('.slide')]; const dots = [...document.querySelectorAll('.hero-dots button')];
    heroIndex = 0;
    // The hero is as tall as the slide being shown, so wide banner photos are never cropped or padded.
    const fit = () => { const a = slides[heroIndex]; if (a) vp.style.height = a.offsetHeight + 'px'; };
    const show = (i) => { heroIndex = (i + slides.length) % slides.length; slides.forEach((s, k) => s.classList.toggle('active', k === heroIndex)); dots.forEach((d, k) => d.classList.toggle('active', k === heroIndex)); fit(); };
    show(0);
    slides.forEach((sl) => sl.querySelectorAll('img').forEach((im) => im.addEventListener('load', fit)));
    window.addEventListener('resize', fit);
    const start = () => { if (heroTimer) clearInterval(heroTimer); if (slides.length > 1) heroTimer = setInterval(() => show(heroIndex + 1), CONFIG.HERO_AUTOPLAY_MS); };
    start();
    const hero = document.querySelector('.hero');
    hero.addEventListener('mouseenter', () => { if (heroTimer) { clearInterval(heroTimer); heroTimer = null; } });
    hero.addEventListener('mouseleave', start);
    let sx = 0;
    hero.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) { show(heroIndex + (dx < 0 ? 1 : -1)); start(); } }, { passive: true });
    hero._show = show; hero._restart = start;
  }
  function initCarousels() {
    document.querySelectorAll('.carousel').forEach((c) => {
      const track = c.querySelector('.car-track'); const prev = c.querySelector('.car-btn.prev'); const next = c.querySelector('.car-btn.next');
      const upd = () => { if (!prev) return; const max = track.scrollWidth - track.clientWidth - 4; const x = Math.abs(track.scrollLeft); prev.disabled = x <= 4; next.disabled = x >= max; };
      track.addEventListener('scroll', upd, { passive: true }); setTimeout(upd, 60); window.addEventListener('resize', upd);
    });
  }

  /* ---------------- BRANDS page ---------------- */
  function renderBrandsPage() {
    const brands = getBrands();
    view().innerHTML = `<div class="container page">
      <div class="page-head"><div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><span>${t('navBrands')}</span></div><h1 class="page-title">${t('exploreBrands')}</h1><p class="page-sub">${t('exploreBrandsSub')}</p></div>
      <div class="brand-grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">${brands.map(brandCardHtml).join('')}</div></div>`;
  }

  /* ---------------- PRODUCT LISTING (all / brand / category / search / offers) ---------------- */
  const SORTS = [['featured', 'Featured'], ['price-asc', 'Price: Low to High'], ['price-desc', 'Price: High to Low'], ['name', 'Name: A to Z'], ['discount', 'Biggest Discount'], ['rating', 'Top Rated'], ['newest', 'Newest First']];
  function listingParams() {
    const q = currentRoute.q; const offers = currentRoute.name === 'offers';
    return { q: (q.get('q') || '').trim(), brand: q.get('brand') || '', category: q.get('category') || '', sort: q.get('sort') || (offers ? 'discount' : 'featured'), stock: q.get('stock') === '1', offers };
  }
  function listingHash(params, over) {
    const p = { ...params, ...over }; const qs = new URLSearchParams();
    if (p.q) qs.set('q', p.q); if (p.brand) qs.set('brand', p.brand); if (p.category) qs.set('category', p.category);
    if (p.sort && p.sort !== (p.offers ? 'discount' : 'featured')) qs.set('sort', p.sort); if (p.stock) qs.set('stock', '1');
    return (p.offers ? '/offers' : '/products') + (qs.toString() ? '?' + qs.toString() : '');
  }
  function filterAndSort(p) {
    const brands = getBrands(); const brand = p.brand ? brands.find((b) => b.slug === p.brand || norm(b.name) === norm(p.brand)) : null;
    let list = p.q ? matchProducts(p.q) : [...products];
    if (p.brand) list = list.filter((x) => brand && brand.products.includes(x));
    if (p.category) list = list.filter((x) => (x.category || '').trim() === p.category);
    if (p.stock) list = list.filter((x) => x.in_stock !== false);
    if (p.offers) list = list.filter((x) => Number(x.discount_percent) > 0);
    const price = (x) => currentInfo(x).info.price;
    const rating = (x) => (reviewSummary[x.id] ? reviewSummary[x.id].avg_rating : 0);
    const sorters = { 'price-asc': (a, b) => price(a) - price(b), 'price-desc': (a, b) => price(b) - price(a), name: (a, b) => a.name.localeCompare(b.name), discount: (a, b) => (Number(b.discount_percent) || 0) - (Number(a.discount_percent) || 0), rating: (a, b) => rating(b) - rating(a), newest: (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0) };
    if (sorters[p.sort]) list.sort(sorters[p.sort]);
    return { list, brand };
  }
  function renderListing() {
    const params = listingParams(); const brands = getBrands(); const cats = getCategories();
    const sig = listingHash(params, { sort: '' }); if (sig !== listSig) { listSig = sig; listLimit = CONFIG.PAGE_SIZE; }
    const { list, brand } = filterAndSort(params);
    const shown = list.slice(0, listLimit);
    const title = params.offers ? 'Special Offers' : brand && !params.q ? brand.name : params.category && !params.q ? params.category : params.q ? `Search results for “${params.q}”` : 'All Products';
    const crumbs = `<a href="#/">${t('navHome')}</a><span class="sep">›</span>${brand ? `<a href="#/brands">${t('navBrands')}</a><span class="sep">›</span><span>${esc(brand.name)}</span>` : `<a href="#/products">${t('navProducts')}</a>${params.category ? `<span class="sep">›</span><span>${esc(params.category)}</span>` : ''}`}`;
    const chipsArr = [];
    if (brand) chipsArr.push(['Brand: ' + brand.name, { brand: '' }]);
    if (params.category) chipsArr.push(['Category: ' + params.category, { category: '' }]);
    if (params.q) chipsArr.push(['Search: ' + params.q, { q: '' }]);
    if (params.stock) chipsArr.push(['In stock only', { stock: false }]);
    const fOpt = (label, count, active, over) => `<button type="button" class="f-opt ${active ? 'active' : ''}" data-act="filter" data-to="${esc(listingHash(params, over))}"><span>${esc(label)}</span><small>${count}</small></button>`;
    view().innerHTML = `<div class="container page">
      ${params.offers ? `<div class="offers-hero">${icon('flame')}<div><h1>Special Offers</h1><p>Discounted products – grab them while they last.</p></div></div>`
        : brand && !params.q ? `<div class="brand-hero" style="--b1:${brand.theme.b1};--b2:${brand.theme.b2}"><div><div class="crumbs" style="color:rgba(255,255,255,.8)">${crumbs}</div><h1>${esc(brand.name)}</h1><p>${esc(brand.theme.desc || brand.theme.short || '')}</p></div><div class="bh-logo">${wordmark(brand)}</div></div>`
        : `<div class="page-head"><div class="crumbs">${crumbs}</div><h1 class="page-title">${esc(title)}</h1></div>`}
      <div class="list-layout">
        <aside class="filters" id="filtersPanel" aria-label="Filters">
          <div class="filters-close"><span>Filters</span><button class="icon-btn" data-act="filters-close" aria-label="Close filters">${icon('x')}</button></div>
          <div class="filter-group"><div class="filter-title">${t('navBrands')}</div>
            ${fOpt('All Brands', products.length, !params.brand, { brand: '' })}${brands.map((b) => fOpt(b.name, b.products.length, brand === b, { brand: b.slug })).join('')}</div>
          ${cats.length ? `<div class="filter-group"><div class="filter-title">Categories</div>${fOpt('All Categories', products.length, !params.category, { category: '' })}${cats.map((c) => fOpt(c.name, c.count, params.category === c.name, { category: c.name })).join('')}</div>` : ''}
          <div class="filter-group"><div class="filter-title">Availability</div><label class="f-switch"><input type="checkbox" data-act="stock" ${params.stock ? 'checked' : ''} /> In stock only</label></div>
          ${chipsArr.length ? `<div class="filter-group"><button class="btn btn-outline btn-block btn-sm" data-act="filter" data-to="${params.offers ? '/offers' : '/products'}">Clear all filters</button></div>` : ''}
        </aside>
        <section>
          <div class="list-top">
            <div class="result-count">${list.length} product${list.length === 1 ? '' : 's'} <small>found</small></div>
            <div class="sort-wrap"><button class="btn btn-outline btn-sm filter-toggle" data-act="filters-open">${icon('sliders')}Filters</button><label for="sortSel">Sort by</label>
              <select class="select" id="sortSel" data-act="sort">${SORTS.map(([v, l]) => `<option value="${v}" ${params.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          </div>
          ${chipsArr.length ? `<div class="chips">${chipsArr.map(([l, over]) => `<span class="chip">${esc(l)}<button type="button" data-act="filter" data-to="${esc(listingHash(params, over))}" aria-label="Remove filter">${icon('x')}</button></span>`).join('')}</div>` : ''}
          ${!productsLoaded ? '<div class="pgrid">' + '<div class="skeleton" style="height:360px"></div>'.repeat(6) + '</div>'
            : list.length ? `<div class="pgrid">${shown.map(productCard).join('')}</div>${list.length > shown.length ? `<div style="text-align:center;margin-top:26px"><button class="btn btn-outline btn-lg" data-act="more">Show more (${list.length - shown.length} left)</button></div>` : ''}`
            : `<div class="empty">${icon('search')}<h3>No products found</h3><p>Try a different search or clear your filters.</p><a class="btn btn-primary" href="#/products">View all products</a></div>`}
        </section>
      </div></div>`;
    const overlay = document.createElement('div'); overlay.id = 'filtersBackdrop'; overlay.className = 'drawer-overlay'; overlay.hidden = true; overlay.dataset.act = 'filters-close'; view().appendChild(overlay);
    if ($('searchInput') && document.activeElement !== $('searchInput')) $('searchInput').value = params.q;
  }

  /* ---------------- PRODUCT DETAIL ---------------- */
  let pdProduct = null;
  function renderProductPage() {
    const p = products.find((x) => x.id === Number(currentRoute.parts[1]));
    if (!p) { view().innerHTML = `<div class="container page"><div class="empty">${icon('package')}<h3>${productsLoaded ? 'Product not found' : 'Loading...'}</h3><p>This product may have been removed.</p><a class="btn btn-primary" href="#/products">Browse products</a></div></div>`; return; }
    pdProduct = p;
    const imgs = productImgs(p); const pct = Number(p.discount_percent) || 0;
    const related = products.filter((x) => x.id !== p.id && p.category && (x.category || '').trim() === p.category.trim());
    for (const x of products) { if (related.length >= 10) break; if (x.id !== p.id && !related.includes(x)) related.push(x); }
    view().innerHTML = `<div class="container page">
      <div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><a href="#/products">${t('navProducts')}</a>${p.category ? `<span class="sep">›</span><a href="#/products?category=${encodeURIComponent(p.category)}">${esc(p.category)}</a>` : ''}<span class="sep">›</span><span>${esc(p.name)}</span></div>
      <div class="pd">
        <div class="pd-gallery"><div class="pd-main" id="pdMain">${pct > 0 ? `<span class="disc-badge" style="width:64px;height:64px;font-size:15px">-${pct}%<small>OFF</small></span>` : ''}${imgs.length ? `<img id="pdMainImg" src="${esc(imgs[0])}" alt="${esc(p.name)}" />` : '<span class="p-noimg">No image</span>'}</div>
          ${imgs.length > 1 ? `<div class="pd-thumbs">${imgs.map((u, i) => `<button type="button" class="pd-thumb ${i ? '' : 'active'}" data-act="thumb" data-src="${esc(u)}"><img src="${esc(u)}" alt="" /></button>`).join('')}</div>` : ''}</div>
        <div class="pd-info" id="pdInfo"></div>
      </div>
      <section class="section" id="pdReviews"><div class="section-head"><h2 class="section-title">Customer Reviews</h2><button class="btn btn-outline btn-sm" data-act="rate" data-pid="${p.id}">${icon('star')}Write a review</button></div><div class="card" id="pdReviewsBox"><p class="muted">Loading reviews…</p></div></section>
      ${related.length ? `<section class="section"><div class="section-head"><h2 class="section-title">${t('youMayAlsoLike')}</h2></div><div class="carousel"><button class="car-btn prev" data-act="car" data-dir="-1" aria-label="Previous">${icon('chev-left', 'ic-flip')}</button><div class="car-track">${related.slice(0, 10).map(productCard).join('')}</div><button class="car-btn next" data-act="car" data-dir="1" aria-label="Next">${icon('chev-right', 'ic-flip')}</button></div></section>` : ''}
    </div>`;
    renderPdInfo(); initCarousels(); loadPdReviews(p.id);
  }
  async function loadPdReviews(pid) {
    try {
      const rs = (await fetch('/api/reviews?product_id=' + pid).then((r) => r.json())).reviews || [];
      if (!$('pdReviewsBox') || !pdProduct || pdProduct.id !== pid) return;
      const sum = reviewSummary[pid];
      $('pdReviewsBox').innerHTML = (sum ? `<div class="rev-summary"><span class="avg">${sum.avg_rating}</span><div><span class="stars">${stars(sum.avg_rating)}</span><span class="muted">${sum.count} review${sum.count === 1 ? '' : 's'}</span></div></div>` : '') + (rs.length ? reviewCards(rs) : '<p class="muted">No reviews yet – be the first to review this product!</p>');
    } catch (e) { if ($('pdReviewsBox')) $('pdReviewsBox').innerHTML = ''; }
  }
  function renderPdInfo() {
    const box = $('pdInfo'); const p = pdProduct; if (!box || !p) return;
    const { options, info } = currentInfo(p); const inStock = p.in_stock !== false;
    const qty = cart[cartKey(p.id, info.key)] ? cart[cartKey(p.id, info.key)].qty : 0; const sum = reviewSummary[p.id]; const fav = favoriteIds.has(p.id);
    const save = info.originalPrice > info.price ? info.originalPrice - info.price : 0;
    const waMsg = encodeURIComponent(`Hello ${store.store_name || 'IQBAL TRADER'}, I would like to order: ${p.name} (${info.label || 'unit'}) × ${qty || 1}. ${location.origin}${location.pathname}#/product/${p.id}`);
    box.innerHTML = `
      ${brandOfProduct(p) ? `<a class="pd-brand" href="#/products?brand=${encodeURIComponent(slugify(brandOfProduct(p)))}">${esc(brandOfProduct(p))}</a>` : ''}
      <h1 class="pd-title">${esc(p.name)}</h1>
      <div class="pd-rate">${sum ? `${stars(sum.avg_rating)}<b>${sum.avg_rating}</b><span>(${sum.count} review${sum.count === 1 ? '' : 's'})</span><button type="button" data-act="rate" data-pid="${p.id}">Write a review</button>` : `<button type="button" data-act="rate" data-pid="${p.id}">☆ ${t('rateThis')}</button>`}</div>
      <div class="pd-price">${priceHtml(info, p)}${info.label ? `<span class="price-unit">/ ${esc(info.label)}</span>` : ''}${save ? `<span class="pd-save">Save ${money(save)}</span>` : ''}</div>
      ${options.length > 1 ? `<div><span class="field-label">Choose unit</span><div class="unit-toggle">${options.map((o) => `<button type="button" class="unit-opt ${o.key === info.key ? 'active' : ''}" data-act="unit" data-pid="${p.id}" data-unit="${o.key}">${esc(o.label)} · ${money(o.price)}</button>`).join('')}</div></div>` : ''}
      ${p.description ? `<p class="pd-desc">${esc(p.description)}</p>` : ''}
      <div><span class="stock ${inStock ? 'in' : 'out'}">${inStock ? t('inStock') : t('outOfStock')}</span></div>
      ${inStock ? `<div class="pd-buy">
          <div class="qty"><button type="button" data-act="dec" data-pid="${p.id}" aria-label="Decrease">${icon('minus')}</button><span>${qty}</span><button type="button" data-act="inc" data-pid="${p.id}" aria-label="Increase">${icon('plus')}</button></div>
          ${qty === 0 ? `<button class="btn btn-primary btn-lg" data-act="add" data-pid="${p.id}">${icon('cart')}${t('addToCart')}</button>` : `<a class="btn btn-yellow btn-lg" href="#/cart">${icon('cart')}${t('yourCart')}</a>`}
        </div>` : `<div class="notify-box"><span>${t('notifyText')}</span><button class="btn btn-yellow" data-act="notify" data-pid="${p.id}" ${notifyRequestedIds.has(p.id) ? 'disabled' : ''}>${notifyRequestedIds.has(p.id) ? t('notifyRequested') : t('notifyMe')}</button></div>`}
      <div class="pd-buy"><button class="btn btn-outline" data-act="fav" data-pid="${p.id}"><span class="heart-inline">${icon(fav ? 'heart-fill' : 'heart')}</span>${fav ? 'In your wishlist' : 'Add to wishlist'}</button>
        ${waNumber() ? `<a class="btn btn-whatsapp" target="_blank" rel="noopener" href="https://wa.me/${waNumber()}?text=${waMsg}">${icon('whatsapp')}Order on WhatsApp</a>` : ''}</div>
      <div class="pd-meta"><div>${icon('shield')}100% Original Product</div><div>${icon('truck')}Free shipping above Rs. ${CONFIG.FREE_SHIPPING_MIN.toLocaleString('en-US')}</div><div>${icon('rotate')}Easy returns</div><div>${icon('headset')}24/7 customer support</div></div>`;
  }

  /* ---------------- CART ---------------- */
  function renderCart() {
    const lines = Object.entries(cart); const total = cartTotal();
    const remain = Math.max(0, CONFIG.FREE_SHIPPING_MIN - total); const pctShip = Math.min(100, Math.round(total / CONFIG.FREE_SHIPPING_MIN * 100));
    view().innerHTML = `<div class="container page">
      <div class="page-head"><div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><span>${t('cart')}</span></div><h1 class="page-title">${t('yourCart')}</h1></div>
      ${!lines.length ? `<div class="empty">${icon('cart')}<h3>${t('cartEmpty')}</h3><p>Browse our brands and add what you need.</p><a class="btn btn-primary" href="#/products">${t('shopNow')}</a></div>` : `
      <div class="cart-layout">
        <div class="cart-lines">${lines.map(([key, l]) => {
          const img = productImg(l.product); const opt = unitOptions(l.product).find((o) => o.key === l.unitKey) || {};
          return `<div class="cart-line" data-key="${esc(key)}">
            <a class="cl-img" href="#/product/${l.product.id}">${img ? `<img src="${esc(img)}" alt="" />` : ''}</a>
            <div><a class="cl-name" href="#/product/${l.product.id}">${esc(l.product.name)}</a><div class="cl-sub">${esc(brandOfProduct(l.product))}${l.unitLabel ? ' · ' + esc(l.unitLabel) : ''}</div>
              <div class="cl-price">${money(l.price)}${opt.originalPrice > l.price ? ` <span class="price-was">${money(opt.originalPrice)}</span>` : ''}</div></div>
            <div class="cl-right"><div class="cl-total">${money(l.qty * l.price)}</div>
              <div class="qty"><button type="button" data-act="line-dec" data-key="${esc(key)}" aria-label="Decrease">${icon('minus')}</button><span>${l.qty}</span><button type="button" data-act="line-inc" data-key="${esc(key)}" aria-label="Increase">${icon('plus')}</button></div>
              <button type="button" class="cl-remove" data-act="line-remove" data-key="${esc(key)}">${icon('trash')}Remove</button></div></div>`; }).join('')}
        </div>
        <aside class="card summary"><h3>Order Summary</h3>
          <div class="sum-row"><span>Items</span><span>${cartCount()}</span></div>
          <div class="sum-row"><span>Subtotal</span><span>${money(total)}</span></div>
          <div class="ship-progress">${remain > 0 ? `Add ${money(remain)} more for <b>free shipping</b>` : '🎉 You qualify for <b>free shipping</b>'}<div class="ship-bar"><span style="width:${pctShip}%"></span></div></div>
          <div class="sum-row total"><span>${t('total')}</span><span>${money(total)}</span></div>
          <button class="btn btn-primary btn-lg btn-block" data-act="to-checkout" style="margin-top:14px">${t('checkout')}${icon('arrow-right', 'ic-flip')}</button>
          <a class="btn btn-outline btn-block" href="#/products" style="margin-top:10px">Continue shopping</a>
          <button class="btn btn-danger-ghost btn-block btn-sm" data-act="clear-cart" style="margin-top:10px">Clear cart</button>
        </aside></div>`}</div>`;
  }

  /* ---------------- CHECKOUT ---------------- */
  function renderCheckout() {
    const lines = Object.values(cart);
    if (!lines.length) { view().innerHTML = `<div class="container page"><div class="empty">${icon('cart')}<h3>${t('cartEmpty')}</h3><p>Add something to your cart before checking out.</p><a class="btn btn-primary" href="#/products">${t('shopNow')}</a></div></div>`; return; }
    const keepNote = $('checkoutNote') ? $('checkoutNote').value : '';
    view().innerHTML = `<div class="container page">
      <div class="page-head"><div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><a href="#/cart">${t('cart')}</a><span class="sep">›</span><span>${t('checkout')}</span></div><h1 class="page-title">${t('checkout')}</h1></div>
      <div class="cart-layout">
        <div>
          <div class="card" style="margin-bottom:20px"><h3 style="color:var(--navy);margin-bottom:6px">Delivery details</h3><p class="muted">This order will be placed using your saved details.</p>
            <div class="info-rows" style="margin-top:8px">
              <div class="row"><span>Name</span><span>${esc(customer.name)}</span></div>
              ${customer.shop_name ? `<div class="row"><span>Shop</span><span>${esc(customer.shop_name)}</span></div>` : ''}
              <div class="row"><span>WhatsApp</span><span>${esc(customer.whatsapp)}</span></div>
              ${customer.phone ? `<div class="row"><span>Phone</span><span>${esc(customer.phone)}</span></div>` : ''}
              ${customer.address ? `<div class="row"><span>Address</span><span>${esc(customer.address)}</span></div>` : ''}
            </div><a class="pill-link plain" href="#/account">Edit info</a></div>
          <div class="card"><div class="field" style="margin:0"><label for="checkoutNote">Order note (optional)</label><textarea id="checkoutNote" rows="3" placeholder="e.g. deliver after 5pm">${esc(keepNote)}</textarea></div></div>
        </div>
        <aside class="card summary"><h3>Your Order</h3>
          <div class="mini-list">${lines.map((l) => `<div class="mini-item"><span>${esc(l.product.name)}${l.unitLabel ? ' (' + esc(l.unitLabel) + ')' : ''} × ${l.qty}</span><span>${money(l.qty * l.price)}</span></div>`).join('')}</div>
          <div class="sum-row total"><span>${t('total')}</span><span>${money(cartTotal())}</span></div>
          <p id="checkoutError" class="form-error" style="display:none;margin-top:12px"></p>
          <button class="btn btn-primary btn-lg btn-block" id="placeOrderBtn" data-act="place-order" style="margin-top:14px">${t('placeOrder')}</button>
          <p class="muted" style="margin-top:12px;text-align:center">After placing your order, our team will contact you on WhatsApp.</p>
        </aside></div></div>`;
  }
  async function placeOrder() {
    const err = $('checkoutError'); err.style.display = 'none';
    const items = Object.values(cart).map((l) => ({ product_name: l.product.name, quantity: l.qty, unit: l.unitLabel, price: l.price }));
    const btn = $('placeOrderBtn'); btn.disabled = true; btn.textContent = 'Placing order...';
    try {
      const res = await api('/api/orders', { method: 'POST', body: JSON.stringify({ items, note: $('checkoutNote').value.trim() }) });
      cart = {}; saveCart(); refreshHeader();
      openModal(`<div class="success-box"><div class="success-icon">${icon('check')}</div><h2>Order received!</h2><p class="muted">Thank you! Our team will contact you on WhatsApp shortly.${res.orderId ? `<br><b>Order #${res.orderId}</b>` : ''}</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:20px"><a class="btn btn-primary" href="#/track${res.orderId ? '?order=' + res.orderId : ''}" data-act="close-modal">Track order</a><a class="btn btn-outline" href="#/" data-act="close-modal">Continue shopping</a></div></div>`);
      navigate('/orders');
    } catch (e) { err.textContent = e.message; err.style.display = 'block'; btn.disabled = false; btn.textContent = t('placeOrder'); }
  }

  /* ---------------- AUTH ---------------- */
  function createOtpBoxes(container, { length = 6, onChange, onEnter } = {}) {
    container.innerHTML = ''; const boxes = [];
    for (let i = 0; i < length; i++) {
      const el = document.createElement('input'); el.className = 'otp-box'; el.type = 'text'; el.inputMode = 'numeric';
      el.maxLength = i === 0 ? length : 1; el.autocomplete = i === 0 ? 'one-time-code' : 'off'; el.setAttribute('aria-label', 'Digit ' + (i + 1));
      container.appendChild(el); boxes.push(el);
    }
    const value = () => boxes.map((b) => b.value).join('');
    const refresh = () => { boxes.forEach((b) => b.classList.toggle('filled', !!b.value)); if (onChange) onChange(value()); };
    const fill = (digits, from) => {
      const d = String(digits).replace(/\D/g, ''); if (!d) return; let last = from - 1;
      for (let k = 0; k < d.length && from + k < length; k++) { boxes[from + k].value = d[k]; last = from + k; }
      boxes[Math.min(last + 1, length - 1)].focus(); refresh();
    };
    boxes.forEach((el, i) => {
      el.addEventListener('input', () => { const raw = el.value.replace(/\D/g, ''); if (raw.length > 1) { el.value = ''; fill(raw, i); return; } el.value = raw; if (raw && i < length - 1) boxes[i + 1].focus(); refresh(); });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !el.value && i > 0) { e.preventDefault(); boxes[i - 1].value = ''; boxes[i - 1].focus(); refresh(); }
        else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); boxes[i - 1].focus(); }
        else if (e.key === 'ArrowRight' && i < length - 1) { e.preventDefault(); boxes[i + 1].focus(); }
        else if (e.key === 'Enter' && onEnter) onEnter();
      });
      el.addEventListener('paste', (e) => { e.preventDefault(); boxes.forEach((b) => { b.value = ''; }); fill((e.clipboardData || window.clipboardData).getData('text'), 0); });
      el.addEventListener('focus', () => el.select());
    });
    return { get: value, clear() { boxes.forEach((b) => { b.value = ''; }); refresh(); }, focus() { (boxes.find((b) => !b.value) || boxes[0]).focus(); }, shake() { container.classList.remove('shake'); void container.offsetWidth; container.classList.add('shake'); } };
  }
  function wirePasswordToggles(root) {
    (root || document).querySelectorAll('input[type="password"]').forEach((input) => {
      if (input.closest('.pw-wrap')) return;
      const wrap = document.createElement('div'); wrap.className = 'pw-wrap'; input.parentNode.insertBefore(wrap, input); wrap.appendChild(input);
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'pw-toggle-btn'; btn.textContent = 'Show';
      btn.addEventListener('click', () => { const showing = input.type === 'text'; input.type = showing ? 'password' : 'text'; btn.textContent = showing ? 'Show' : 'Hide'; });
      wrap.appendChild(btn);
    });
  }
  const nextTarget = () => { const n = currentRoute.q.get('next'); return n && n.startsWith('/') ? n : '/'; };
  async function onLoggedIn(data, remember) {
    customer = data.customer; persistToken(data.token, remember);
    await Promise.all([loadFavoriteIds(), loadNotifyIds()]);
    updateVerifyBanner(); refreshHeader();
    toast('Welcome, ' + (customer.name || '').split(' ')[0] + '!');
    navigate(nextTarget());
  }
  const isValidPakMobile = (raw) => {
    let d = String(raw || '').replace(/[^0-9]/g, ''); if (d.startsWith('0092')) d = d.slice(2); if (d.startsWith('92') && d.length === 12) d = '0' + d.slice(2);
    return d.length === 11 && d.startsWith('03');
  };
  const authVisual = () => `<div class="auth-visual"><div><div class="logo" style="margin-bottom:26px"><span class="logo-mark">${store.logo_image ? `<img src="${esc(store.logo_image)}" alt="" />` : 'IT'}</span><span class="logo-text"><span class="logo-name" style="color:#fff">${esc(store.store_name || 'IQBAL TRADER')}</span></span></div>
    <h1>Your shop,<br><span>always in sync.</span></h1><p>Order directly from your phone or laptop - every order reaches us instantly.</p></div>
    <div><div class="auth-feature">${icon('check')}Real-time order tracking</div><div class="auth-feature">${icon('check')}Your details saved for faster checkout</div><div class="auth-feature">${icon('check')}Direct WhatsApp updates</div></div></div>`;
  let pendingVerifyLogin = null, vlOtp = null;
  function renderLogin() {
    pendingVerifyLogin = null;
    view().innerHTML = `<div class="container page"><div class="auth-wrap">${authVisual()}<div class="auth-form">
      <div id="loginForm"><h2>Welcome back</h2><p class="muted">Log in to your account to continue ordering.</p>
        <div class="field"><label for="l_whatsapp">${t('whatsappNumber')}</label><input id="l_whatsapp" placeholder="03xx xxxxxxx" inputmode="tel" autocomplete="username" /></div>
        <div class="field"><label for="l_password">Password</label><input id="l_password" type="password" autocomplete="current-password" /></div>
        <label class="check-row"><input id="l_remember" type="checkbox" />Save login info on this device</label>
        <p id="loginError" class="form-error" style="display:none"></p>
        <button class="btn btn-primary btn-lg btn-block" id="loginBtn" data-act="login">Log in</button>
        <p class="forgot"><a href="#" data-act="forgot">Forgot password?</a></p>
        <p class="auth-switch">Don't have an account? <a href="#/register${currentRoute.q.get('next') ? '?next=' + encodeURIComponent(currentRoute.q.get('next')) : ''}">Create one</a></p></div>
      <div id="verifyLoginForm" style="display:none"><h2>Verify your account</h2><p class="muted">Your 30-hour verification time has ended. Enter the 6-digit code we WhatsApp to <b id="vl_number"></b> to log in. Haven't received it? Message us and we'll send it again.</p>
        <div class="field"><label>Verification code</label><div class="otp-boxes otp-boxes-lg" id="vlOtp"></div></div>
        <p id="vl_error" class="form-error" style="display:none"></p>
        <button class="btn btn-primary btn-lg btn-block" id="vl_btn" data-act="verify-login">Verify &amp; log in</button>
        <p class="auth-switch"><a href="#" data-act="vl-back">Back to login</a></p></div>
    </div></div></div>`;
    wirePasswordToggles(view());
    vlOtp = createOtpBoxes($('vlOtp'), { onEnter: () => $('vl_btn').click() });
    ['l_whatsapp', 'l_password'].forEach((id) => $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') $('loginBtn').click(); }));
  }
  async function doLogin() {
    const err = $('loginError'); err.style.display = 'none';
    const whatsapp = $('l_whatsapp').value.trim(); const password = $('l_password').value;
    if (!whatsapp || !password) { err.textContent = 'Please enter your WhatsApp number and password.'; err.style.display = 'block'; return; }
    const btn = $('loginBtn'); btn.disabled = true;
    try { await onLoggedIn(await api('/api/customers/login', { method: 'POST', body: JSON.stringify({ whatsapp, password }) }), $('l_remember').checked); }
    catch (e) {
      btn.disabled = false;
      if (e.needsVerification) { pendingVerifyLogin = { whatsapp, password, remember: $('l_remember').checked }; $('loginForm').style.display = 'none'; $('verifyLoginForm').style.display = 'block'; $('vl_number').textContent = whatsapp; vlOtp.clear(); vlOtp.focus(); return; }
      err.textContent = e.message; err.style.display = 'block';
    }
  }
  async function doVerifyLogin() {
    const err = $('vl_error'); err.style.display = 'none'; const code = vlOtp.get();
    if (!pendingVerifyLogin) { renderLogin(); return; }
    if (code.length < 6) { err.textContent = 'Please enter all 6 digits of the code.'; err.style.display = 'block'; vlOtp.shake(); return; }
    try { const { whatsapp, password, remember } = pendingVerifyLogin; await onLoggedIn(await api('/api/customers/verify-login', { method: 'POST', body: JSON.stringify({ whatsapp, password, code }) }), remember); pendingVerifyLogin = null; }
    catch (e) { err.textContent = e.message; err.style.display = 'block'; vlOtp.shake(); vlOtp.clear(); vlOtp.focus(); }
  }
  let signupType = 'business';
  function renderRegister() {
    signupType = 'business';
    view().innerHTML = `<div class="container page"><div class="auth-wrap">${authVisual()}<div class="auth-form">
      <h2>Create your account</h2><p class="muted" id="signupSubtext">Tell us about your shop - it only takes a minute.</p>
      <span class="field-label">What's this account for?</span>
      <div class="acct-picker"><button type="button" class="acct-card active" data-act="acct" data-type="business"><b>🏪 My Shop</b><small>Business orders &amp; bulk pricing</small></button><button type="button" class="acct-card" data-act="acct" data-type="personal"><b>🏠 My Home</b><small>Personal orders for your family</small></button></div>
      <div class="field-row"><div class="field"><label id="s_name_label" for="s_name">Owner name</label><input id="s_name" placeholder="Enter your name" autocomplete="name" /></div><div class="field" id="s_shop_field"><label for="s_shop">Shop name</label><input id="s_shop" placeholder="Your shop's name" /></div></div>
      <div class="field-row"><div class="field"><label for="s_phone">Cell number</label><input id="s_phone" placeholder="03xx xxxxxxx" inputmode="tel" autocomplete="tel" /></div><div class="field"><label for="s_whatsapp">${t('whatsappNumber')}</label><input id="s_whatsapp" placeholder="03xx xxxxxxx" inputmode="tel" /></div></div>
      <div class="field"><label for="s_address">Address</label><textarea id="s_address" rows="2" placeholder="Enter your full address"></textarea></div>
      <div class="field"><label for="s_password">Password</label><input id="s_password" type="password" placeholder="At least 6 characters" autocomplete="new-password" /></div>
      <label class="check-row"><input id="s_remember" type="checkbox" />Save login info on this device</label>
      <p id="signupError" class="form-error" style="display:none"></p>
      <button class="btn btn-primary btn-lg btn-block" id="signupBtn" data-act="signup">Create account</button>
      <p class="auth-switch">Already have an account? <a href="#/login${currentRoute.q.get('next') ? '?next=' + encodeURIComponent(currentRoute.q.get('next')) : ''}">Log in</a></p>
    </div></div></div>`;
    wirePasswordToggles(view());
  }
  async function doSignup() {
    const err = $('signupError'); err.style.display = 'none'; const biz = signupType === 'business';
    const v = (id) => $(id).value.trim(); const name = v('s_name'), shop_name = v('s_shop'), phone = v('s_phone'), whatsapp = v('s_whatsapp'), address = v('s_address'), password = $('s_password').value;
    const fail = (m) => { err.textContent = m; err.style.display = 'block'; };
    if (!name) return fail(biz ? 'Please enter the owner name.' : 'Please enter your name.');
    if (biz && !shop_name) return fail('Please enter your shop name.');
    if (!phone) return fail('Please enter your cell number.');
    if (!isValidPakMobile(phone)) return fail('Please enter a valid Pakistani mobile number (e.g. 03001234567).');
    if (!whatsapp) return fail('Please enter your WhatsApp number.');
    if (!isValidPakMobile(whatsapp)) return fail('Please enter a valid WhatsApp number (e.g. 03001234567).');
    if (!address) return fail('Please enter your address.');
    if (!password || password.length < 6) return fail('Password must be at least 6 characters.');
    const btn = $('signupBtn'); btn.disabled = true;
    try { await onLoggedIn(await api('/api/customers/signup', { method: 'POST', body: JSON.stringify({ customer_type: 'new', account_type: signupType, name, whatsapp, shop_name: biz ? shop_name : '', phone, address, password }) }), $('s_remember').checked); }
    catch (e) { btn.disabled = false; fail(e.message); }
  }
  async function doLogout() {
    try { await api('/api/customers/logout', { method: 'POST' }); } catch (e) {}
    clearPersistedToken(); customer = null; favoriteIds = new Set(); notifyRequestedIds = new Set(); stopVerifyCountdown(); refreshHeader();
    toast('You have been logged out'); navigate('/');
  }

  /* ---------------- Verification banner (30-hour countdown) ---------------- */
  const VERIFY_WINDOW_MS = 30 * 60 * 60 * 1000, VERIFY_URGENT_MS = 6 * 60 * 60 * 1000;
  let verifyTimer = null, verifyHideTimers = [], verifyOtp = null;
  const pad2 = (n) => String(n).padStart(2, '0');
  function stopVerifyCountdown() {
    if (verifyTimer) { clearInterval(verifyTimer); verifyTimer = null; }
    verifyHideTimers.forEach(clearTimeout); verifyHideTimers = [];
    const b = $('verifyBanner'); if (!b) return;
    b.style.display = 'none'; b.classList.remove('urgent', 'verified', 'closing');
    b.querySelector('.verify-inner').style.display = ''; $('verifyProgress').style.display = ''; $('verifySuccess').style.display = 'none';
  }
  function updateVerifyBanner() {
    stopVerifyCountdown();
    if (!customer || customer.verified !== false || !customer.verification_expires_at) return;
    const deadline = new Date(customer.verification_expires_at).getTime(); const banner = $('verifyBanner');
    banner.style.display = 'block'; verifyOtp.clear(); $('verifyError').style.display = 'none';
    const tick = () => {
      const left = deadline - Date.now();
      if (left <= 0) { endSession('Your verification time ended. Please log in and enter your code.'); return; }
      const total = Math.floor(left / 1000);
      $('vtH').textContent = pad2(Math.floor(total / 3600)); $('vtM').textContent = pad2(Math.floor((total % 3600) / 60)); $('vtS').textContent = pad2(total % 60);
      $('verifyProgressBar').style.width = Math.max(0, Math.min(100, (left / VERIFY_WINDOW_MS) * 100)) + '%';
      banner.classList.toggle('urgent', left < VERIFY_URGENT_MS);
    };
    tick(); if (verifyTimer === null && customer) verifyTimer = setInterval(tick, 1000);
  }
  function showVerifiedThenHide() {
    if (verifyTimer) { clearInterval(verifyTimer); verifyTimer = null; }
    const b = $('verifyBanner'); b.classList.remove('urgent'); b.classList.add('verified');
    b.querySelector('.verify-inner').style.display = 'none'; $('verifyProgress').style.display = 'none'; $('verifyError').style.display = 'none'; $('verifySuccess').style.display = 'flex';
    verifyHideTimers.push(setTimeout(() => { b.classList.add('closing'); verifyHideTimers.push(setTimeout(stopVerifyCountdown, 450)); }, 2600));
  }
  async function submitVerifyCode() {
    const err = $('verifyError'), btn = $('verifyCodeBtn'); err.style.display = 'none'; const code = verifyOtp.get();
    if (code.length < 6) { err.textContent = 'Please enter all 6 digits of your code.'; err.style.display = 'block'; verifyOtp.shake(); return; }
    btn.disabled = true; const label = btn.textContent; btn.textContent = 'Verifying...';
    try { customer = (await api('/api/customers/me/verify', { method: 'POST', body: JSON.stringify({ code }) })).customer; showVerifiedThenHide(); }
    catch (e) { verifyOtp.clear(); verifyOtp.shake(); verifyOtp.focus(); err.textContent = e.message; err.style.display = 'block'; }
    finally { btn.textContent = label; btn.disabled = verifyOtp.get().length < 6; }
  }

  /* ---------------- ACCOUNT ---------------- */
  let feedbackStar = 0;
  async function renderAccount() {
    const tab = currentRoute.q.get('tab') || 'profile'; const biz = customer.account_type !== 'personal';
    const tabs = [['profile', 'Profile'], ['password', 'Password'], ['feedback', 'Feedback']];
    view().innerHTML = `<div class="container page">
      <div class="page-head"><div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><span>${t('myAccount')}</span></div><h1 class="page-title">${t('myAccount')}</h1><p class="page-sub">${esc(customer.name)} · ${esc(customer.whatsapp)}</p></div>
      <div class="tabs">${tabs.map(([k, l]) => `<a class="tab ${tab === k ? 'active' : ''}" href="#/account${k === 'profile' ? '' : '?tab=' + k}">${l}</a>`).join('')}<a class="tab" href="#/orders">${t('myOrders')}</a><a class="tab" href="#/wishlist">${t('wishlist')}</a></div>
      <div class="card" style="max-width:640px">${tab === 'password' ? `
        <h3 style="color:var(--navy);margin-bottom:16px">Change password</h3>
        <div class="field"><label for="st_current">Current password</label><input id="st_current" type="password" autocomplete="current-password" /></div>
        <div class="field"><label for="st_new">New password</label><input id="st_new" type="password" placeholder="At least 6 characters" autocomplete="new-password" /></div>
        <div class="field"><label for="st_confirm">Confirm new password</label><input id="st_confirm" type="password" autocomplete="new-password" /></div>
        <p id="settingsError" class="form-error" style="display:none"></p><p id="settingsMsg" class="form-ok" style="display:none">Password changed.</p>
        <button class="btn btn-primary" data-act="save-password">Change password</button>`
      : tab === 'feedback' ? `
        <h3 style="color:var(--navy);margin-bottom:6px">Feedback</h3><p class="muted" style="margin-bottom:14px">Tell us how we're doing - about our service, delivery, or this website.</p>
        <div class="field"><label>Your rating</label>${starPickerHtml()}</div>
        <div class="field"><label for="feedbackComment">Your feedback (optional)</label><textarea id="feedbackComment" rows="3" placeholder="What did you think?"></textarea></div>
        <p id="feedbackError" class="form-error" style="display:none"></p>
        <button class="btn btn-primary" data-act="submit-feedback">Submit feedback</button><div id="feedbackList" style="margin-top:20px"></div>`
      : `
        <h3 style="color:var(--navy);margin-bottom:16px">Profile details</h3>
        <div class="field"><label for="p_name">Your name</label><input id="p_name" value="${esc(customer.name)}" /></div>
        ${biz ? `<div class="field"><label for="p_shop">Shop name</label><input id="p_shop" value="${esc(customer.shop_name)}" /></div>` : ''}
        <div class="field"><label for="p_whatsapp">${t('whatsappNumber')} (login ID)</label><input id="p_whatsapp" value="${esc(customer.whatsapp)}" disabled /></div>
        <div class="field"><label for="p_phone">Phone / cell number</label><input id="p_phone" value="${esc(customer.phone)}" /></div>
        <div class="field"><label for="p_address">Address</label><textarea id="p_address" rows="2">${esc(customer.address)}</textarea></div>
        <p id="profileError" class="form-error" style="display:none"></p><p id="profileMsg" class="form-ok" style="display:none">Saved.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-primary" data-act="save-profile">Save changes</button><button class="btn btn-outline" data-act="logout">${icon('logout')}${t('logOut')}</button></div>`}
      </div></div>`;
    wirePasswordToggles(view());
    if (tab === 'feedback') { feedbackStar = 0; reviewStar = 0; try { $('feedbackList').innerHTML = reviewCards((await fetch('/api/reviews?general=1').then((r) => r.json())).reviews || []); } catch (e) {} }
  }
  async function saveProfile() {
    const err = $('profileError'), msg = $('profileMsg'); err.style.display = 'none'; msg.style.display = 'none';
    const name = $('p_name').value.trim(); if (!name) { err.textContent = 'Please enter your name.'; err.style.display = 'block'; return; }
    try { customer = (await api('/api/customers/me', { method: 'PUT', body: JSON.stringify({ name, shop_name: $('p_shop') ? $('p_shop').value.trim() : '', phone: $('p_phone').value.trim(), address: $('p_address').value.trim() }) })).customer; msg.style.display = 'block'; refreshHeader(); }
    catch (e) { err.textContent = e.message; err.style.display = 'block'; }
  }
  async function savePassword() {
    const err = $('settingsError'), msg = $('settingsMsg'); err.style.display = 'none'; msg.style.display = 'none';
    const cur = $('st_current').value, nw = $('st_new').value, conf = $('st_confirm').value; const fail = (m) => { err.textContent = m; err.style.display = 'block'; };
    if (!cur) return fail('Please enter your current password.'); if (!nw || nw.length < 6) return fail('New password must be at least 6 characters.'); if (nw !== conf) return fail('New passwords do not match.');
    try { await api('/api/customers/me/password', { method: 'PUT', body: JSON.stringify({ current_password: cur, new_password: nw }) }); msg.style.display = 'block'; ['st_current', 'st_new', 'st_confirm'].forEach((i) => { $(i).value = ''; }); }
    catch (e) { fail(e.message); }
  }
  async function submitFeedback() {
    const err = $('feedbackError'); err.style.display = 'none';
    if (!reviewStar) { err.textContent = 'Please pick a star rating.'; err.style.display = 'block'; return; }
    try { await api('/api/reviews', { method: 'POST', body: JSON.stringify({ target_type: 'general', rating: reviewStar, comment: $('feedbackComment').value.trim() }) }); toast('Thank you for your feedback!'); renderAccount(); }
    catch (e) { err.textContent = e.message; err.style.display = 'block'; }
  }

  /* ---------------- WISHLIST ---------------- */
  function renderWishlist() {
    const favs = products.filter((p) => favoriteIds.has(p.id));
    view().innerHTML = `<div class="container page"><div class="page-head"><div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><span>${t('wishlist')}</span></div><h1 class="page-title">${t('wishlist')}</h1><p class="page-sub">${favs.length} saved product${favs.length === 1 ? '' : 's'}</p></div>
      ${favs.length ? `<div class="pgrid">${favs.map(productCard).join('')}</div>` : `<div class="empty">${icon('heart')}<h3>Your wishlist is empty</h3><p>Tap the heart on any product to save it here.</p><a class="btn btn-primary" href="#/products">${t('shopNow')}</a></div>`}</div>`;
  }

  /* ---------------- ORDERS + TRACKING ---------------- */
  let ordersCache = null;
  const statusLabel = (s) => s === 'confirmed' ? t('statusConfirmed') : s === 'cancelled' ? t('statusCancelled') : t('statusPending');
  const statusPill = (s) => `<span class="pill ${s === 'cancelled' ? 'pill-cancelled' : s === 'confirmed' ? 'pill-confirmed' : 'pill-new'}">${statusLabel(s)}</span>`;
  const orderTotal = (o) => (o.items || []).reduce((s, it) => s + (it.confirmed_quantity != null ? Number(it.confirmed_quantity) : Number(it.quantity)) * Number(it.price), 0);
  function orderItemsHtml(o) {
    return (o.items || []).map((it) => {
      const adj = it.confirmed_quantity != null && Number(it.confirmed_quantity) !== Number(it.quantity);
      return `${esc(it.product_name)} — ${adj ? `<s>${it.quantity}</s> → <b>${it.confirmed_quantity}</b>` : it.quantity} ${esc(it.unit || '')} × ${money(it.price)}`;
    }).join('<br>');
  }
  async function loadOrders() { ordersCache = (await api('/api/customers/me/orders')).orders || []; return ordersCache; }
  async function renderOrders() {
    view().innerHTML = `<div class="container page"><div class="page-head"><div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><span>${t('myOrders')}</span></div><h1 class="page-title">${t('myOrders')}</h1></div><div id="ordersBox"><div class="skeleton" style="height:160px"></div></div></div>`;
    try {
      const orders = await loadOrders(); if (currentRoute.name !== 'orders') return;
      const rets = await loadReturns().catch(() => []);
      $('ordersBox').innerHTML = orders.length ? orders.map((o) => `<div class="order-card">
        <div class="oc-head"><div><div class="oc-id">Order #${o.id}</div><div class="oc-date">${esc(fmtDate(o.order_date))}</div></div><div>${o.altered ? '<span class="pill pill-adj">Adjusted</span>' : ''}${statusPill(o.status)}</div></div>
        <div class="oc-items">${orderItemsHtml(o)}</div>
        ${o.altered ? '<p class="muted" style="margin-top:8px">The quantity on some item(s) was changed by the shop before confirming - check the crossed-out vs bold amount.</p>' : ''}
        <div class="oc-foot"><span class="oc-total">${money(orderTotal(o))}</span><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-outline btn-sm" href="#/track?order=${o.id}">${icon('truck')}Track</a>${orderReturnable(o, rets) ? `<a class="btn btn-outline btn-sm" href="#/returns?order=${o.id}">${icon('rotate')}Return</a>` : ''}<button class="btn btn-primary btn-sm" data-act="reorder" data-id="${o.id}">${icon('rotate')}Reorder</button></div></div></div>`).join('')
        : `<div class="empty">${icon('package')}<h3>No orders yet</h3><p>You haven't placed any orders yet.</p><a class="btn btn-primary" href="#/products">${t('shopNow')}</a></div>`;
    } catch (e) { if ($('ordersBox')) $('ordersBox').innerHTML = `<p class="form-error">${esc(e.message)}</p>`; }
  }
  function reorder(id) {
    const o = (ordersCache || []).find((x) => x.id === Number(id)); if (!o) return; let added = 0;
    o.items.forEach((it) => {
      const p = products.find((x) => x.name === it.product_name); if (!p || p.in_stock === false) return;
      const opts = unitOptions(p); const opt = opts.find((x) => x.label === it.unit) || opts[0]; const key = cartKey(p.id, opt.key);
      cart[key] = { product: p, unitKey: opt.key, unitLabel: opt.label, price: opt.price, qty: (cart[key] ? cart[key].qty : 0) + Number(it.quantity) }; added++;
    });
    saveCart(); refreshHeader();
    if (added) { toast(added + ' item' + (added === 1 ? '' : 's') + ' added to your cart'); navigate('/cart'); } else toast('Those products are no longer available', { err: true });
  }
  async function renderTrack() {
    if (!customer) { view().innerHTML = `<div class="container page"><div class="page-head"><div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><span>${t('navTrack')}</span></div><h1 class="page-title">${t('navTrack')}</h1></div><div class="empty">${icon('truck')}<h3>Log in to track your orders</h3><p>Your orders are linked to your account. Log in to see where they stand.</p><a class="btn btn-primary" href="#/login?next=%2Ftrack">${t('login')}</a></div></div>`; return; }
    view().innerHTML = `<div class="container page"><div class="page-head"><div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><span>${t('navTrack')}</span></div><h1 class="page-title">${t('navTrack')}</h1><p class="page-sub">Follow your order from the moment you place it.</p></div><div id="trackBox"><div class="skeleton" style="height:200px"></div></div></div>`;
    try {
      const orders = await loadOrders(); if (currentRoute.name !== 'track') return;
      if (!orders.length) { $('trackBox').innerHTML = `<div class="empty">${icon('truck')}<h3>No orders to track yet</h3><p>Once you place an order it will appear here.</p><a class="btn btn-primary" href="#/products">${t('shopNow')}</a></div>`; return; }
      const wanted = Number(currentRoute.q.get('order')); const o = orders.find((x) => x.id === wanted) || orders[0];
      const cancelled = o.status === 'cancelled', confirmed = o.status === 'confirmed';
      $('trackBox').innerHTML = `<div class="card">
        <div class="track-pick"><select class="select" id="trackSel" data-act="track-pick">${orders.map((x) => `<option value="${x.id}" ${x.id === o.id ? 'selected' : ''}>Order #${x.id} — ${esc(fmtDate(x.order_date))}</option>`).join('')}</select></div>
        <div class="timeline" style="grid-template-columns:repeat(2,1fr)">
          <div class="tl-step done"><div class="tl-dot">${icon('package')}</div><b>Order placed</b><small>${esc(fmtDate(o.order_date))}</small></div>
          <div class="tl-step ${cancelled ? 'cancel done' : confirmed ? 'done' : 'current'}"><div class="tl-dot">${icon(cancelled ? 'x' : confirmed ? 'check' : 'clock')}</div><b>${cancelled ? 'Cancelled' : confirmed ? 'Confirmed' : 'Awaiting confirmation'}</b><small>${confirmed && o.confirmed_at ? esc(fmtDate(o.confirmed_at)) : cancelled ? 'This order was cancelled' : 'Our team will contact you on WhatsApp'}</small></div>
        </div>
        <div class="oc-head" style="margin-top:20px"><div class="oc-id">Order #${o.id}</div><div>${o.altered ? '<span class="pill pill-adj">Adjusted</span>' : ''}${statusPill(o.status)}</div></div>
        <div class="oc-items">${orderItemsHtml(o)}</div>
        ${o.note ? `<p class="muted" style="margin-top:10px"><b>Your note:</b> ${esc(o.note)}</p>` : ''}
        <div class="oc-foot"><span class="oc-total">${money(orderTotal(o))}</span>${waNumber() ? `<a class="btn btn-whatsapp btn-sm" target="_blank" rel="noopener" href="https://wa.me/${waNumber()}?text=${encodeURIComponent('Hello, I need help with my order #' + o.id)}">${icon('whatsapp')}Ask about this order</a>` : ''}</div></div>`;
    } catch (e) { if ($('trackBox')) $('trackBox').innerHTML = `<p class="form-error">${esc(e.message)}</p>`; }
  }

  /* ---------------- RETURNS ---------------- */
  const RETURN_REASONS = ['Damaged / broken', 'Wrong item received', 'Expired / near expiry', 'Quantity mismatch', 'Quality issue', 'Other'];
  const retWindowDays = () => Number(store.return_window_days) || 7;
  // Used until the shop writes its own rules (Admin → Returns → Return rules).
  const defaultReturnRules = () => [
    `Return requests must be made within ${retWindowDays()} days of your order being confirmed.`,
    'Only items that are damaged, wrong, expired or have a quality problem can be returned. Items must be unused and in their original packing.',
    'Attach a clear photo of your bill. Photos of the item and its packing help us decide faster.',
    'Our team reviews every request and replies on WhatsApp. You will see the decision on this page.',
    'Once approved, you will see the address here – bring the items there yourself or send them by TCS.',
    'After we receive and check the items, we will settle it with you on WhatsApp.',
  ];
  const returnRules = () => { const own = String(store.return_policy || '').split('\n').map((x) => x.trim()).filter(Boolean); return own.length ? own : defaultReturnRules(); };
  let returnsCache = null, retBill = null, retPhotos = [];
  async function loadReturns() { returnsCache = (await api('/api/customers/me/returns')).returns || []; return returnsCache; }
  function orderReturnable(o, returns) {
    if (!o || o.status !== 'confirmed') return false;
    const since = new Date(o.confirmed_at || o.order_date).getTime();
    if (!(Date.now() - since <= retWindowDays() * 864e5)) return false;
    return !(returns || []).some((r) => r.order_id === o.id && (r.status === 'pending' || r.status === 'approved'));
  }
  const retStatus = { pending: ['pill-new', 'Under review'], approved: ['pill-confirmed', 'Approved'], rejected: ['pill-cancelled', 'Rejected'], completed: ['pill-confirmed', 'Completed'] };
  const lineQty = (it) => Number(it.confirmed_quantity != null ? it.confirmed_quantity : it.quantity);

  // Shrinks a photo in the browser first, so phone-camera pictures upload quickly.
  function compressImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('Please choose a photo (JPG or PNG).'));
      const fr = new FileReader();
      fr.onerror = () => reject(new Error('Could not read that photo.'));
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Could not open that photo.'));
        img.onload = () => {
          const max = 1400, k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(img, 0, 0, c.width, c.height);
          let q = 0.82, out = c.toDataURL('image/jpeg', q);
          while (out.length > 2.2e6 && q > 0.4) { q -= 0.12; out = c.toDataURL('image/jpeg', q); }
          resolve(out);
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  function retItemsHtml(o) {
    return (o.items || []).map((it) => {
      const have = lineQty(it);
      return `<div class="ret-item"><label><input type="checkbox" data-id="${it.id}" class="ret-pick" /><span><b>${esc(it.product_name)}</b><small>You received ${have} ${esc(it.unit || '')} × ${money(it.price)}</small></span></label><div class="ret-qty"><small>Return qty</small><input type="number" class="ret-qty-in" data-id="${it.id}" min="0" max="${have}" step="any" value="${have}" inputmode="decimal" /></div></div>`;
    }).join('');
  }
  const retPrevHtml = () => (retBill ? `<div class="ret-thumb"><img src="${retBill}" alt="Bill" /><button type="button" data-act="ret-rm-bill" aria-label="Remove">${icon('x')}</button></div>` : '');
  const retPhotosHtml = () => retPhotos.map((p, i) => `<div class="ret-thumb"><img src="${p}" alt="Photo ${i + 1}" /><button type="button" data-act="ret-rm-photo" data-i="${i}" aria-label="Remove">${icon('x')}</button></div>`).join('');

  function returnCardHtml(r) {
    const [cls, label] = retStatus[r.status] || retStatus.pending;
    const items = (r.items || []).map((it) => `${esc(it.product_name)} — ${it.quantity} ${esc(it.unit || '')}`).join('<br>');
    const imgs = [r.bill_image, ...(r.photos || [])].filter(Boolean).map((u, i) => `<a class="ret-thumb sm" href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="${i ? 'Photo' : 'Bill'}" loading="lazy" /></a>`).join('');
    let status = '';
    if (r.status === 'pending') status = `<div class="ret-box wait">${icon('clock')}<div><b>We are reviewing your request</b><p>Our team will reply on WhatsApp. When it is approved, the address and steps appear here.</p></div></div>`;
    else if (r.status === 'approved') {
      const tcs = r.return_method === 'tcs';
      status = `<div class="ret-box ok">${icon('check')}<div><b>Approved – ${tcs ? 'please send the items by ' + esc(r.courier || 'TCS') : 'please bring the items to us'}</b>
        <div class="ret-addr"><small>${tcs ? 'Send to this address' : 'Bring the items to'}</small><div>${esc(r.return_address || '').replace(/\n/g, '<br>')}</div>${r.return_phone ? `<div class="ret-phone">${icon('phone')}<a href="tel:${esc(String(r.return_phone).replace(/[^0-9+]/g, ''))}">${esc(r.return_phone)}</a></div>` : ''}</div>
        <p>${tcs ? `Write <b>Return #${r.id}</b> and your name on the parcel, then send us the TCS tracking number on WhatsApp.` : `Please show <b>Return #${r.id}</b> and your bill when you arrive.`}</p>
        ${r.admin_note ? `<p class="ret-note"><b>Note from the shop:</b> ${esc(r.admin_note)}</p>` : ''}</div></div>`;
    } else if (r.status === 'rejected') status = `<div class="ret-box no">${icon('x')}<div><b>Request not approved</b>${r.admin_note ? `<p>${esc(r.admin_note)}</p>` : ''}<p>If you think this is a mistake, please contact us on WhatsApp.</p></div></div>`;
    else status = `<div class="ret-box ok">${icon('check')}<div><b>Return completed</b>${r.tracking_no ? `<p>Tracking no: <b>${esc(r.tracking_no)}</b></p>` : ''}${r.admin_note ? `<p class="ret-note">${esc(r.admin_note)}</p>` : ''}</div></div>`;
    return `<div class="order-card ret-card">
      <div class="oc-head"><div><div class="oc-id">Return #${r.id}${r.order_id ? ` · Order #${r.order_id}` : ''}</div><div class="oc-date">${esc(fmtDate(r.created_at))}</div></div><span class="pill ${cls}">${label}</span></div>
      <div class="oc-items">${items}</div>
      <p class="muted" style="margin-top:8px"><b>Reason:</b> ${esc(r.reason || '')}${r.details ? ' – ' + esc(r.details) : ''}</p>
      ${imgs ? `<div class="ret-thumbs">${imgs}</div>` : ''}${status}</div>`;
  }

  async function renderReturns() {
    const days = retWindowDays();
    const steps = [['package', 'Choose your order', 'Pick the order and the items you want to return.'], ['tag', 'Attach your bill', 'Upload a clear photo of the bill (and the item if you can).'], ['clock', 'We review it', 'Our team checks it and replies on WhatsApp.'], ['truck', 'Bring or send it', 'After approval, bring the items to the address shown here or send them by TCS.']];
    view().innerHTML = `<div class="container page">
      <div class="page-head"><div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><span>Returns</span></div><h1 class="page-title">Returns</h1><p class="page-sub">Something wrong with your order? Request a return in a few steps.</p></div>
      <div class="ret-steps">${steps.map((s, i) => `<div class="ret-step"><span class="ret-n">${i + 1}</span>${icon(s[0])}<b>${s[1]}</b><small>${s[2]}</small></div>`).join('')}</div>
      <div class="card ret-policy"><h3>Return rules</h3><ul>${returnRules().map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="muted">Return window: <b>${days} days</b> from order confirmation.</p></div>
      <div id="retBox"><div class="skeleton" style="height:200px"></div></div></div>`;
    if (!customer) { $('retBox').innerHTML = `<div class="empty">${icon('rotate')}<h3>Log in to request a return</h3><p>Your orders are linked to your account. Log in to choose the order you want to return.</p><a class="btn btn-primary" href="#/login?next=%2Freturns">${t('login')}</a></div>`; return; }
    try {
      const [orders, returns] = await Promise.all([loadOrders(), loadReturns()]); if (currentRoute.name !== 'returns') return;
      const eligible = orders.filter((o) => orderReturnable(o, returns));
      const wanted = Number(currentRoute.q.get('order')); const first = eligible.find((o) => o.id === wanted) || eligible[0];
      retBill = null; retPhotos = [];
      const wa = waNumber();
      const form = eligible.length ? `<div class="card ret-form" id="retForm"><h3>Request a return</h3>
        <div class="field"><label for="ret_order">Order</label><select id="ret_order" data-act="ret-order">${eligible.map((o) => `<option value="${o.id}" ${o === first ? 'selected' : ''}>Order #${o.id} — ${esc(fmtDate(o.order_date))} — ${money(orderTotal(o))}</option>`).join('')}</select></div>
        <div class="field"><label>Items to return</label><div id="retItems">${retItemsHtml(first)}</div></div>
        <div class="two-col" style="gap:14px"><div class="field"><label for="ret_reason">Reason</label><select id="ret_reason">${RETURN_REASONS.map((r) => `<option>${esc(r)}</option>`).join('')}</select></div></div>
        <div class="field"><label for="ret_details">Details (optional)</label><textarea id="ret_details" rows="3" maxlength="1000" placeholder="Tell us what happened"></textarea></div>
        <div class="field"><label>Photo of your bill <span class="req">required</span></label><label class="ret-upload" for="ret_bill">${icon('tag')}<span>Tap to take or choose a photo of the bill</span></label><input type="file" id="ret_bill" accept="image/*" data-act="ret-bill" hidden /><div class="ret-thumbs" id="retBillPrev"></div></div>
        <div class="field"><label>Photos of the item (optional, up to 3)</label><label class="ret-upload" for="ret_photos">${icon('package')}<span>Add photos of the item / packing</span></label><input type="file" id="ret_photos" accept="image/*" multiple data-act="ret-photos" hidden /><div class="ret-thumbs" id="retPhotoPrev"></div></div>
        <label class="ret-agree"><input type="checkbox" id="ret_agree" /><span>I have read the return rules above.</span></label>
        <p id="retError" class="form-error" style="display:none"></p>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-primary btn-lg" data-act="ret-submit">${icon('rotate')}Send return request</button>${wa ? `<a class="btn btn-whatsapp btn-lg" id="retWa" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent('Hello, I want to return items from order #' + first.id + '. I will send the bill photo here.')}">${icon('whatsapp')}Message us instead</a>` : ''}</div></div>`
        : `<div class="empty">${icon('rotate')}<h3>No orders can be returned right now</h3><p>Only confirmed orders within ${days} days, with no open return request, can be returned. If you need help, contact us on WhatsApp.</p>${wa ? `<a class="btn btn-whatsapp" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent('Hello, I need help with a return.')}">${icon('whatsapp')}Message us</a>` : ''}</div>`;
      $('retBox').innerHTML = form + (returns.length ? `<div class="section-head" style="margin-top:30px"><h2 class="section-title">My return requests</h2></div>${returns.map(returnCardHtml).join('')}` : '');
    } catch (e) { if ($('retBox')) $('retBox').innerHTML = `<p class="form-error">${esc(e.message)}</p>`; }
  }

  async function submitReturn() {
    const err = $('retError'); const btn = document.querySelector('[data-act="ret-submit"]');
    const fail = (m) => { err.textContent = m; err.style.display = 'block'; err.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    err.style.display = 'none';
    const orderId = Number($('ret_order').value);
    const items = [...document.querySelectorAll('.ret-pick:checked')].map((c) => { const q = document.querySelector(`.ret-qty-in[data-id="${c.dataset.id}"]`); return { order_item_id: Number(c.dataset.id), quantity: Number(q.value), max: Number(q.max) }; });
    if (!items.length) return fail('Tick at least one item you want to return.');
    const badQty = items.find((i) => !(i.quantity > 0) || i.quantity > i.max); if (badQty) return fail('Please enter a valid return quantity (not more than you received).');
    if (!retBill) return fail('Please attach a photo of your bill.');
    if (!$('ret_agree').checked) return fail('Please confirm you have read the return rules.');
    btn.disabled = true; btn.textContent = 'Uploading…';
    try {
      const up = async (d) => (await api('/api/customers/me/upload-image', { method: 'POST', body: JSON.stringify({ data: d }) })).url;
      const bill_image = await up(retBill); const photos = []; for (const p of retPhotos) photos.push(await up(p));
      await api('/api/customers/me/returns', { method: 'POST', body: JSON.stringify({ order_id: orderId, items: items.map((i) => ({ order_item_id: i.order_item_id, quantity: i.quantity })), reason: $('ret_reason').value, details: $('ret_details').value.trim(), bill_image, photos }) });
      toast('Return request sent – we will reply on WhatsApp'); window.scrollTo(0, 0); renderReturns();
    } catch (e) {
      btn.disabled = false; btn.innerHTML = `${icon('rotate')}Send return request`;
      fail(/not configured|upload/i.test(e.message) ? 'Photo upload is not working right now. Please use “Message us instead” and send the bill photo on WhatsApp.' : e.message);
    }
  }
  async function addRetPhotos(files, single) {
    const err = $('retError'); if (err) err.style.display = 'none';
    try {
      if (single) { retBill = await compressImage(files[0]); $('retBillPrev').innerHTML = retPrevHtml(); }
      else { for (const f of [...files].slice(0, 3 - retPhotos.length)) retPhotos.push(await compressImage(f)); $('retPhotoPrev').innerHTML = retPhotosHtml(); }
    } catch (e) { toast(e.message, { err: true }); }
  }

  /* ---------------- STATIC PAGES ---------------- */
  function renderAbout() {
    const brands = getBrands(); const name = esc(store.store_name || 'IQBAL TRADER');
    view().innerHTML = `<div class="container page">
      <div class="page-head"><div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><span>${t('navAbout')}</span></div></div>
      <div class="about-hero"><h1>${name} – your trusted distribution partner</h1><p>We bring leading household and baby-care brands from the manufacturer to your shop and home. Every product we supply is original, fairly priced and backed by a team that is one WhatsApp message away.</p></div>
      <div class="stat-row"><div class="stat"><b>${brands.length}</b><span>Trusted brands</span></div><div class="stat"><b>${products.length}</b><span>Products available</span></div><div class="stat"><b>100%</b><span>Original products</span></div><div class="stat"><b>24/7</b><span>Customer support</span></div></div>
      <div class="section-head"><h2 class="section-title">Brands we distribute</h2></div>
      <div class="brand-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">${brands.map(brandCardHtml).join('')}</div>
      <div class="section-head" style="margin-top:36px"><h2 class="section-title">Why shop with us</h2></div>
      <div class="two-col">
        <div class="card"><h3 style="color:var(--navy);margin-bottom:8px">Original products only</h3><p class="muted">We supply authentic products directly from the brands we represent, so you always know what you are getting.</p></div>
        <div class="card"><h3 style="color:var(--navy);margin-bottom:8px">Shop &amp; home pricing</h3><p class="muted">Order by piece, box or carton – choose the pack size that suits your shop or your family.</p></div>
        <div class="card"><h3 style="color:var(--navy);margin-bottom:8px">Personal service on WhatsApp</h3><p class="muted">After you place an order our team confirms it with you directly on WhatsApp.</p></div>
        <div class="card"><h3 style="color:var(--navy);margin-bottom:8px">Easy reordering</h3><p class="muted">Your order history is saved, so repeating a previous order takes a single tap.</p></div>
      </div></div>`;
  }
  function renderContact() {
    const wa = (store.contact_whatsapp || []).filter(Boolean), ph = (store.contact_phone || []).filter(Boolean), em = (store.contact_email || []).filter(Boolean);
    const rows = [
      ...wa.map((n) => `<div class="contact-item">${icon('whatsapp')}<div><small>WhatsApp</small><a href="https://wa.me/${String(n).replace(/[^0-9]/g, '')}" target="_blank" rel="noopener">${esc(n)}</a></div></div>`),
      ...ph.map((n) => `<div class="contact-item">${icon('phone')}<div><small>Call us</small><a href="tel:${String(n).replace(/[^0-9+]/g, '')}">${esc(n)}</a></div></div>`),
      ...em.map((e) => `<div class="contact-item">${icon('mail')}<div><small>Email</small><a href="mailto:${esc(e)}">${esc(e)}</a></div></div>`),
    ];
    view().innerHTML = `<div class="container page">
      <div class="page-head"><div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><span>${t('navContact')}</span></div><h1 class="page-title">${t('navContact')}</h1><p class="page-sub">We're here to help – 24/7.</p></div>
      <div class="contact-grid">
        <div class="card"><h3 style="color:var(--navy);margin-bottom:8px">Get in touch</h3>${rows.length ? rows.join('') : '<p class="muted">Contact details will appear here once they are added in the admin panel.</p>'}</div>
        ${waNumber() ? `<div class="card"><h3 style="color:var(--navy);margin-bottom:6px">Send us a message</h3><p class="muted" style="margin-bottom:14px">Your message opens in WhatsApp, ready to send.</p>
          <div class="field"><label for="ct_name">Your name</label><input id="ct_name" value="${esc(customer ? customer.name : '')}" /></div>
          <div class="field"><label for="ct_msg">Message</label><textarea id="ct_msg" rows="4" placeholder="How can we help?"></textarea></div>
          <p id="contactError" class="form-error" style="display:none"></p>
          <button class="btn btn-whatsapp btn-lg" data-act="contact-send">${icon('whatsapp')}Send on WhatsApp</button></div>` : ''}
      </div></div>`;
  }
  const FAQS = [
    ['How do I place an order?', 'Add products to your cart, open the cart and press Checkout. You need an account to place an order – it only takes a minute. After you place the order our team contacts you on WhatsApp to confirm it.'],
    ['Do I need an account?', 'You can browse products without one. An account is needed to place orders, save products to your wishlist, write reviews and see your order history.'],
    ['Why am I asked to verify my WhatsApp number?', 'After you sign up we send a 6-digit code on WhatsApp. Enter it in the yellow banner at the top of the page within 30 hours to keep your account active.'],
    ['Can I buy by the box or carton?', 'Yes. Many products can be bought by piece, box or carton – pick the pack size on the product card or product page. Prices are shown for each option.'],
    ['How can I track my order?', 'Open Track Order from the menu (or My Orders in your account). You can see whether your order is awaiting confirmation, confirmed or cancelled, and any quantity changes made by our team.'],
    ['Is shipping free?', `Orders above Rs. ${CONFIG.FREE_SHIPPING_MIN.toLocaleString('en-US')} qualify for free shipping. Our team confirms the details with you on WhatsApp.`],
    ['What if a product is out of stock?', 'Press “Notify me” on the product and we will send you a WhatsApp message when it is back.'],
    ['How do returns work?', 'Open Returns from the menu, choose your confirmed order and the items, attach a photo of your bill and send the request. Our team reviews it and replies on WhatsApp. Once approved, the address appears on the Returns page – bring the items there or send them by TCS. See the return rules on that page.'],
    ['I forgot my password.', 'On the login page press “Forgot password?”, enter your WhatsApp number and we will send you a new password.'],
    ['Are the products original?', 'Yes. We distribute original products from the brands listed on our site.'],
  ];
  function renderFaq() {
    view().innerHTML = `<div class="container page"><div class="page-head"><div class="crumbs"><a href="#/">${t('navHome')}</a><span class="sep">›</span><span>${t('navFaq')}</span></div><h1 class="page-title">Frequently Asked Questions</h1><p class="page-sub">Quick answers to common questions.</p></div>
      <div class="faq-list">${FAQS.map(([q, a], i) => `<div class="faq-item ${i === 0 ? 'open' : ''}"><button class="faq-q" data-act="faq" aria-expanded="${i === 0}"><span>${esc(q)}</span>${icon('chev-down')}</button><div class="faq-a">${esc(a)}</div></div>`).join('')}</div>
      <div class="card" style="max-width:880px;margin-top:26px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap"><div><h3 style="color:var(--navy)">Still have a question?</h3><p class="muted">Our team is available 24/7.</p></div><a class="btn btn-primary" href="#/contact">${t('navContact')}</a></div></div>`;
  }
  function renderNotFound() {
    view().innerHTML = `<div class="container page"><div class="empty">${icon('help')}<h3>Page not found</h3><p>The page you are looking for does not exist.</p><a class="btn btn-primary" href="#/">${t('navHome')}</a></div></div>`;
  }

  /* ---------------- Global click / change handling ---------------- */
  document.addEventListener('click', (e) => {
    // close dropdowns when clicking elsewhere
    if (!e.target.closest('#accountWrap')) { $('accountMenu').hidden = true; $('accountBtn').setAttribute('aria-expanded', 'false'); }
    if (!e.target.closest('#searchForm')) hideSuggest();

    const el = e.target.closest('[data-act]');
    if (el) {
      const act = el.dataset.act; const pid = el.dataset.pid; const p = pid ? products.find((x) => x.id === Number(pid)) : null;
      const stop = () => { e.preventDefault(); e.stopPropagation(); };
      switch (act) {
        case 'fav': stop(); toggleFavorite(pid); return;
        case 'add': stop(); if (p) changeQty(p, currentInfo(p).info, 1); return;
        case 'inc': stop(); if (p) changeQty(p, currentInfo(p).info, 1, true); return;
        case 'dec': stop(); if (p) changeQty(p, currentInfo(p).info, -1); return;
        case 'unit': stop(); selectedUnit[Number(pid)] = el.dataset.unit; if (currentRoute.name === 'product' && pdProduct && pdProduct.id === Number(pid)) renderPdInfo(); refreshCards(pid); return;
        case 'rate': stop(); openReviews(pid); return;
        case 'notify': stop(); requestNotify(pid); return;
        case 'close-modal': closeModal(); return;
        case 'lang': stop(); closeDrawer(); setLang(lang === 'ur' ? 'en' : 'ur'); return;
        case 'submit-review': submitReview(pid); return;
        case 'car': { stop(); const tr = el.closest('.carousel').querySelector('.car-track'); tr.scrollBy({ left: Number(el.dataset.dir) * tr.clientWidth * 0.85, behavior: 'smooth' }); return; }
        case 'hero-prev': case 'hero-next': case 'hero-go': { const h = document.querySelector('.hero'); if (h && h._show) { h._show(act === 'hero-go' ? Number(el.dataset.i) : heroIndex + (act === 'hero-next' ? 1 : -1)); h._restart(); } return; }
        case 'thumb': { const img = $('pdMainImg'); if (img) img.src = el.dataset.src; document.querySelectorAll('.pd-thumb').forEach((b) => b.classList.toggle('active', b === el)); return; }
        case 'filter': stop(); navigate(el.dataset.to); return;
        case 'more': listLimit += CONFIG.PAGE_SIZE; renderListing(); return;
        case 'filters-open': $('filtersPanel').classList.add('open'); $('filtersBackdrop').hidden = false; return;
        case 'filters-close': { const f = $('filtersPanel'); if (f) f.classList.remove('open'); const b = $('filtersBackdrop'); if (b) b.hidden = true; return; }
        case 'line-inc': setLineQty(el.dataset.key, (cart[el.dataset.key] ? cart[el.dataset.key].qty : 0) + 1); return;
        case 'line-dec': setLineQty(el.dataset.key, (cart[el.dataset.key] ? cart[el.dataset.key].qty : 0) - 1); return;
        case 'line-remove': setLineQty(el.dataset.key, 0); toast('Item removed from cart'); return;
        case 'clear-cart': cart = {}; saveCart(); refreshHeader(); renderCart(); return;
        case 'to-checkout': navigate(customer ? '/checkout' : '/login?next=' + encodeURIComponent('/checkout')); if (!customer) toast('Please log in to place your order'); return;
        case 'place-order': placeOrder(); return;
        case 'ret-submit': submitReturn(); return;
        case 'ret-rm-bill': retBill = null; $('retBillPrev').innerHTML = ''; return;
        case 'ret-rm-photo': retPhotos.splice(Number(el.dataset.i), 1); $('retPhotoPrev').innerHTML = retPhotosHtml(); return;
        case 'login': doLogin(); return;
        case 'verify-login': doVerifyLogin(); return;
        case 'vl-back': stop(); pendingVerifyLogin = null; $('loginForm').style.display = 'block'; $('verifyLoginForm').style.display = 'none'; return;
        case 'forgot': stop(); $('f_whatsapp').value = $('l_whatsapp') ? $('l_whatsapp').value.trim() : ''; $('forgotError').style.display = 'none'; $('forgotMsg').style.display = 'none'; $('forgotOverlay').hidden = false; return;
        case 'acct': signupType = el.dataset.type; document.querySelectorAll('.acct-card').forEach((c) => c.classList.toggle('active', c === el)); $('s_shop_field').style.display = signupType === 'business' ? '' : 'none'; $('s_name_label').textContent = signupType === 'business' ? 'Owner name' : 'Your name'; $('signupSubtext').textContent = signupType === 'business' ? 'Tell us about your shop - it only takes a minute.' : 'Tell us a bit about yourself - it only takes a minute.'; return;
        case 'signup': doSignup(); return;
        case 'logout': stop(); $('accountMenu').hidden = true; closeDrawer(); doLogout(); return;
        case 'save-profile': saveProfile(); return;
        case 'save-password': savePassword(); return;
        case 'submit-feedback': submitFeedback(); return;
        case 'reorder': reorder(el.dataset.id); return;
        case 'faq': { const item = el.closest('.faq-item'); item.classList.toggle('open'); el.setAttribute('aria-expanded', item.classList.contains('open')); return; }
        case 'contact-send': {
          const msg = $('ct_msg').value.trim(); const err = $('contactError'); err.style.display = 'none';
          if (!msg) { err.textContent = 'Please write your message first.'; err.style.display = 'block'; return; }
          window.open('https://wa.me/' + waNumber() + '?text=' + encodeURIComponent((($('ct_name').value.trim()) ? 'Hello, I am ' + $('ct_name').value.trim() + '. ' : 'Hello. ') + msg), '_blank', 'noopener'); return;
        }
        default: break;
      }
    }
    // star pickers (reviews / feedback)
    const star = e.target.closest('.star-pick');
    if (star) { reviewStar = Number(star.dataset.star); star.parentNode.querySelectorAll('.star-pick').forEach((s) => s.classList.toggle('filled', Number(s.dataset.star) <= reviewStar)); return; }
    // whole product card -> product page
    const card = e.target.closest('[data-open]');
    if (card && !e.target.closest('a')) { navigate('/product/' + card.dataset.open); return; }
    // modal backdrop
    if (e.target.id === 'modalRoot') closeModal();
    if (e.target.id === 'forgotOverlay') $('forgotOverlay').hidden = true;
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    if (el.dataset.act === 'sort') navigate(listingHash(listingParams(), { sort: el.value }));
    else if (el.dataset.act === 'stock') navigate(listingHash(listingParams(), { stock: el.checked }));
    else if (el.dataset.act === 'track-pick') navigate('/track?order=' + el.value);
    else if (el.dataset.act === 'ret-order') { const o = (ordersCache || []).find((x) => x.id === Number(el.value)); if (o) { $('retItems').innerHTML = retItemsHtml(o); const w = $('retWa'); if (w) w.href = w.href.replace(/order%20%23\d+/, 'order%20%23' + o.id); } }
    else if (el.dataset.act === 'ret-bill' && el.files.length) { addRetPhotos(el.files, true); el.value = ''; }
    else if (el.dataset.act === 'ret-photos' && el.files.length) { addRetPhotos(el.files, false); el.value = ''; }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeModal(); closeDrawer(); $('forgotOverlay').hidden = true; $('accountMenu').hidden = true; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-open]') && e.target === e.target.closest('[data-open]')) { e.preventDefault(); navigate('/product/' + e.target.dataset.open); }
  });

  /* ---------------- Static header / drawer wiring ---------------- */
  $('menuBtn').addEventListener('click', openDrawer);
  $('closeDrawer').addEventListener('click', closeDrawer);
  $('drawerOverlay').addEventListener('click', closeDrawer);
  $('langBtn').addEventListener('click', () => setLang(lang === 'ur' ? 'en' : 'ur'));
  $('accountBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!customer) { navigate('/login'); return; }
    const m = $('accountMenu'); m.hidden = !m.hidden; $('accountBtn').setAttribute('aria-expanded', String(!m.hidden));
  });
  $('closeForgot').addEventListener('click', () => { $('forgotOverlay').hidden = true; });
  $('forgotSubmitBtn').addEventListener('click', async () => {
    const err = $('forgotError'), msg = $('forgotMsg'); err.style.display = 'none'; msg.style.display = 'none';
    const whatsapp = $('f_whatsapp').value.trim(); if (!whatsapp) { err.textContent = 'Please enter your WhatsApp number.'; err.style.display = 'block'; return; }
    const btn = $('forgotSubmitBtn'); btn.disabled = true; btn.textContent = 'Sending...';
    try { const d = await api('/api/customers/forgot-password', { method: 'POST', body: JSON.stringify({ whatsapp }) }); msg.textContent = d.message || 'If this WhatsApp number has an account, a new password has been sent to it.'; msg.style.display = 'block'; }
    catch (e) { err.textContent = e.message; err.style.display = 'block'; }
    finally { btn.disabled = false; btn.textContent = t('sendNewPassword'); }
  });
  verifyOtp = createOtpBoxes($('verifyOtp'), {
    onChange: (v) => { $('verifyCodeBtn').disabled = v.length < 6; $('verifyError').style.display = 'none'; },
    onEnter: () => { if (!$('verifyCodeBtn').disabled) $('verifyCodeBtn').click(); },
  });
  $('verifyCodeBtn').addEventListener('click', submitVerifyCode);
  wireSearch();
  window.addEventListener('hashchange', () => route());
  setInterval(markActive, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') markActive(); });
  window.addEventListener('error', (e) => console.error('[store]', e.message));

  /* ---------------- Boot ---------------- */
  let bootDone = false;
  (function applyTheme() {
    const wanted = new URLSearchParams(location.search).get('theme') || CONFIG.THEME;
    const theme = ['classic', 'emerald', 'royal', 'sunset', 'fire', 'electric', 'candy'].includes(wanted) ? wanted : 'classic';
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--navy').trim() || '#0a1f5c';
  })();
  (async () => {
    applyI18n();
    // Old shared links looked like /?product=12 - keep them working.
    const legacy = new URLSearchParams(location.search).get('product');
    if (legacy && /^\d+$/.test(legacy)) history.replaceState(null, '', location.pathname + '#/product/' + legacy);
    renderFooter(); renderNavMenus(); refreshHeader();
    const storeP = loadStoreInfo();
    if (token && idleTimedOut()) clearPersistedToken();
    if (token) {
      try { customer = (await api('/api/customers/me')).customer; markActive(); }
      catch (e) { clearPersistedToken(); customer = null; }
    }
    await Promise.all([storeP, loadProducts()]);
    if (customer) { await Promise.all([loadFavoriteIds(), loadNotifyIds()]); updateVerifyBanner(); }
    refreshHeader();
    bootDone = true;
    route('top');
  })().catch((e) => { console.error(e); bootDone = true; route('top'); }).finally(() => { const l = $('bootLoading'); if (l) l.style.display = 'none'; });
})();
