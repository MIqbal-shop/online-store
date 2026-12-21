(() => {
  const $ = (id) => document.getElementById(id);
  const money = (n) => 'Rs ' + Math.round(Number(n) || 0).toLocaleString('en-US');
  try { localStorage.removeItem('admin_token'); } catch (e) { /* old saved login from before */ }
  let token = sessionStorage.getItem('admin_token') || '';
  let needsSetup = false;

  function authHeaders() {
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, { headers: authHeaders(), ...opts });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong.');
    return data;
  }

  // ---- Setup / Login ----
  async function checkSetup() {
    const data = await fetch('/api/admin/setup-status').then((r) => r.json());
    needsSetup = data.needsSetup;
    if (needsSetup) {
      $('loginTitle').textContent = 'Create Admin Account';
      $('loginSubtitle').textContent = 'First time here - set your username and password.';
      $('confirmPwField').style.display = 'block';
      $('loginSubmitBtn').textContent = 'Create Account';
    }
  }

  $('loginSubmitBtn').addEventListener('click', async () => {
    const errEl = $('loginError');
    errEl.style.display = 'none';
    const username = $('loginUsername').value.trim();
    const password = $('loginPassword').value;
    try {
      let data;
      if (needsSetup) {
        const confirm = $('loginPasswordConfirm').value;
        if (password !== confirm) throw new Error('Passwords do not match.');
        data = await fetch('/api/admin/setup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) }).then(async (r) => {
          const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
        });
      } else {
        data = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) }).then(async (r) => {
          const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
        });
      }
      token = data.token;
      sessionStorage.setItem('admin_token', token);
      showAdmin();
    } catch (e) {
      errEl.textContent = e.message;
      errEl.style.display = 'block';
    }
  });

  $('logoutBtn').addEventListener('click', async () => {
    try { await api('/api/admin/logout', { method: 'POST' }); } catch {}
    token = '';
    sessionStorage.removeItem('admin_token');
    location.reload();
  });

  function showAdmin() {
    $('loginWrap').style.display = 'none';
    $('adminShell').style.display = 'flex';
    loadDashboard();
    loadProducts();
    loadOrders();
    loadApiKey();
    loadStoreSettings();
    loadStockAlerts();
    loadReturns();
    refreshVerifBadge();
  }

  // ---- Tabs ----
  document.querySelectorAll('.admin-tab[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab[data-tab]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      ['dashboard', 'products', 'orders', 'history', 'customers', 'broadcast', 'reviews', 'stock-alerts', 'returns', 'store', 'verifications', 'resets', 'account', 'settings'].forEach((t) => $('tab-' + t).style.display = t === btn.dataset.tab ? 'block' : 'none');
      if (btn.dataset.tab === 'verifications') loadVerifications();
      if (btn.dataset.tab === 'resets') loadPasswordResets();
      if (btn.dataset.tab === 'dashboard') loadDashboard();
      if (btn.dataset.tab === 'customers') loadCustomers();
      if (btn.dataset.tab === 'history') loadHistory();
      if (btn.dataset.tab === 'reviews') loadReviews();
      if (btn.dataset.tab === 'stock-alerts') loadStockAlerts();
      if (btn.dataset.tab === 'returns') { loadReturnSettings(); loadReturns(); }
      if (btn.dataset.tab === 'orders') loadOrders();
      currentTab = btn.dataset.tab;
    });
  });
  let currentTab = 'dashboard';

  // Orders can arrive any time, so on top of refreshing whenever the Orders
  // tab is opened, also quietly re-fetch every 20s while it's the tab
  // being looked at - a plain click into the app (login) only fetches
  // once, so without this a new order sits invisible here until the admin
  // happens to leave and re-enter the tab.
  // Orders can arrive any time. While the Orders tab itself is open, fully
  // re-fetch every 20s so new orders/edits appear without the admin having
  // to leave and re-enter the tab. From any other tab, just refresh the
  // sidebar badge count every 20s so a new order is still noticeable.
  setInterval(() => {
    if (currentTab === 'orders') loadOrders();
    else api('/api/admin/orders').then((data) => updateOrdersTabBadge((data.orders || []).length)).catch(() => {});
    if (currentTab === 'verifications') loadVerifications(); else refreshVerifBadge();
    loadReturns();
  }, 20000);
  $('refreshOrdersBtn').addEventListener('click', loadOrders);

  // ---- Products ----
  let products = [];

  async function loadProducts() {
    try {
      const data = await api('/api/admin/products');
      products = data.products || [];
      renderProducts();
    } catch (e) { console.error(e); }
  }

function priceSummary(p) {
    if (p.packing_type === 'carton_box_piece') return `${money(p.price_carton)}/Carton &middot; ${money(p.price_box)}/Box &middot; ${money(p.price_piece)}/Piece`;
    if (p.packing_type === 'carton_piece') return `${money(p.price_carton)}/Carton &middot; ${money(p.price_piece)}/Piece`;
    if (p.packing_type === 'box_piece') return `${money(p.price_box)}/Box &middot; ${money(p.price_piece)}/Piece`;
    return `${money(p.price)} ${p.unit ? '/ ' + escapeHtml(p.unit) : ''}`;
  }

  function renderProducts() {
    const box = $('productsList');
    box.innerHTML = '';
    if (products.length === 0) {
      box.innerHTML = '<div class="empty-note">No products yet - add one with "+ New Product".</div>';
      return;
    }
    for (const p of products) {
      const inStock = p.in_stock !== false;
      const row = document.createElement('div');
      row.className = 'admin-row';
      row.innerHTML = `
        ${p.image ? `<img class="thumb" src="${p.image}" />` : `<div class="thumb"></div>`}
        <div style="flex:1;">
          <div style="font-weight:700; font-size:18.5px;">${escapeHtml(p.name)} ${p.active ? '' : '<span class="pill-status pill-cancelled">Hidden</span>'} <span class="pill-status ${inStock ? 'pill-in' : 'pill-out'}">${inStock ? 'In stock' : 'Out of stock'}</span></div>
          <div style="font-size:15px; color:var(--ink-soft); margin-top:6px;">${priceSummary(p)} ${p.company ? '&middot; ' + escapeHtml(p.company) : ''} ${p.category ? '&middot; ' + escapeHtml(p.category) : ''} ${p.discount_percent > 0 ? `&middot; <span style="color:#e2632c; font-weight:700;">-${p.discount_percent}% OFF</span>` : ''}</div>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn stock-toggle-btn ${inStock ? 'active-in' : ''} stock-in-btn" style="padding:12px 18px; font-size:14px;">In stock</button>
          <button class="btn stock-toggle-btn ${!inStock ? 'active-out' : ''} stock-out-btn" style="padding:12px 18px; font-size:14px;">Out of stock</button>
          <button class="btn btn-ghost edit-btn" style="padding:12px 20px; font-size:14px;">Edit</button>
        </div>
      `;
      row.querySelector('.edit-btn').addEventListener('click', () => openProductModal(p));
      row.querySelector('.stock-in-btn').addEventListener('click', () => toggleStock(p.id, true));
      row.querySelector('.stock-out-btn').addEventListener('click', () => toggleStock(p.id, false));
      box.appendChild(row);
    }
  }

  async function toggleStock(id, in_stock) {
    try {
      await api(`/api/admin/products/${id}/stock`, { method: 'PUT', body: JSON.stringify({ in_stock }) });
      loadProducts();
    } catch (e) { alert(e.message); }
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ---- Show/Hide toggle for every password field on the page ----
  function wirePasswordToggles() {
    document.querySelectorAll('input[type="password"]').forEach((input) => {
      if (input.closest('.pw-wrap')) return; // already wired
      const wrap = document.createElement('div');
      wrap.className = 'pw-wrap';
      input.parentNode.insertBefore(wrap, input);
      wrap.appendChild(input);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pw-toggle-btn';
      btn.textContent = 'Show';
      btn.addEventListener('click', () => {
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        btn.textContent = showing ? 'Show' : 'Hide';
      });
      wrap.appendChild(btn);
    });
  }
  wirePasswordToggles();

  // ---- Sidebar collapse (desktop) ----
  function applySidebarCollapsed(collapsed) {
    $('adminSide').classList.toggle('collapsed', collapsed);
    localStorage.setItem('admin_sidebar_collapsed', collapsed ? '1' : '0');
  }
  applySidebarCollapsed(localStorage.getItem('admin_sidebar_collapsed') === '1');
  $('collapseSidebarBtn').addEventListener('click', () => {
    applySidebarCollapsed(!$('adminSide').classList.contains('collapsed'));
  });

  $('newProductBtn').addEventListener('click', () => openProductModal(null));
  $('closeProductModal').addEventListener('click', () => $('productOverlay').style.display = 'none');
  $('productOverlay').addEventListener('click', (e) => { if (e.target.id === 'productOverlay') $('productOverlay').style.display = 'none'; });

  const MAX_PRODUCT_IMAGES = 6;
  let currentImages = []; // array of uploaded URLs (or leftover base64 for old, un-migrated products)

  function renderImagePreviews() {
    const box = $('p_image_previews');
    box.innerHTML = '';
    currentImages.forEach((url, i) => {
      const thumb = document.createElement('div');
      thumb.style.cssText = 'position:relative; width:72px; height:72px;';
      thumb.innerHTML = `
        <img src="${url}" style="width:100%; height:100%; object-fit:cover; border-radius:8px; border:1px solid var(--line);" />
        <button type="button" data-remove-img="${i}" style="position:absolute; top:-6px; right:-6px; width:20px; height:20px; border-radius:50%; background:#e4483f; color:#fff; border:none; cursor:pointer; font-size:12px; line-height:1;">✕</button>
      `;
      thumb.querySelector('[data-remove-img]').addEventListener('click', () => {
        currentImages.splice(i, 1);
        renderImagePreviews();
      });
      box.appendChild(thumb);
    });
    $('p_image_file').disabled = currentImages.length >= MAX_PRODUCT_IMAGES;
  }

  function openProductModal(product) {
    $('productError').style.display = 'none';
    $('productModalTitle').textContent = product ? 'Edit Product' : 'New Product';
    $('p_id').value = product?.id || '';
    $('p_name').value = product?.name || '';
    const pt = product?.packing_type || 'single';
    $('p_packing_type').value = pt;
    $('p_unit').value = product?.unit || '';
    $('p_price').value = product?.price || '';
    $('p_price_carton').value = product?.price_carton ?? '';
    $('p_price_box').value = product?.price_box ?? '';
    $('p_price_piece').value = product?.price_piece ?? '';
    $('p_description').value = product?.description || '';
    $('p_company').value = product?.company || '';
    $('p_category').value = product?.category || '';
    $('p_discount_percent').value = product?.discount_percent || '';
    $('p_active').checked = product ? !!product.active : true;
    setStockToggle(product ? product.in_stock !== false : true);
    applyPackingTypeUI(pt);
    currentImages = Array.isArray(product?.images) && product.images.length
      ? [...product.images]
      : (product?.image ? [product.image] : []);
    renderImagePreviews();
    $('p_image_status').style.display = 'none';
    $('p_image_file').value = '';
    $('deleteProductBtn').style.display = product ? 'inline-flex' : 'none';
    $('productOverlay').style.display = 'flex';
  }

  function applyPackingTypeUI(pt) {
    $('p_single_fields').style.display = pt === 'single' ? 'block' : 'none';
    $('p_multi_fields').style.display = pt === 'single' ? 'none' : 'block';
    $('p_carton_field').style.display = (pt === 'carton_piece' || pt === 'carton_box_piece') ? 'block' : 'none';
    $('p_box_field').style.display = (pt === 'carton_box_piece' || pt === 'box_piece') ? 'block' : 'none';
    $('p_packing_type').value = pt;
    document.querySelectorAll('.packing-opt').forEach((btn) => btn.classList.toggle('active', btn.dataset.pt === pt));
  }
  document.querySelectorAll('.packing-opt').forEach((btn) => {
    btn.addEventListener('click', () => applyPackingTypeUI(btn.dataset.pt));
  });

  function setStockToggle(inStock) {
    $('p_in_stock').value = inStock ? 'true' : 'false';
    $('p_stock_in').classList.toggle('active-in', inStock);
    $('p_stock_out').classList.toggle('active-out', !inStock);
  }
  $('p_stock_in').addEventListener('click', () => setStockToggle(true));
  $('p_stock_out').addEventListener('click', () => setStockToggle(false));

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read that file.'));
      reader.readAsDataURL(file);
    });
  }

  $('p_image_file').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const room = MAX_PRODUCT_IMAGES - currentImages.length;
    if (room <= 0) { alert(`You can add up to ${MAX_PRODUCT_IMAGES} photos per product.`); return; }
    const toUpload = files.slice(0, room);
    const statusEl = $('p_image_status');
    statusEl.style.display = 'block';
    for (let i = 0; i < toUpload.length; i++) {
      statusEl.textContent = `Uploading photo ${i + 1} of ${toUpload.length}...`;
      try {
        const dataUrl = await readFileAsDataUrl(toUpload[i]);
        const { url } = await api('/api/admin/upload-image', {
          method: 'POST',
          body: JSON.stringify({ data: dataUrl, filename: $('p_name').value.trim() || 'product' }),
        });
        currentImages.push(url);
        renderImagePreviews();
      } catch (err) {
        alert(`Photo upload failed: ${err.message}`);
        break;
      }
    }
    statusEl.style.display = 'none';
  });

  $('saveProductBtn').addEventListener('click', async () => {
    const errEl = $('productError');
    errEl.style.display = 'none';
    const id = $('p_id').value;
    const pt = $('p_packing_type').value;
    const body = {
      name: $('p_name').value.trim(),
      packing_type: pt,
      unit: $('p_unit').value.trim(),
      price: $('p_price').value,
      price_carton: $('p_price_carton').value,
      price_box: $('p_price_box').value,
      price_piece: $('p_price_piece').value,
      description: $('p_description').value.trim(),
      company: $('p_company').value.trim(),
      category: $('p_category').value.trim(),
      discount_percent: $('p_discount_percent').value.trim(),
      images: currentImages,
      active: $('p_active').checked,
      in_stock: $('p_in_stock').value === 'true',
    };
    if (!body.name) { errEl.textContent = 'Please enter a product name.'; errEl.style.display = 'block'; return; }
    if (pt === 'single' && !body.unit) { errEl.textContent = 'Please enter a unit name.'; errEl.style.display = 'block'; return; }
    if (pt === 'carton_piece' && (body.price_carton === '' || body.price_piece === '')) {
      errEl.textContent = 'Please enter both Carton price and Piece price.'; errEl.style.display = 'block'; return;
    }
    if (pt === 'box_piece' && (body.price_box === '' || body.price_piece === '')) {
      errEl.textContent = 'Please enter both Box price and Piece price.'; errEl.style.display = 'block'; return;
    }
    if (pt === 'carton_box_piece' && (body.price_carton === '' || body.price_box === '' || body.price_piece === '')) {
      errEl.textContent = 'Please enter Carton, Box, and Piece prices.'; errEl.style.display = 'block'; return;
    }
    try {
      if (id) await api(`/api/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(body) });
      else await api('/api/admin/products', { method: 'POST', body: JSON.stringify(body) });
      $('productOverlay').style.display = 'none';
      loadProducts();
    } catch (e) {
      errEl.textContent = e.message;
      errEl.style.display = 'block';
    }
  });

  $('deleteProductBtn').addEventListener('click', async () => {
    const id = $('p_id').value;
    if (!id || !confirm('Delete this product?')) return;
    try {
      await api(`/api/admin/products/${id}`, { method: 'DELETE' });
      $('productOverlay').style.display = 'none';
      loadProducts();
    } catch (e) { alert(e.message); }
  });

  // ---- Orders ----
  async function loadOrders() {
    try {
      const data = await api('/api/admin/orders');
      renderOrders(data.orders || []);
      updateOrdersTabBadge((data.orders || []).length);
    } catch (e) { console.error(e); }
  }

  function updateOrdersTabBadge(count) {
    const badge = $('ordersTabBadge');
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.style.display = count > 0 ? 'flex' : 'none';
  }

  // ---- Shared order layout: customer details + items table (quantity shown separately) ----
  function custBlock(o) {
    const shop = (o.shop_name || '').trim();
    const f = (label, val) => (val ? `<div class="cf"><span>${label}</span><b>${escapeHtml(val)}</b></div>` : '');
    const same = o.phone && o.whatsapp && o.phone === o.whatsapp;
    return `<div class="cust-grid">
      ${shop ? f('Shop', shop) + f('Owner', o.customer_name) : f('Name', o.customer_name)}
      ${same ? f('Mobile / WhatsApp', o.phone) : f('Mobile', o.phone) + f('WhatsApp', o.whatsapp)}
      ${f('Address', o.address)}
    </div>`;
  }
  function itemsTbl(items, qtyHtml, showTotal) {
    const rows = (items || []).map((it) => `<tr><td class="pn">${escapeHtml(it.product_name)}</td><td><span class="qty-badge">${qtyHtml(it)}</span></td><td>${escapeHtml(it.unit || '')}</td><td>${money(it.price)}</td></tr>`).join('');
    return `<table class="items-tbl"><thead><tr><th>Product</th><th>Qty</th><th>Unit</th><th>Price</th></tr></thead><tbody>${rows}</tbody>${showTotal != null ? `<tfoot><tr><td colspan="3">Total</td><td>${money(showTotal)}</td></tr></tfoot>` : ''}</table>`;
  }

  function renderOrders(orders) {
    const box = $('ordersList');
    box.innerHTML = '';
    if (orders.length === 0) {
      box.innerHTML = '<div class="empty-note">No orders yet.</div>';
      return;
    }
    for (const o of orders) {
      const itemsText = (o.items || []).map((it) => `${it.product_name} x ${it.quantity}${it.unit ? ' ' + it.unit : ''}`).join(', ');
      const underReview = !!o.review_pending;
      const row = document.createElement('div');
      row.className = 'admin-row';
      row.style.alignItems = 'flex-start';

      const compareHtml = underReview ? `
        <div class="review-compare-box">
          <div class="heading">Customer ne yeh order kiya tha, humne review mein unhein yeh offer kiya hai:</div>
          ${(o.items || []).map((it) => {
            const reviewQty = it.review_quantity != null ? it.review_quantity : it.quantity;
            const changed = Number(reviewQty) !== Number(it.quantity);
            return `<div style="display:flex; justify-content:space-between; font-size:12.5px; padding:2px 0;">
              <span>${escapeHtml(it.product_name)} ${changed ? `<s style="opacity:.55;">${it.quantity}</s> &rarr; <span class="qty-badge">${reviewQty}</span>` : `<span class="qty-badge">${it.quantity}</span>`} ${escapeHtml(it.unit || '')}</span>
              <span style="color:var(--ink-soft);">${money(it.price)}</span>
            </div>`;
          }).join('')}
          <div class="total-row"><span>Offer Ki Gayi Total</span><span>${money((o.items || []).reduce((s, it) => s + (it.review_quantity != null ? it.review_quantity : it.quantity) * it.price, 0))}</span></div>
        </div>
      ` : '';

      row.innerHTML = `
        <div style="flex:1;">
          <div style="font-weight:600; font-size:13.5px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            ${escapeHtml(o.customer_name)}
            ${underReview ? '<span class="pill-review">🕒 Review Mein</span>' : ''}
            <span class="pill-status pill-new">New</span>
          </div>
          ${custBlock(o)}
          ${!underReview ? itemsTbl(o.items, (it) => escapeHtml(it.quantity), (o.items || []).reduce((s, it) => s + Number(it.quantity) * Number(it.price), 0)) : ''}
          ${o.note ? `<div style="font-size:12px; color:var(--gold); margin-top:4px;">Note: ${escapeHtml(o.note)}</div>` : ''}
          <div style="font-size:11px; color:#9aa0b4; margin-top:4px;">${(o.order_date || '').toString().replace('T', ' ').slice(0, 16)}</div>
          ${compareHtml}
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; justify-content:flex-end;">
          ${underReview ? `
            <button class="btn btn-navy confirm-reviewed-btn">Confirm (Review Wala)</button>
            <button class="btn btn-outline confirm-original-btn">Original Order Confirm</button>
            <button class="btn btn-outline review-btn">Edit Review</button>
            <button class="btn btn-red cancel-btn">Cancel</button>
          ` : `
            <button class="btn btn-navy quick-confirm-btn">Confirm</button>
            <button class="btn btn-outline review-btn">Review</button>
            <button class="btn btn-red cancel-btn">Cancel</button>
          `}
        </div>
      `;
      // Quick path: nothing needs to change, confirm exactly as ordered -
      // no need to open Review at all.
      row.querySelector('.quick-confirm-btn')?.addEventListener('click', async () => {
        if (!confirm(`Confirm this order exactly as ordered (${itemsText})?`)) return;
        try { await api(`/api/admin/orders/${o.id}/confirm`, { method: 'PUT', body: JSON.stringify({ items: [] }) }); loadOrders(); } catch (e) { alert(e.message); }
      });
      // Under review: confirm with the reviewed (offered) quantities.
      row.querySelector('.confirm-reviewed-btn')?.addEventListener('click', async () => {
        const items = (o.items || []).map((it) => ({ id: it.id, confirmed_quantity: it.review_quantity != null ? it.review_quantity : it.quantity }));
        if (!confirm('Confirm this order with the reviewed (offered) quantities?')) return;
        try { await api(`/api/admin/orders/${o.id}/confirm`, { method: 'PUT', body: JSON.stringify({ items }) }); loadOrders(); } catch (e) { alert(e.message); }
      });
      // Under review, but customer wants exactly what they originally ordered instead.
      row.querySelector('.confirm-original-btn')?.addEventListener('click', async () => {
        if (!confirm(`Confirm this order exactly as originally ordered (${itemsText})?`)) return;
        try { await api(`/api/admin/orders/${o.id}/confirm`, { method: 'PUT', body: JSON.stringify({ items: [] }) }); loadOrders(); } catch (e) { alert(e.message); }
      });
      row.querySelector('.review-btn')?.addEventListener('click', () => openOrderReview(o));
      row.querySelector('.cancel-btn')?.addEventListener('click', async () => {
        if (!confirm('Cancel this order? It will also show as cancelled in the DMS.')) return;
        try { await api(`/api/admin/orders/${o.id}/cancel`, { method: 'PUT' }); loadOrders(); } catch (e) { alert(e.message); }
      });
      box.appendChild(row);
    }
  }

  // ---- Order review editor ----
  // Used to propose (or re-propose) quantities and message the customer.
  // Sending the WhatsApp message saves the proposal as "Under Review" (here
  // and pushed to the DMS) and closes the editor - actually confirming
  // happens afterwards, from the order list buttons (either app).
  $('closeOrderReview').addEventListener('click', () => $('orderReviewOverlay').style.display = 'none');
  $('orderReviewCloseBtn').addEventListener('click', () => $('orderReviewOverlay').style.display = 'none');
  $('orderReviewOverlay').addEventListener('click', (e) => { if (e.target.id === 'orderReviewOverlay') $('orderReviewOverlay').style.display = 'none'; });

  let reviewingOrder = null;

  function openOrderReview(order) {
    reviewingOrder = order;
    $('orderReviewError').style.display = 'none';

    $('orderReviewCustomerBox').innerHTML = `
      <div style="font-weight:700; font-size:14.5px; color:var(--ink);">${escapeHtml(order.customer_name)}</div>
      ${order.shop_name ? escapeHtml(order.shop_name) + ' &middot; ' : ''}${escapeHtml(order.whatsapp || '')}
      ${order.note ? `<div style="color:var(--gold); margin-top:4px;">Note: ${escapeHtml(order.note)}</div>` : ''}
    `;

    const itemsBox = $('orderReviewItems');
    itemsBox.innerHTML = (order.items || []).map((it) => {
      const startQty = it.review_quantity != null ? it.review_quantity : it.quantity;
      return `
      <div class="review-item-row" data-item-id="${it.id}" data-price="${it.price}" data-name="${escapeHtml(it.product_name)}" data-unit="${escapeHtml(it.unit || '')}" data-ordered-qty="${it.quantity}" style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:10px 0; border-bottom:1px solid var(--line);">
        <div>
          <div style="font-weight:600; font-size:13px;">${escapeHtml(it.product_name)}</div>
          <div style="font-size:11.5px; color:var(--ink-soft);">Ordered: ${it.quantity} ${escapeHtml(it.unit || '')} &middot; ${money(it.price)} each</div>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <label style="font-size:11px; color:var(--ink-soft); margin:0;">Give qty</label>
          <input type="number" class="review-qty-input" value="${startQty}" min="0" step="any" style="width:72px; padding:6px 8px;" />
        </div>
      </div>
    `;
    }).join('');
    itemsBox.querySelectorAll('.review-qty-input').forEach((inp) => inp.addEventListener('input', () => { updateOrderReviewTotal(); updateAskMessage(); }));
    updateOrderReviewTotal();
    updateAskMessage();
    $('orderReviewAskMsg').oninput = updateAskWhatsAppLink;
    $('orderReviewOverlay').style.display = 'flex';
  }

  function updateOrderReviewTotal() {
    let total = 0;
    document.querySelectorAll('#orderReviewItems .review-item-row').forEach((row) => {
      const price = Number(row.dataset.price) || 0;
      const qty = Number(row.querySelector('.review-qty-input').value) || 0;
      total += price * qty;
    });
    $('orderReviewTotal').textContent = money(total);
  }

  // Builds the "here's what we can actually send you, is that OK?" message
  // from whatever's currently in the qty inputs - regenerated on every
  // change so it always reflects the latest numbers.
  function updateAskMessage() {
    if (!reviewingOrder) return;
    const orderedLines = [];
    const givingLines = [];
    let anyDiff = false;
    document.querySelectorAll('#orderReviewItems .review-item-row').forEach((row) => {
      const name = row.dataset.name;
      const unit = row.dataset.unit || '';
      const orderedQty = Number(row.dataset.orderedQty);
      const giveQty = Number(row.querySelector('.review-qty-input').value) || 0;
      if (giveQty !== orderedQty) anyDiff = true;
      orderedLines.push(`- ${name}: ${orderedQty} ${unit}`.trim());
      givingLines.push(`- ${name}: ${giveQty} ${unit}`.trim());
    });
    const totalText = $('orderReviewTotal').textContent;
    const custName = reviewingOrder.customer_name || '';
    const message = anyDiff
      ? `Assalam o Alaikum ${custName}!\n\nAap ne yeh order diya tha -\n${orderedLines.join('\n')}\n\nHum filhaal itna bhej sakte hain -\n${givingLines.join('\n')}\n\nNaya total: ${totalText}\n\nKya yeh aapko manzoor hai? Please tasdeeq kar dein.`
      : `Assalam o Alaikum ${custName}!\n\nAap ka order confirm kar rahe hain, poora ordered saman ke mutabiq -\n${givingLines.join('\n')}\n\nTotal: ${totalText}\n\nKya yeh confirm hai?`;
    $('orderReviewAskMsg').value = message;
    updateAskWhatsAppLink();
  }

  function updateAskWhatsAppLink() {
    if (!reviewingOrder) return;
    const link = $('orderReviewAskBtn');
    link.href = `https://wa.me/${formatWhatsAppNumber(reviewingOrder.whatsapp)}?text=${encodeURIComponent($('orderReviewAskMsg').value)}`;
  }

  // Sends the WhatsApp message AND saves the proposal as "under review" in
  // one action - the editor then closes and the order list shows the
  // "Review Mein" box from here on (even after a reload, and in the DMS
  // too) until someone confirms/cancels it.
  $('orderReviewAskBtn').addEventListener('click', async () => {
    if (!reviewingOrder) return;
    const errEl = $('orderReviewError');
    errEl.style.display = 'none';
    const items = [];
    document.querySelectorAll('#orderReviewItems .review-item-row').forEach((row) => {
      items.push({ id: Number(row.dataset.itemId), review_quantity: row.querySelector('.review-qty-input').value });
    });
    try {
      await api(`/api/admin/orders/${reviewingOrder.id}/set-review`, { method: 'PUT', body: JSON.stringify({ items }) });
      $('orderReviewOverlay').style.display = 'none';
      loadOrders();
    } catch (e) {
      errEl.textContent = e.message;
      errEl.style.display = 'block';
    }
  });

  // ---- Period filter: Today / Date / Month / Year ----
  // Shared by the Dashboard and Order History tabs, mirroring the DMS
  // app's own period picker so both feel the same to use.
  function pad2(n) { return String(n).padStart(2, '0'); }
  function todayStr() { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
  function currentMonthStr() { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`; }
  function currentYearStr() { return String(new Date().getFullYear()); }
  function lastDayOfMonth(ym) {
    const [y, m] = ym.split('-').map(Number);
    return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  }
  // Turns a period+value into an inclusive { start, end } YYYY-MM-DD range.
  function computeRange(period, value) {
    if (period === 'today') { const d = todayStr(); return { start: d, end: d, label: 'Today' }; }
    if (period === 'date') { const d = value || todayStr(); return { start: d, end: d, label: d }; }
    if (period === 'month') { const ym = value || currentMonthStr(); return { start: `${ym}-01`, end: lastDayOfMonth(ym), label: ym }; }
    if (period === 'year') { const y = value || currentYearStr(); return { start: `${y}-01-01`, end: `${y}-12-31`, label: y }; }
    const d = todayStr(); return { start: d, end: d, label: 'Today' };
  }

  // Builds the tabs + matching input into `container`, keeps its own
  // period/value state, and calls onChange(range) whenever either changes
  // (including once immediately, so the caller can do its first load).
  function createPeriodFilter(container, onChange) {
    let period = 'today';
    let dateValue = todayStr();
    let monthValue = currentMonthStr();
    let yearValue = currentYearStr();
    const currentYearNum = new Date().getFullYear();
    const yearOptions = Array.from({ length: 8 }, (_, i) => currentYearNum - 6 + i).reverse();

    function valueFor(p) { return { date: dateValue, month: monthValue, year: yearValue }[p]; }

    function render() {
      const tabs = [['today', 'Today'], ['date', 'Date'], ['month', 'Month'], ['year', 'Year']];
      container.innerHTML = `
        <div class="period-tabs">
          ${tabs.map(([k, l]) => `<button type="button" class="period-tab ${period === k ? 'active' : ''}" data-period="${k}">${l}</button>`).join('')}
        </div>
        <div class="period-input-wrap">
          ${period === 'date' ? `<input type="date" id="periodInput_${container.id}" value="${dateValue}" />` : ''}
          ${period === 'month' ? `<input type="month" id="periodInput_${container.id}" value="${monthValue}" />` : ''}
          ${period === 'year' ? `
            <select id="periodInput_${container.id}">
              ${yearOptions.map((y) => `<option value="${y}" ${String(y) === yearValue ? 'selected' : ''}>${y}</option>`).join('')}
            </select>
          ` : ''}
        </div>
        <span class="period-range-label" id="periodRangeLabel_${container.id}"></span>
      `;
      container.querySelectorAll('.period-tab').forEach((btn) => {
        btn.addEventListener('click', () => { period = btn.dataset.period; render(); fire(); });
      });
      const input = document.getElementById(`periodInput_${container.id}`);
      if (input) {
        input.addEventListener('change', () => {
          if (period === 'date') dateValue = input.value || todayStr();
          if (period === 'month') monthValue = input.value || currentMonthStr();
          if (period === 'year') yearValue = input.value || currentYearStr();
          fire();
        });
      }
      const range = computeRange(period, valueFor(period));
      const rangeLabelEl = document.getElementById(`periodRangeLabel_${container.id}`);
      if (rangeLabelEl) rangeLabelEl.textContent = range.start === range.end ? range.start : `${range.start} → ${range.end}`;
    }
    function fire() {
      const rangeLabelEl = document.getElementById(`periodRangeLabel_${container.id}`);
      const range = computeRange(period, valueFor(period));
      if (rangeLabelEl) rangeLabelEl.textContent = range.start === range.end ? range.start : `${range.start} → ${range.end}`;
      onChange(range);
    }
    render();
    return { getRange: () => computeRange(period, valueFor(period)) };
  }

  // ---- Dashboard ----
  const dashboardFilter = createPeriodFilter($('dashboardPeriodFilter'), (range) => loadDashboard(range));

  async function loadDashboard(range) {
    range = range || dashboardFilter.getRange();
    try {
      const params = new URLSearchParams({ start: range.start, end: range.end });
      const data = await api('/api/admin/dashboard?' + params.toString());
      const grid = $('dashGrid');
      grid.innerHTML = `
        <div class="dash-card"><div class="num">${data.pending_orders}</div><div class="label">Pending orders</div></div>
        <div class="dash-card"><div class="num">${data.confirmed_count}</div><div class="label">Confirmed</div></div>
        <div class="dash-card"><div class="num">${money(data.revenue)}</div><div class="label">Revenue</div></div>
        <div class="dash-card"><div class="num">${data.cancelled_count}</div><div class="label">Cancelled</div></div>
      `;
      const topBox = $('dashTopProducts');
      if (!data.top_products || data.top_products.length === 0) {
        topBox.innerHTML = '<div class="empty-note">No confirmed orders in this period.</div>';
      } else {
        topBox.innerHTML = data.top_products.map((p) => `
          <div class="admin-row"><span>${escapeHtml(p.product_name)}</span><span style="color:var(--ink-soft);">${p.total_qty} sold</span></div>
        `).join('');
      }
    } catch (e) { console.error(e); }
  }

  // ---- Order History ----
  const historyFilter = createPeriodFilter($('historyPeriodFilter'), (range) => loadHistory(range));

  async function loadHistory(range) {
    range = range || historyFilter.getRange();
    const params = new URLSearchParams({ start: range.start, end: range.end });
    try {
      const data = await api('/api/admin/orders/history?' + params.toString());
      renderHistory(data.orders || []);
    } catch (e) { console.error(e); }
  }

  function renderHistory(orders) {
    const box = $('historyList');
    box.innerHTML = '';
    if (orders.length === 0) {
      box.innerHTML = '<div class="empty-note">No orders found for this period.</div>';
      return;
    }
    for (const o of orders) {
      const itemsText = (o.items || []).map((it) => {
        const hasAdjustment = it.confirmed_quantity != null && Number(it.confirmed_quantity) !== Number(it.quantity);
        const qtyPart = hasAdjustment ? `${it.quantity} → ${it.confirmed_quantity}` : `${it.quantity}`;
        return `${it.product_name} x ${qtyPart}${it.unit ? ' ' + it.unit : ''}`;
      }).join(', ');
      const billTotal = (o.items || []).reduce((s, it) => s + (it.confirmed_quantity != null ? Number(it.confirmed_quantity) : Number(it.quantity)) * Number(it.price), 0);
      const row = document.createElement('div');
      row.className = 'admin-row';
      row.style.alignItems = 'flex-start';
      row.innerHTML = `
        <div style="flex:1;">
          <div style="font-weight:600; font-size:13.5px;">
            ${escapeHtml(o.customer_name)}
            <span class="pill-status ${o.status === 'cancelled' ? 'pill-cancelled' : 'pill-confirmed'}">${o.status === 'cancelled' ? 'Cancelled' : 'Confirmed'}</span>
            ${o.altered ? '<span class="pill-adjusted">Adjusted</span>' : ''}
            ${o.confirmed_via ? `<span style="font-size:10.5px; color:var(--ink-soft); text-transform:uppercase; letter-spacing:.02em;">via ${o.confirmed_via === 'dms' ? 'DMS' : 'Admin Portal'}</span>` : ''}
          </div>
          ${custBlock(o)}
          ${itemsTbl(o.items, (it) => (it.confirmed_quantity != null && Number(it.confirmed_quantity) !== Number(it.quantity) ? `<s style="opacity:.55;">${it.quantity}</s> &rarr; ${it.confirmed_quantity}` : escapeHtml(it.quantity)))}
          ${o.note ? `<div style="font-size:12px; color:var(--gold); margin-top:4px;">Note: ${escapeHtml(o.note)}</div>` : ''}
          ${o.status !== 'cancelled' ? `<div style="font-size:12.5px; font-weight:700; margin-top:4px;">${money(billTotal)}</div>` : ''}
          <div style="font-size:11px; color:#9aa0b4; margin-top:4px;">${(o.order_date || '').toString().replace('T', ' ').slice(0, 16)}</div>
        </div>
      `;
      box.appendChild(row);
    }
  }

  // ---- Delete Order History ----
  async function loadHistoryDeleteCount() {
    try {
      const data = await api('/api/admin/orders/history-count');
      $('deleteHistoryCountNote').textContent = data.count > 0
        ? `This will permanently delete all ${data.count} confirmed/cancelled order(s) below. Orders still waiting in the Orders tab are not touched.`
        : 'There is no confirmed/cancelled order history to delete yet.';
    } catch (e) { console.error(e); }
  }

  $('openDeleteHistoryBtn').addEventListener('click', () => {
    $('dh_password').value = '';
    $('dh_confirm').value = '';
    $('deleteHistoryError').style.display = 'none';
    loadHistoryDeleteCount();
    $('deleteHistoryOverlay').style.display = 'flex';
  });
  $('closeDeleteHistory').addEventListener('click', () => $('deleteHistoryOverlay').style.display = 'none');
  $('deleteHistoryOverlay').addEventListener('click', (e) => { if (e.target.id === 'deleteHistoryOverlay') $('deleteHistoryOverlay').style.display = 'none'; });

  $('deleteHistorySubmitBtn').addEventListener('click', async () => {
    const errEl = $('deleteHistoryError');
    errEl.style.display = 'none';
    const password = $('dh_password').value;
    const confirmText = $('dh_confirm').value;
    if (confirmText !== 'DELETE') {
      errEl.textContent = 'Type DELETE in the confirmation box.';
      errEl.style.display = 'block';
      return;
    }
    const btn = $('deleteHistorySubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Deleting...';
    try {
      await api('/api/admin/orders/delete-history', { method: 'POST', body: JSON.stringify({ password, confirm: confirmText }) });
      $('deleteHistoryOverlay').style.display = 'none';
      loadHistory();
    } catch (e) {
      errEl.textContent = e.message;
      errEl.style.display = 'block';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Yes, Delete Order History';
    }
  });

  // ---- Customers ----
  async function loadCustomers() {
    try {
      const data = await api('/api/admin/customers');
      renderCustomers(data.customers || []);
    } catch (e) { console.error(e); }
  }

  function renderCustomers(customers) {
    const box = $('customersList');
    box.innerHTML = '';
    if (customers.length === 0) {
      box.innerHTML = '<div class="empty-note">No customers yet.</div>';
      return;
    }
    for (const c of customers) {
      const row = document.createElement('div');
      row.className = 'admin-row';
      row.style.flexWrap = 'wrap';

      const readyAt = c.deletion_requested_at ? new Date(c.deletion_requested_at).getTime() + 48 * 60 * 60 * 1000 : null;
      const coolOffDone = readyAt !== null && Date.now() >= readyAt;

      let deleteControlsHtml;
      if (!c.pending_deletion) {
        deleteControlsHtml = `<button class="btn btn-red delete-btn">Delete customer</button>`;
      } else if (!coolOffDone) {
        deleteControlsHtml = `
          <div class="delete-pending-box">
            <span class="delete-pending-label">Deletion scheduled &middot; ${timeRemaining(readyAt)} left</span>
            <button class="btn btn-navy cancel-delete-btn">Cancel deletion</button>
          </div>`;
      } else {
        deleteControlsHtml = `
          <div class="delete-pending-box">
            <span class="delete-pending-label delete-ready-label">48 hours passed - delete now?</span>
            <button class="btn btn-navy cancel-delete-btn">No, keep</button>
            <button class="btn btn-red confirm-delete-btn">Yes, delete permanently</button>
          </div>`;
      }

      row.innerHTML = `
        <div style="flex:1; min-width:180px;">
          <div style="font-weight:600; font-size:13.5px;">${escapeHtml(c.name)} ${c.blocked ? '<span class="pill-status pill-cancelled">Blocked</span>' : ''}</div>
          <div style="font-size:12px; color:var(--ink-soft);">${escapeHtml(c.shop_name || '')} ${c.shop_name ? '·' : ''} ${escapeHtml(c.whatsapp || '')} &middot; ${c.order_count} orders</div>
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <button class="btn ${c.blocked ? 'btn-navy' : 'btn-red'} block-btn">${c.blocked ? 'Unblock' : 'Block'}</button>
          ${deleteControlsHtml}
        </div>
      `;
      row.querySelector('.block-btn').addEventListener('click', async () => {
        if (!c.blocked && !confirm(`Block ${c.name}? They won't be able to log in or order.`)) return;
        try { await api(`/api/admin/customers/${c.id}/block`, { method: 'PUT', body: JSON.stringify({ blocked: !c.blocked }) }); loadCustomers(); } catch (e) { alert(e.message); }
      });
      const deleteBtn = row.querySelector('.delete-btn');
      if (deleteBtn) {
        deleteBtn.addEventListener('click', async () => {
          if (!confirm(`Delete ${c.name}? Their account will be permanently removed after a mandatory 48-hour cool-off. You can cancel any time before then.`)) return;
          try { await api(`/api/admin/customers/${c.id}/schedule-delete`, { method: 'PUT' }); loadCustomers(); } catch (e) { alert(e.message); }
        });
      }
      const cancelBtn = row.querySelector('.cancel-delete-btn');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', async () => {
          try { await api(`/api/admin/customers/${c.id}/cancel-delete`, { method: 'PUT' }); loadCustomers(); } catch (e) { alert(e.message); }
        });
      }
      const confirmBtn = row.querySelector('.confirm-delete-btn');
      if (confirmBtn) {
        confirmBtn.addEventListener('click', async () => {
          if (!confirm(`Permanently delete ${c.name} and their entire order history? This cannot be undone, and removes it from the DMS app too.`)) return;
          try { await api(`/api/admin/customers/${c.id}`, { method: 'DELETE' }); loadCustomers(); } catch (e) { alert(e.message); }
        });
      }
      box.appendChild(row);
    }
  }

  // Ticks every minute so the "Xh Ym left" label on a scheduled deletion
  // stays roughly current without needing a full reload.
  function timeRemaining(readyAtMs) {
    const ms = Math.max(0, readyAtMs - Date.now());
    const totalMinutes = Math.ceil(ms / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours <= 0) return `${minutes}m`;
    return `${hours}h ${minutes}m`;
  }
  setInterval(() => { if (currentTab === 'customers') loadCustomers(); }, 60000);

  // ---- Account (admin's own password) ----
  $('saveAccountBtn').addEventListener('click', async () => {
    const errEl = $('accountError');
    const msgEl = $('accountMsg');
    errEl.style.display = 'none';
    msgEl.style.display = 'none';
    const current_password = $('a_current').value;
    const new_password = $('a_new').value;
    const confirm_password = $('a_confirm').value;
    if (!current_password) { errEl.textContent = 'Please enter your current password.'; errEl.style.display = 'block'; return; }
    if (!new_password || new_password.length < 6) { errEl.textContent = 'New password must be at least 6 characters.'; errEl.style.display = 'block'; return; }
    if (new_password !== confirm_password) { errEl.textContent = 'New passwords do not match.'; errEl.style.display = 'block'; return; }
    try {
      await api('/api/admin/password', { method: 'PUT', body: JSON.stringify({ current_password, new_password }) });
      msgEl.style.display = 'block';
      $('a_current').value = '';
      $('a_new').value = '';
      $('a_confirm').value = '';
    } catch (e) {
      errEl.textContent = e.message;
      errEl.style.display = 'block';
    }
  });

  // ---- Account: login ID (email or WhatsApp number) ----
  const acctTabBtn = document.querySelector('[data-tab="account"]');
  if (acctTabBtn) acctTabBtn.addEventListener('click', async () => {
    try { const d = await api('/api/admin/login-id'); $('a_loginId').value = d.login_id || ''; } catch {}
  });
  $('saveLoginIdBtn').addEventListener('click', async () => {
    const errEl = $('loginIdError'); const msgEl = $('loginIdMsg');
    errEl.style.display = 'none'; msgEl.style.display = 'none';
    try {
      const d = await api('/api/admin/login-id', { method: 'PUT', body: JSON.stringify({ login_id: $('a_loginId').value, current_password: $('a_loginIdPw').value }) });
      $('a_loginId').value = d.login_id; $('a_loginIdPw').value = '';
      msgEl.style.display = 'block';
    } catch (e) { errEl.textContent = e.message; errEl.style.display = 'block'; }
  });

  // ---- Stock Alerts ("notify me when back in stock") ----
  async function loadStockAlerts() {
    try {
      const data = await api('/api/admin/stock-notify-requests');
      renderStockAlerts(data.requests || []);
      const pendingCount = (data.requests || []).filter((r) => !r.notified).length;
      const badge = $('stockAlertsTabBadge');
      badge.textContent = pendingCount > 99 ? '99+' : String(pendingCount);
      badge.style.display = pendingCount > 0 ? 'flex' : 'none';
    } catch (e) { console.error(e); }
  }

  function renderStockAlerts(requests) {
    const box = $('stockAlertsList');
    box.innerHTML = '';
    if (requests.length === 0) {
      box.innerHTML = '<div class="empty-note">No stock alert requests yet.</div>';
      return;
    }
    for (const r of requests) {
      const row = document.createElement('div');
      row.className = 'admin-row';
      row.style.alignItems = 'flex-start';
      const backInStock = !!r.product_in_stock;
      const waNumber = formatWhatsAppNumber(r.whatsapp);
      const productLabel = r.product_name || 'this product';
      const waMessage = backInStock
        ? `Hi! You asked us to notify you about "${productLabel}" - it's back in stock now! You can order it again at iqbaltrader.vercel.app. Enjoy the opportunity!`
        : `Hi! Sorry for the inconvenience - "${productLabel}" is not available right now. As soon as it's back in stock, we'll message you here on WhatsApp to let you know.`;
      const waLink = `https://wa.me/${waNumber}?text=${encodeURIComponent(waMessage)}`;
      row.innerHTML = `
        <div style="flex:1; ${r.notified ? 'opacity:0.55;' : ''}">
          <div style="font-weight:600; font-size:13.5px;">
            ${escapeHtml(r.product_name || '(deleted product)')}
            ${r.notified ? '<span class="pill-status pill-new">Notified</span>' : backInStock ? '<span class="pill-status pill-confirmed">Back in stock</span>' : '<span class="pill-status pill-cancelled">Still out of stock</span>'}
          </div>
          <div style="font-size:12px; color:var(--ink-soft); margin-top:2px;">${escapeHtml(r.customer_name || 'Customer')} &middot; ${escapeHtml(r.whatsapp || '')}</div>
          <div style="font-size:11px; color:#9aa0b4; margin-top:4px;">${(r.created_at || '').toString().replace('T', ' ').slice(0, 16)}</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:6px; flex-shrink:0;">
          <a class="btn ${backInStock ? 'btn-gold' : 'btn-navy'} whatsapp-btn" href="${waLink}" target="_blank" rel="noopener">${backInStock ? 'WhatsApp: It\u2019s back!' : 'WhatsApp: Sorry, not yet'}</a>
          ${!r.notified ? '<button class="btn btn-navy mark-notified-btn">Mark as notified</button>' : '<button class="btn btn-navy unmark-notified-btn">Move back to pending</button>'}
          <button class="btn btn-red delete-alert-btn">Remove</button>
        </div>
      `;
      const markBtn = row.querySelector('.mark-notified-btn');
      if (markBtn) markBtn.addEventListener('click', async () => {
        try { await api(`/api/admin/stock-notify-requests/${r.id}/notified`, { method: 'PUT', body: JSON.stringify({ notified: true }) }); loadStockAlerts(); } catch (e) { alert(e.message); }
      });
      const unmarkBtn = row.querySelector('.unmark-notified-btn');
      if (unmarkBtn) unmarkBtn.addEventListener('click', async () => {
        try { await api(`/api/admin/stock-notify-requests/${r.id}/notified`, { method: 'PUT', body: JSON.stringify({ notified: false }) }); loadStockAlerts(); } catch (e) { alert(e.message); }
      });
      row.querySelector('.delete-alert-btn').addEventListener('click', async () => {
        if (!confirm('Remove this alert request?')) return;
        try { await api(`/api/admin/stock-notify-requests/${r.id}`, { method: 'DELETE' }); loadStockAlerts(); } catch (e) { alert(e.message); }
      });
      box.appendChild(row);
    }
  }


  // ---- Returns ----
  let retSettingsCache = { return_address: '' };
  async function loadReturnSettings() {
    try {
      const s = await api('/api/admin/return-settings');
      retSettingsCache = s;
      $('retPolicy').value = s.return_policy || ''; $('retDays').value = s.return_window_days || 7; $('retAddress').value = s.return_address || '';
    } catch (e) { console.error(e); }
  }
  $('retSaveBtn').addEventListener('click', async () => {
    try {
      await api('/api/admin/return-settings', { method: 'PUT', body: JSON.stringify({ return_policy: $('retPolicy').value, return_window_days: $('retDays').value, return_address: $('retAddress').value }) });
      retSettingsCache.return_address = $('retAddress').value;
      const m = $('retSaveMsg'); m.style.display = 'inline'; setTimeout(() => { m.style.display = 'none'; }, 2500);
    } catch (e) { alert(e.message); }
  });
  $('refreshReturnsBtn').addEventListener('click', loadReturns);

  async function loadReturns() {
    try {
      const data = await api('/api/admin/returns');
      const list = data.returns || [];
      const pending = list.filter((r) => r.status === 'pending').length;
      const badge = $('returnsTabBadge');
      badge.textContent = pending > 99 ? '99+' : String(pending);
      badge.style.display = pending > 0 ? 'flex' : 'none';
      // Don't wipe a half-typed approval form on the 20s auto-refresh.
      if (currentTab === 'returns' && !document.querySelector('#returnsList .ret-approve-panel:not([hidden])')) renderReturns(list);
    } catch (e) { console.error(e); }
  }

  function renderReturns(list) {
    const box = $('returnsList');
    box.innerHTML = '';
    if (!list.length) { box.innerHTML = '<div class="empty-note">No return requests yet.</div>'; return; }
    const label = { pending: ['pill-new', 'Pending'], approved: ['pill-confirmed', 'Approved'], rejected: ['pill-cancelled', 'Rejected'], completed: ['pill-confirmed', 'Completed'] };
    for (const r of list) {
      const row = document.createElement('div');
      row.className = 'admin-row';
      row.style.cssText = 'display:block; padding:14px 6px;';
      const [cls, txt] = label[r.status] || label.pending;
      const items = (r.items || []).map((it) => `${escapeHtml(it.product_name)} &mdash; ${it.quantity} ${escapeHtml(it.unit || '')}`).join('<br>');
      const imgs = [r.bill_image, ...(r.photos || [])].filter(Boolean).map((u, i) => `<a href="${escapeHtml(u)}" target="_blank" rel="noopener" title="${i ? 'Item photo' : 'Bill'}"><img src="${escapeHtml(u)}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:8px;border:1px solid var(--line);" /></a>`).join('');
      const wa = formatWhatsAppNumber(r.whatsapp);
      let msg;
      if (r.status === 'approved') {
        msg = `Hello ${r.customer_name || ''}, your return request #${r.id} is APPROVED.\n` + (r.return_method === 'tcs' ? `Please send the items by ${r.courier || 'TCS'} to:\n` : 'Please bring the items to:\n') + `${r.return_address}\n${r.return_phone ? 'Phone: ' + r.return_phone + '\n' : ''}` + (r.return_method === 'tcs' ? `Write "Return #${r.id}" and your name on the parcel and send us the tracking number.` : `Show "Return #${r.id}" and your bill.`) + (r.admin_note ? `\nNote: ${r.admin_note}` : '');
      } else if (r.status === 'rejected') msg = `Hello ${r.customer_name || ''}, we could not approve your return request #${r.id}. ${r.admin_note || ''}`;
      else msg = `Hello ${r.customer_name || ''}, regarding your return request #${r.id}${r.order_id ? ' (order #' + r.order_id + ')' : ''}:`;
      row.innerHTML = `
        <div style="display:flex; gap:12px; justify-content:space-between; flex-wrap:wrap;">
          <div style="flex:1; min-width:240px;">
            <div style="font-weight:700; font-size:14px;">Return #${r.id}${r.order_id ? ' &middot; Order #' + r.order_id : ''} <span class="pill-status ${cls}">${txt}</span></div>
            <div style="font-size:12.5px; color:var(--ink-soft); margin-top:2px;">${escapeHtml(r.customer_name || 'Customer')} &middot; ${escapeHtml(r.whatsapp || '')}${r.phone && r.phone !== r.whatsapp ? ' &middot; ' + escapeHtml(r.phone) : ''}</div>
            <div style="font-size:13px; margin-top:8px; line-height:1.6;">${items}</div>
            <div style="font-size:13px; margin-top:8px;"><b>Reason:</b> ${escapeHtml(r.reason || '')}${r.details ? ' &mdash; ' + escapeHtml(r.details) : ''}</div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">${imgs}</div>
            ${r.status === 'approved' ? `<div style="font-size:12.5px; margin-top:10px; padding:10px; border-radius:10px; background:rgba(34,197,94,.1);"><b>${r.return_method === 'tcs' ? 'Send by ' + escapeHtml(r.courier || 'TCS') : 'Bring in person'}</b> &rarr; ${escapeHtml(r.return_address || '')}${r.admin_note ? '<br>Note: ' + escapeHtml(r.admin_note) : ''}</div>` : ''}
            ${r.status === 'rejected' && r.admin_note ? `<div style="font-size:12.5px; margin-top:10px; color:var(--bad,#dc2626);">Reason given: ${escapeHtml(r.admin_note)}</div>` : ''}
            ${r.status === 'completed' && r.tracking_no ? `<div style="font-size:12.5px; margin-top:10px;">Tracking: ${escapeHtml(r.tracking_no)}</div>` : ''}
            <div style="font-size:11px; color:#9aa0b4; margin-top:8px;">${(r.created_at || '').toString().replace('T', ' ').slice(0, 16)}</div>
          </div>
          <div style="display:flex; flex-direction:column; gap:6px; flex-shrink:0; min-width:170px;">
            <a class="btn btn-gold whatsapp-btn" href="https://wa.me/${wa}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp customer</a>
            ${r.status === 'pending' ? '<button class="btn btn-navy ret-open-approve" type="button">Approve&hellip;</button><button class="btn btn-red ret-open-reject" type="button">Reject&hellip;</button>' : ''}
            ${r.status === 'approved' ? '<button class="btn btn-navy ret-complete" type="button">Mark completed</button>' : ''}
            ${r.status !== 'pending' ? '<button class="btn btn-outline ret-reopen" type="button">Move back to pending</button>' : ''}
            <button class="btn btn-red ret-delete" type="button">Remove</button>
          </div>
        </div>
        <div class="ret-approve-panel" hidden style="margin-top:12px; padding:12px; border:1px solid var(--line); border-radius:12px;">
          <div style="display:flex; gap:16px; flex-wrap:wrap; margin-bottom:10px; font-size:13px;">
            <label><input type="radio" name="rm${r.id}" value="self" checked> Customer brings goods in person</label>
            <label><input type="radio" name="rm${r.id}" value="tcs"> Customer sends by TCS</label>
          </div>
          <label style="font-size:12px;">Address to bring / send to</label>
          <textarea class="ret-a-addr" rows="2" style="width:100%;">${escapeHtml(retSettingsCache.return_address || '')}</textarea>
          <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:8px;">
            <div style="flex:1; min-width:150px;"><label style="font-size:12px;">Contact phone (optional)</label><input class="ret-a-phone" type="text" style="width:100%;"></div>
            <div style="flex:2; min-width:200px;"><label style="font-size:12px;">Note for customer (optional)</label><input class="ret-a-note" type="text" style="width:100%;" placeholder="e.g. Pack the items safely"></div>
          </div>
          <div style="display:flex; gap:8px; margin-top:10px;"><button class="btn btn-navy ret-do-approve" type="button">Approve request</button><button class="btn btn-outline ret-cancel-panel" type="button">Cancel</button></div>
        </div>
        <div class="ret-reject-panel" hidden style="margin-top:12px; padding:12px; border:1px solid var(--line); border-radius:12px;">
          <label style="font-size:12px;">Reason for rejecting (the customer will see this)</label>
          <input class="ret-r-note" type="text" style="width:100%;" placeholder="e.g. Return window has passed">
          <div style="display:flex; gap:8px; margin-top:10px;"><button class="btn btn-red ret-do-reject" type="button">Reject request</button><button class="btn btn-outline ret-cancel-panel" type="button">Cancel</button></div>
        </div>`;
      const act = async (body) => { try { await api(`/api/admin/returns/${r.id}`, { method: 'PUT', body: JSON.stringify(body) }); await loadReturns(); renderReturns((await api('/api/admin/returns')).returns || []); } catch (e) { alert(e.message); } };
      const ap = row.querySelector('.ret-approve-panel'), rp = row.querySelector('.ret-reject-panel');
      const q = (s) => row.querySelector(s);
      if (q('.ret-open-approve')) q('.ret-open-approve').addEventListener('click', () => { rp.hidden = true; ap.hidden = false; });
      if (q('.ret-open-reject')) q('.ret-open-reject').addEventListener('click', () => { ap.hidden = true; rp.hidden = false; });
      row.querySelectorAll('.ret-cancel-panel').forEach((b) => b.addEventListener('click', () => { ap.hidden = true; rp.hidden = true; }));
      q('.ret-do-approve').addEventListener('click', () => act({ action: 'approve', return_method: row.querySelector(`input[name="rm${r.id}"]:checked`).value, return_address: q('.ret-a-addr').value, return_phone: q('.ret-a-phone').value, admin_note: q('.ret-a-note').value }));
      q('.ret-do-reject').addEventListener('click', () => act({ action: 'reject', admin_note: q('.ret-r-note').value }));
      if (q('.ret-complete')) q('.ret-complete').addEventListener('click', () => { const t = prompt('TCS tracking number (optional):', r.tracking_no || ''); if (t === null) return; act({ action: 'complete', tracking_no: t }); });
      if (q('.ret-reopen')) q('.ret-reopen').addEventListener('click', () => act({ action: 'reopen' }));
      q('.ret-delete').addEventListener('click', async () => { if (!confirm('Remove this return request?')) return; try { await api(`/api/admin/returns/${r.id}`, { method: 'DELETE' }); loadReturns(); renderReturns((await api('/api/admin/returns')).returns || []); } catch (e) { alert(e.message); } });
      box.appendChild(row);
    }
  }

  // ---- Phone Verifications ----
  // Customers who signed up and haven't entered their 6-digit code yet (see
  // routes/customers.js). The admin WhatsApps each one their code by hand -
  // the WhatsApp button pre-fills the message, so it's one tap per customer.
  function setVerifBadge(count) {
    const badge = $('verifTabBadge');
    if (!badge) return;
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.style.display = count > 0 ? 'flex' : 'none';
  }
  function refreshVerifBadge() {
    api('/api/admin/pending-verifications').then((d) => setVerifBadge((d.customers || []).length)).catch(() => {});
  }
  function formatTimeLeft(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60);
    return `${h}h ${String(m).padStart(2, '0')}m left`;
  }
  async function loadVerifications() {
    try {
      const data = await api('/api/admin/pending-verifications');
      renderVerifications(data.customers || []);
    } catch (e) { console.error(e); }
  }
  function renderVerifications(customers) {
    const box = $('verificationsList');
    box.innerHTML = '';
    setVerifBadge(customers.length);
    if (customers.length === 0) {
      box.innerHTML = '<div class="empty-note">No one is waiting for a code right now.</div>';
      return;
    }
    for (const c of customers) {
      const row = document.createElement('div');
      row.className = 'admin-row';
      row.style.alignItems = 'flex-start';
      const waLink = `https://wa.me/${formatWhatsAppNumber(c.whatsapp)}?text=${encodeURIComponent(
        `${storeName}: Your verification code is ${c.verification_code}. Please enter it on our website to verify your account.`)}`;
      const msLeft = new Date(c.verification_expires_at).getTime() - Date.now();
      const status = c.expired
        ? '<span class="pill-status pill-cancelled">Locked out</span>'
        : `<span class="pill-status pill-new">${formatTimeLeft(msLeft)}</span>`;
      row.innerHTML = `
        <div style="flex:1;">
          <div style="font-weight:600; font-size:13.5px;">${escapeHtml(c.name || '')}${c.shop_name ? ' <span style="color:var(--ink-soft); font-weight:400;">(' + escapeHtml(c.shop_name) + ')</span>' : ''} ${status}</div>
          <div style="font-size:12px; color:var(--ink-soft); margin-top:2px;">WhatsApp: ${escapeHtml(c.whatsapp || '')}</div>
          <div class="key-box" style="margin-top:6px; display:inline-block; padding:6px 12px; letter-spacing:4px; font-weight:700;">${escapeHtml(c.verification_code)}</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:6px;">
          <a class="btn btn-gold whatsapp-btn" href="${waLink}" target="_blank" rel="noopener">WhatsApp</a>
          <button class="btn btn-navy regen-btn">New code</button>
          <button class="btn btn-red delete-ver-btn">Delete</button>
        </div>
      `;
      row.querySelector('.delete-ver-btn').addEventListener('click', async () => {
        if (!confirm(`Delete ${c.name || 'this customer'}? Deletion starts a mandatory 48-hour cool-off. After 48 hours, confirm the final delete from the Customers tab (you can cancel there any time).`)) return;
        try {
          await api(`/api/admin/customers/${c.id}/schedule-delete`, { method: 'PUT' });
          alert('Deletion scheduled. Confirm the final delete from the Customers tab after 48 hours.');
        } catch (e) { alert(e.message); }
      });
      row.querySelector('.regen-btn').addEventListener('click', async () => {
        if (!confirm(`Generate a new code for ${c.name || 'this customer'}? The old code stops working and they get a fresh 30 hours.`)) return;
        try { await api(`/api/admin/customers/${c.id}/regenerate-code`, { method: 'POST' }); loadVerifications(); } catch (e) { alert(e.message); }
      });
      box.appendChild(row);
    }
  }

  // ---- Password Resets ----
  async function loadPasswordResets() {
    try {
      const data = await api('/api/admin/password-resets');
      renderPasswordResets(data.resets || []);
    } catch (e) { console.error(e); }
  }

  function renderPasswordResets(resets) {
    const box = $('resetsList');
    box.innerHTML = '';
    if (resets.length === 0) {
      box.innerHTML = '<div class="empty-note">No password reset requests yet.</div>';
      return;
    }
    for (const r of resets) {
      const row = document.createElement('div');
      row.className = 'admin-row';
      row.style.alignItems = 'flex-start';
      const waNumber = formatWhatsAppNumber(r.whatsapp);
      const waMessage = `${storeName}: Your new password is: ${r.temp_password}\nPlease log in and change it from Settings.`;
      const waLink = `https://wa.me/${waNumber}?text=${encodeURIComponent(waMessage)}`;
      row.innerHTML = `
        <div style="flex:1;">
          <div style="font-weight:600; font-size:13.5px;">${escapeHtml(r.customer_name || '')} <span class="pill-status ${r.sent ? 'pill-new' : 'pill-cancelled'}">${r.sent ? 'Sent' : 'Not sent yet'}</span></div>
          <div style="font-size:12px; color:var(--ink-soft); margin-top:2px;">WhatsApp: ${escapeHtml(r.whatsapp || '')}</div>
          <div class="key-box" style="margin-top:6px; display:inline-block; padding:6px 12px;">${escapeHtml(r.temp_password)}</div>
          <div style="font-size:11px; color:#9aa0b4; margin-top:4px;">${(r.created_at || '').toString().replace('T', ' ').slice(0, 16)}</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:6px;">
          <a class="btn btn-gold whatsapp-btn" href="${waLink}" target="_blank" rel="noopener">WhatsApp</a>
          ${!r.sent ? '<button class="btn btn-navy mark-sent-btn">Mark as sent</button>' : ''}
          <button class="btn btn-red delete-reset-btn">Delete</button>
        </div>
      `;
      row.querySelector('.delete-reset-btn').addEventListener('click', async () => {
        if (!confirm(`Delete this password reset request for ${r.customer_name || 'this customer'}? It is removed at once and cannot be brought back.`)) return;
        try { await api(`/api/admin/password-resets/${r.id}`, { method: 'DELETE' }); loadPasswordResets(); } catch (e) { alert(e.message); }
      });
      const markBtn = row.querySelector('.mark-sent-btn');
      if (markBtn) markBtn.addEventListener('click', async () => {
        try { await api(`/api/admin/password-resets/${r.id}/sent`, { method: 'PUT' }); loadPasswordResets(); } catch (e) { alert(e.message); }
      });
      box.appendChild(row);
    }
  }

  // Formats a stored WhatsApp number into the digits-only, country-code-first
  // shape wa.me expects (e.g. "03001234567" -> "923001234567"). Assumes
  // Pakistan when the number starts with a leading 0 - adjust here if your
  // customers are elsewhere.
  function formatWhatsAppNumber(raw) {
    let digits = String(raw || '').replace(/[^0-9]/g, '');
    if (digits.startsWith('0')) digits = '92' + digits.slice(1);
    return digits;
  }

  // ---- Broadcast (send one WhatsApp message to every customer) ----
  $('sendBroadcastBtn').addEventListener('click', async () => {
    const errEl = $('broadcastError');
    const msgEl = $('broadcastMsg');
    errEl.style.display = 'none';
    msgEl.style.display = 'none';
    const message = $('b_message').value.trim();
    if (!message) { errEl.textContent = 'Please write a message first.'; errEl.style.display = 'block'; return; }
    const btn = $('sendBroadcastBtn');
    btn.disabled = true;
    btn.textContent = 'Sending...';
    try {
      const data = await api('/api/admin/broadcast', { method: 'POST', body: JSON.stringify({ message }) });
      renderBroadcastResults(data, message);
      msgEl.textContent = data.configured
        ? `Sent automatically to ${data.sent_count} of ${data.total} customers. Use the WhatsApp buttons below for anyone missed.`
        : `WhatsApp isn't auto-configured on this server yet, so nothing was sent automatically - tap the WhatsApp button next to each customer below to send it yourself.`;
      msgEl.style.display = 'block';
    } catch (e) {
      errEl.textContent = e.message;
      errEl.style.display = 'block';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send to All Customers';
    }
  });

  function renderBroadcastResults(data, message) {
    const box = $('broadcastResults');
    box.innerHTML = '';
    if (!data.results || data.results.length === 0) {
      box.innerHTML = '<div class="empty-note">No customers to send to yet.</div>';
      return;
    }
    for (const r of data.results) {
      const waNumber = formatWhatsAppNumber(r.whatsapp);
      const waLink = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
      const row = document.createElement('div');
      row.className = 'broadcast-result-row';
      row.innerHTML = `
        <div>
          <div style="font-weight:600; font-size:13.5px;">${escapeHtml(r.name)}</div>
          <div style="font-size:12px; color:var(--ink-soft);">${escapeHtml(r.whatsapp || '')}</div>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="${r.sent ? 'pill-sent' : 'pill-not-sent'}">${r.sent ? 'Sent' : 'Not sent'}</span>
          ${!r.sent ? `<a class="btn btn-gold whatsapp-btn" href="${waLink}" target="_blank" rel="noopener" style="padding:8px 14px; font-size:12px;">WhatsApp</a>` : ''}
        </div>
      `;
      box.appendChild(row);
    }
  }

  // ---- Reviews (moderation) ----
  async function loadReviews() {
    try {
      const data = await api('/api/admin/reviews');
      renderReviewsAdmin(data.reviews || []);
    } catch (e) { console.error(e); }
  }

  function renderReviewsAdmin(reviews) {
    const box = $('reviewsAdminList');
    box.innerHTML = '';
    if (reviews.length === 0) {
      box.innerHTML = '<div class="empty-note">No reviews yet.</div>';
      return;
    }
    for (const r of reviews) {
      const row = document.createElement('div');
      row.className = 'admin-row';
      row.style.alignItems = 'flex-start';
      const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
      row.innerHTML = `
        <div style="flex:1; ${r.hidden ? 'opacity:0.55;' : ''}">
          <div style="font-weight:600; font-size:13.5px;">${escapeHtml(r.customer_name || 'Customer')} <span style="color:#ffd45e;">${stars}</span> ${r.hidden ? '<span class="pill-status pill-cancelled">Hidden</span>' : ''}</div>
          <div style="font-size:12px; color:var(--ink-soft); margin-top:2px;">${r.target_type === 'general' ? 'General feedback (service/website)' : 'Product: ' + escapeHtml(r.product_name || '(deleted product)')}</div>
          ${r.comment ? `<div style="font-size:12.5px; margin-top:6px;">${escapeHtml(r.comment)}</div>` : ''}
          <div style="font-size:11px; color:#9aa0b4; margin-top:4px;">${(r.created_at || '').toString().replace('T', ' ').slice(0, 16)}</div>
        </div>
        <div style="display:flex; gap:8px; flex-shrink:0;">
          <button class="btn btn-navy hide-review-btn">${r.hidden ? 'Unhide' : 'Hide'}</button>
          <button class="btn btn-red delete-review-btn">Delete</button>
        </div>
      `;
      row.querySelector('.hide-review-btn').addEventListener('click', async () => {
        try { await api(`/api/admin/reviews/${r.id}/hide`, { method: 'PUT', body: JSON.stringify({ hidden: !r.hidden }) }); loadReviews(); } catch (e) { alert(e.message); }
      });
      row.querySelector('.delete-review-btn').addEventListener('click', async () => {
        if (!confirm('Delete this review? This cannot be undone.')) return;
        try { await api(`/api/admin/reviews/${r.id}`, { method: 'DELETE' }); loadReviews(); } catch (e) { alert(e.message); }
      });
      box.appendChild(row);
    }
  }

  // ---- Store (name, tagline, logo) ----
  let currentLogoData = null;
  let currentBannerImages = [];
  const MAX_BANNER_IMAGES = 10;
  let currentWhatsapp = [];
  let currentPhone = [];
  let currentEmail = [];
  let storeName = 'Our Store';

  function renderBannerPreviews() {
    const box = $('s_banner_previews');
    box.innerHTML = '';
    currentBannerImages.forEach((url, i) => {
      const thumb = document.createElement('div');
      thumb.style.cssText = 'position:relative; width:96px; height:64px;';
      thumb.innerHTML = `
        <img src="${url}" style="width:100%; height:100%; object-fit:cover; border-radius:8px; border:1px solid var(--line);" />
        <button type="button" data-remove-banner="${i}" style="position:absolute; top:-6px; right:-6px; width:20px; height:20px; border-radius:50%; background:#e4483f; color:#fff; border:none; cursor:pointer; font-size:12px; line-height:1;">✕</button>
      `;
      thumb.querySelector('[data-remove-banner]').addEventListener('click', () => {
        currentBannerImages.splice(i, 1);
        renderBannerPreviews();
      });
      box.appendChild(thumb);
    });
    $('s_banner_file').disabled = currentBannerImages.length >= MAX_BANNER_IMAGES;
  }

  function renderPillList(containerId, arr, onRemove) {
    const box = $(containerId);
    box.innerHTML = arr.map((val, i) => `
      <div style="display:inline-flex; align-items:center; gap:8px; background:rgba(255,255,255,0.06); border:1px solid var(--line); border-radius:999px; padding:6px 8px 6px 14px; margin:0 6px 6px 0; font-size:13px;">
        <span>${escapeHtml(val)}</span>
        <button type="button" data-i="${i}" style="width:18px; height:18px; border-radius:50%; background:#e4483f; color:#fff; border:none; cursor:pointer; font-size:11px; line-height:1;">✕</button>
      </div>
    `).join('') || `<div style="color:var(--ink-soft); font-size:12.5px;">None added yet.</div>`;
    Array.from(box.querySelectorAll('button[data-i]')).forEach((btn) => {
      btn.addEventListener('click', () => onRemove(Number(btn.dataset.i)));
    });
  }

  function renderContactLists() {
    renderPillList('s_whatsapp_list', currentWhatsapp, (i) => { currentWhatsapp.splice(i, 1); renderContactLists(); });
    renderPillList('s_phone_list', currentPhone, (i) => { currentPhone.splice(i, 1); renderContactLists(); });
    renderPillList('s_email_list', currentEmail, (i) => { currentEmail.splice(i, 1); renderContactLists(); });
  }

  function wireAddButton(inputId, addBtnId, arrGetter, max, label) {
    const commit = () => {
      const input = $(inputId);
      const val = input.value.trim();
      if (!val) return;
      const arr = arrGetter();
      if (arr.length >= max) { alert(`You can add up to ${max} ${label}.`); return; }
      arr.push(val);
      input.value = '';
      renderContactLists();
    };
    $(addBtnId).addEventListener('click', commit);
    $(inputId).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
  }
  wireAddButton('s_whatsapp_input', 's_whatsapp_add', () => currentWhatsapp, 3, 'WhatsApp numbers');
  wireAddButton('s_phone_input', 's_phone_add', () => currentPhone, 3, 'phone numbers');
  wireAddButton('s_email_input', 's_email_add', () => currentEmail, 2, 'emails');

  async function loadStoreSettings() {
    try {
      const data = await fetch('/api/store-info').then((r) => r.json());
      const store = data.store || {};
      storeName = store.store_name || 'Our Store';
      $('s_name').value = store.store_name || '';
      $('s_tagline').value = store.tagline || '';
      currentLogoData = store.logo_image || null;
      if (currentLogoData) { $('s_logo_preview').src = currentLogoData; $('s_logo_preview').style.display = 'block'; }
      currentBannerImages = Array.isArray(store.banner_images) ? [...store.banner_images] : [];
      renderBannerPreviews();
      currentWhatsapp = Array.isArray(store.contact_whatsapp) ? [...store.contact_whatsapp] : [];
      currentPhone = Array.isArray(store.contact_phone) ? [...store.contact_phone] : [];
      currentEmail = Array.isArray(store.contact_email) ? [...store.contact_email] : [];
      $('s_floating_whatsapp').value = store.floating_whatsapp || '';
      renderContactLists();
    } catch (e) { console.error(e); }
  }

  $('s_logo_file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const { url } = await api('/api/admin/upload-image', {
        method: 'POST',
        body: JSON.stringify({ data: dataUrl, filename: 'store-logo' }),
      });
      currentLogoData = url;
      $('s_logo_preview').src = currentLogoData;
      $('s_logo_preview').style.display = 'block';
    } catch (err) {
      alert(`Logo upload failed: ${err.message}`);
    }
  });

  $('s_banner_file').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const room = MAX_BANNER_IMAGES - currentBannerImages.length;
    if (room <= 0) { alert(`You can add up to ${MAX_BANNER_IMAGES} banner photos.`); return; }
    const toUpload = files.slice(0, room);
    const statusEl = $('s_banner_status');
    statusEl.style.display = 'block';
    for (let i = 0; i < toUpload.length; i++) {
      statusEl.textContent = `Uploading photo ${i + 1} of ${toUpload.length}...`;
      try {
        const dataUrl = await readFileAsDataUrl(toUpload[i]);
        const { url } = await api('/api/admin/upload-image', {
          method: 'POST',
          body: JSON.stringify({ data: dataUrl, filename: 'store-banner' }),
        });
        currentBannerImages.push(url);
        renderBannerPreviews();
      } catch (err) {
        alert(`Banner photo upload failed: ${err.message}`);
        break;
      }
    }
    statusEl.style.display = 'none';
  });

  $('migrateImagesBtn').addEventListener('click', async () => {
    const msgEl = $('migrateMsg');
    msgEl.style.display = 'block';
    msgEl.style.color = 'var(--ink-soft)';
    msgEl.textContent = 'Working... this can take a little while if there are many photos.';
    $('migrateImagesBtn').disabled = true;
    try {
      const result = await api('/api/admin/migrate-images', { method: 'POST' });
      msgEl.style.color = result.errors.length ? '#e4483f' : 'var(--green)';
      msgEl.textContent = `Done. Moved ${result.products_migrated} product photo(s)${result.logo_migrated ? ' and the store logo' : ''}.`
        + (result.errors.length ? ` Some failed: ${result.errors.join(' | ')}` : '');
      if (result.products_migrated > 0) loadProducts();
    } catch (e) {
      msgEl.style.color = '#e4483f';
      msgEl.textContent = e.message;
    } finally {
      $('migrateImagesBtn').disabled = false;
    }
  });

  $('saveStoreBtn').addEventListener('click', async () => {
    const errEl = $('storeError');
    const msgEl = $('storeMsg');
    errEl.style.display = 'none';
    msgEl.style.display = 'none';
    const store_name = $('s_name').value.trim();
    if (!store_name) { errEl.textContent = 'Please enter a store name.'; errEl.style.display = 'block'; return; }
    try {
      await api('/api/admin/store-info', {
        method: 'PUT',
        body: JSON.stringify({
          store_name, tagline: $('s_tagline').value.trim(), logo_image: currentLogoData,
          banner_images: currentBannerImages,
          contact_whatsapp: currentWhatsapp,
          contact_phone: currentPhone,
          contact_email: currentEmail,
          floating_whatsapp: $('s_floating_whatsapp').value.trim(),
        }),
      });
      msgEl.style.display = 'block';
    } catch (e) {
      errEl.textContent = e.message;
      errEl.style.display = 'block';
    }
  });

  // ---- Settings / API key ----
  async function loadApiKey() {
    try {
      $('siteUrlBox').textContent = location.origin;
      const data = await api('/api/admin/api-key');
      $('apiKeyBox').textContent = data.api_key;
    } catch (e) { console.error(e); }
  }

  $('regenKeyBtn').addEventListener('click', async () => {
    if (!confirm('Generating a new key will stop the old one from working - you will need to update it in the DMS too. Continue?')) return;
    try {
      const data = await api('/api/admin/api-key/regenerate', { method: 'POST' });
      $('apiKeyBox').textContent = data.api_key;
    } catch (e) { alert(e.message); }
  });

  // ---- Boot ----
  (async () => {
    await checkSetup();
    if (token) {
      try { await api('/api/admin/products'); showAdmin(); }
      catch { token = ''; sessionStorage.removeItem('admin_token'); }
    }
  })();
})();
