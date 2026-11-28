// public/js/admin.js — admin console: catalogue, stock, orders, people, settings
import {
  money, num, pct, api, auth, toast, fmtDate, fmtDateTime, timeAgo, labelize, statusPill, initials, esc, h, $, $$,
} from './dash-shell.js';
import {
  dashShell, kpiCard, lineChart, barList, dataTable, modal, confirmDialog, icon, hl, qstr, tabs,
} from './dash-shell.js';

const STOCK_REASONS = ['restock', 'adjustment', 'damage', 'return', 'correction'];
const CHANNELS = ['web', 'phone', 'whatsapp', 'walk-in'];
const CATEGORY_KINDS = ['group', 'type'];

const go = (path) => { window.history.pushState({}, '', path); window.__router?.resolve(); };
const refresh = () => window.__router?.resolve();

/* ==================================================================== overview */
export async function AdminDashboard() {
  const ui = dashShell({ area: 'admin', active: '/admin' });
  ui.setTitle('Admin dashboard', 'Store health at a glance');
  ui.actions.innerHTML = `
    <a class="dbtn ghost" href="/admin/products/new" data-link>${icon('plus', 14)} Product</a>
    <a class="dbtn" href="/admin/orders" data-link>${icon('box', 14)} Orders</a>`;

  const [data, sales] = await Promise.all([api.get('/admin/overview'), api.get('/sales/dashboard')]);
  const { counts, revenue, inventoryValue, lowStock, recentActivity } = data;
  const { kpis, pipelineByStatus, trend } = sales;

  ui.body.innerHTML = `
    <div class="kpi-grid">
      ${kpiCard({ label: 'Gross revenue', value: money(revenue.gross), tone: 'green', iconName: 'wallet',
        foot: `${money(revenue.collected)} collected · ${money(revenue.gross - revenue.collected)} outstanding` })}
      ${kpiCard({ label: 'Orders', value: num(counts.orders), iconName: 'box',
        foot: `<b>${counts.pendingOrders}</b> waiting to be confirmed` })}
      ${kpiCard({ label: 'Average order', value: money(revenue.gross / Math.max(1, counts.orders)), iconName: 'chart' })}
      ${kpiCard({ label: 'Inventory value', value: money(inventoryValue), iconName: 'layers',
        foot: `${num(counts.variants)} active SKUs` })}
      ${kpiCard({ label: 'Low stock alerts', value: num(lowStock.length), tone: lowStock.length ? 'red' : 'green', iconName: 'alert',
        foot: lowStock.length ? 'Reorder soon' : 'Everything healthy' })}
    </div>

    <div class="dash-grid two">
      <div class="card">
        <div class="card-head"><div><h3>Revenue — last 14 days</h3><div class="sub">All channels</div></div>
          <div class="spacer"></div>
          <a class="dbtn ghost sm" href="/api/admin/export/orders.csv" target="_blank">${icon('download', 12)} CSV</a></div>
        <div class="card-body">${lineChart(trend)}</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Quick actions</h3></div>
        <div class="card-body" style="display:grid;gap:8px">
          ${[
            ['/admin/products/new', 'Add a new product', 'tag'],
            ['/admin/stock', 'Adjust stock levels', 'layers'],
            ['/admin/coupons', 'Create a coupon', 'percent'],
            ['/admin/users', 'Invite a sales agent', 'users'],
            ['/admin/settings', 'Store settings', 'settings'],
            ['/admin/reviews', 'Moderate reviews', 'star'],
          ].map(([href, label, ic]) => `<a class="dbtn ghost" href="${href}" data-link style="justify-content:flex-start">${icon(ic, 14)} ${label}</a>`).join('')}
        </div>
        <div class="card-body" style="border-top:1px solid #e8eaf1;display:grid;grid-template-columns:1fr 1fr;gap:10px">
          ${[
            ['Active products', num(counts.activeProducts), `/admin/products`],
            ['Customers', num(counts.customers), '/admin/customers'],
            ['Staff accounts', num(counts.staff), '/admin/users'],
            ['Out of stock', num(counts.outOfStock), '/admin/stock?low=1'],
            ['Unread messages', num(counts.unreadMessages), '/admin/messages'],
            ['Pending reviews', num(counts.pendingReviews), '/admin/reviews'],
          ].map(([label, value, href]) => `
            <a href="${href}" data-link style="text-decoration:none;color:inherit;padding:8px;border-radius:9px" class="quick-tile">
              <div class="kpi-label">${label}</div><div style="font-size:1.05rem;font-weight:600">${value}</div>
            </a>`).join('')}
        </div>
      </div>
    </div>

    <div class="dash-grid even">
      <div class="card">
        <div class="card-head"><h3>Low stock</h3><div class="spacer"></div>
          <a href="/admin/stock?low=1" data-link class="dbtn ghost sm">Manage</a></div>
        <div class="card-body flush">
          ${lowStock.length ? `<table class="dtable"><thead><tr><th>Product</th><th>SKU</th><th class="num">Stock</th><th class="num">Threshold</th></tr></thead>
            <tbody>${lowStock.map((v) => `<tr>
              <td><div style="display:flex;gap:8px;align-items:center"><img class="thumb" src="/${esc(v.image)}" alt="">
                <div><span class="strong">${esc(v.product_name)}</span><div class="muted" style="font-size:.72rem">${esc(v.label)}</div></div></div></td>
              <td class="muted">${esc(v.sku)}</td>
              <td class="num"><span class="pill ${v.stock === 0 ? 'unpaid' : 'deposit'}">${v.stock}</span></td>
              <td class="num muted">${v.low_stock_threshold}</td></tr>`).join('')}</tbody></table>`
            : '<div class="dash-empty">No low-stock items. 👌</div>'}
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Recent activity</h3><div class="spacer"></div>
          <a href="/admin/activity" data-link class="dbtn ghost sm">All</a></div>
        <div class="card-body flush">
          ${recentActivity.length ? `<div class="row-list">${recentActivity.map((a) => `
            <div class="row-item"><div class="grow">
              <strong style="text-transform:capitalize">${esc((a.action || '').replace(/[._]/g, ' '))}</strong>
              <span>${esc(a.entity || '')} #${esc(a.entity_id || '')} · ${timeAgo(a.created_at)}</span>
            </div></div>`).join('')}</div>` : '<div class="dash-empty">No activity logged yet.</div>'}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head"><h3>Pipeline snapshot</h3></div>
      <div class="card-body">
        <div class="pipe">
          ${ORDER_FLOW.map((s) => {
            const row = pipelineByStatus.find((p) => p.status === s) || { count: 0, value: 0 };
            return `<div class="pipe-col"><h6>${labelize(s)}</h6><div class="big">${num(row.count)}</div><div class="sm">${money(row.value)}</div></div>`;
          }).join('')}
        </div>
      </div>
    </div>`;
}

const ORDER_FLOW = ['pending', 'confirmed', 'processing', 'out_for_delivery', 'delivered'];
const ORDER_STATUSES = [...ORDER_FLOW, 'cancelled', 'returned'];

/* ==================================================================== products */
export async function AdminProducts({ query = {} }) {
  const ui = dashShell({ area: 'admin', active: '/admin/products' });
  ui.setTitle('Products', 'Catalogue management');
  ui.actions.innerHTML = `<a class="dbtn" href="/admin/products/new" data-link>${icon('plus', 14)} New product</a>`;

  const state = { q: query.q || '', category: query.category || '', active: query.active || '' };

  ui.body.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <input type="search" id="pq" placeholder="Search product or SKU…" value="${esc(state.q)}">
        <select id="pcat"><option value="">All categories</option></select>
        <select id="pactive">
          <option value="">All</option>
          <option value="1" ${state.active === '1' ? 'selected' : ''}>Active only</option>
          <option value="0" ${state.active === '0' ? 'selected' : ''}>Archived</option>
        </select>
        <div class="spacer"></div>
        <a class="dbtn ghost sm" href="/api/admin/export/products.csv" target="_blank">${icon('download', 12)} Export</a>
      </div>
      <div id="ptable"><div class="dash-loading"><span class="spinner"></span></div></div>
    </div>`;

  const cats = await api.get('/admin/categories');
  const sel = $('#pcat');
  cats.items.forEach((c) => {
    const o = document.createElement('option');
    o.value = c.slug;
    o.textContent = `${c.kind === 'type' ? '— ' : ''}${c.name}`;
    o.selected = c.slug === state.category;
    sel.append(o);
  });

  const load = async () => {
    const res = await api.get(`/admin/products${qstr({ q: state.q, category: state.category, active: state.active })}`);
    window.history.replaceState({}, '', `/admin/products${qstr(state)}`);
    $('#ptable').innerHTML = dataTable({
      rows: res.items,
      empty: 'No products match.',
      columns: [
        { label: 'Product', render: (p) => `<div style="display:flex;gap:9px;align-items:center">
            <img class="thumb" src="/${esc(p.image || '')}" alt="" onerror="this.style.visibility='hidden'">
            <div><a class="row-link" href="/admin/products/${p.id}" data-link>${hl(p.name, state.q)}</a>
              <div class="muted" style="font-size:.72rem">${esc(p.sku)} · ${esc(p.category_slug)}</div></div></div>` },
        { label: 'Variants', cls: 'num', render: (p) => num(p.variant_count) },
        { label: 'Stock', cls: 'num', render: (p) => `<span class="pill ${p.stock_total > 0 ? 'on' : 'off'}">${num(p.stock_total)}</span>` },
        { label: 'Price range', cls: 'num', render: (p) => (p.min_price ? `${money(p.min_price)} – ${money(p.max_price)}` : '—') },
        { label: 'Featured', render: (p) => (p.is_featured ? '<span class="pill on">yes</span>' : '<span class="muted">—</span>') },
        { label: 'Status', render: (p) => `<span class="pill ${p.is_active ? 'on' : 'off'}">${p.is_active ? 'active' : 'archived'}</span>` },
        { label: '', cls: 't-right', render: (p) => `<div class="dbtn-group">
            <a class="dbtn ghost sm" href="/admin/products/${p.id}" data-link>${icon('edit', 12)}</a>
            <button class="dbtn ghost sm" data-del="${p.id}" data-name="${esc(p.name)}">${icon('trash', 12)}</button>
          </div>` },
      ],
    });
    $$('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      const ok = await confirmDialog(`Delete “${b.dataset.name}”? Past orders keep their item snapshot, but the product page will disappear.`, { confirmLabel: 'Delete product' });
      if (!ok) return;
      try { await api.del(`/admin/products/${b.dataset.del}`); toast('Product deleted'); load(); }
      catch (err) { toast(err.message, 'error'); }
    }));
  };

  let t;
  $('#pq').addEventListener('input', (e) => { state.q = e.target.value; clearTimeout(t); t = setTimeout(load, 260); });
  $('#pcat').addEventListener('change', (e) => { state.category = e.target.value; load(); });
  $('#pactive').addEventListener('change', (e) => { state.active = e.target.value; load(); });
  await load();
}

/* ==================================================================== product editor */
export async function AdminProductEdit({ params }) {
  const isNew = params.id === 'new';
  const ui = dashShell({ area: 'admin', active: '/admin/products' });
  ui.setTitle(isNew ? 'New product' : 'Edit product', isNew ? 'Create a catalogue entry' : `Product #${params.id}`);
  ui.actions.innerHTML = `<a class="dbtn ghost" href="/admin/products" data-link>← All products</a>`;

  const cats = await api.get('/admin/categories');
  let product = { is_active: 1, is_featured: 0, name: '', category_slug: 'mattress', gallery: [], features: [] };
  let variants = [];
  if (!isNew) {
    const res = await api.get(`/admin/products/${params.id}`);
    product = res.product;
    variants = res.variants;
  }

  const typeCats = cats.items.filter((c) => c.kind === 'type' || c.kind === 'group');
  ui.body.innerHTML = `
    <div class="dash-grid two">
      <div>
        <div class="card" style="margin-bottom:16px">
          <div class="card-head"><h3>Product details</h3></div>
          <div class="card-body">
            <div class="field-grid">
              <div class="field"><label>Name *</label><input id="pName" value="${esc(product.name)}" placeholder="Lala Salama"></div>
              <div class="field"><label>Kinyarwanda name</label><input id="pNameRw" value="${esc(product.name_rw || '')}"></div>
              <div class="field"><label>Category *</label><select id="pCat">
                ${typeCats.map((c) => `<option value="${esc(c.slug)}" ${c.slug === product.category_slug ? 'selected' : ''}>${esc(c.name)} (${esc(c.kind)})</option>`).join('')}
              </select></div>
              <div class="field"><label>SKU</label><input id="pSku" value="${esc(product.sku || '')}" placeholder="auto"></div>
              <div class="field full"><label>Short description</label><input id="pShort" value="${esc(product.short_desc || '')}"></div>
              <div class="field full"><label>Full description</label><textarea id="pDesc" style="min-height:110px">${esc(product.description || '')}</textarea></div>
              <div class="field"><label>Firmness</label><input id="pFirm" value="${esc(product.firmness || '')}" placeholder="Medium firm"></div>
              <div class="field"><label>Comfort</label><input id="pComfort" value="${esc(product.comfort || '')}" placeholder="Balanced"></div>
              <div class="field"><label>Material</label><input id="pMaterial" value="${esc(product.material || '')}" placeholder="High-density foam"></div>
              <div class="field"><label>Badge</label><input id="pBadge" value="${esc(product.badge || '')}" placeholder="Best seller"></div>
              <div class="field full"><label>Features (one per line)</label>
                <textarea id="pFeatures" style="min-height:80px">${esc((product.features || []).join('\n'))}</textarea></div>
              <div class="field"><label class="switch-row"><input type="checkbox" id="pFeatured" ${product.is_featured ? 'checked' : ''}> Show on homepage</label></div>
              <div class="field"><label class="switch-row"><input type="checkbox" id="pActive" ${product.is_active ? 'checked' : ''}> Active (visible in shop)</label></div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3>Variants & prices</h3><div class="spacer"></div>
            <button class="dbtn sm" id="addVariant">${icon('plus', 12)} Add size</button></div>
          <div class="card-body flush" id="variantBox"></div>
        </div>
      </div>

      <div>
        <div class="card" style="margin-bottom:16px">
          <div class="card-head"><h3>Image</h3></div>
          <div class="card-body">
            <div id="imgPreview" style="margin-bottom:12px">
              ${product.image ? `<img src="/${esc(product.image)}" alt="" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px">`
                : '<div style="aspect-ratio:4/3;display:grid;place-items:center;background:#f2f3f8;border-radius:10px;color:#8b90a6;font-size:.8rem">No image yet</div>'}
            </div>
            <input type="file" id="imgFile" accept="image/*" style="font-size:.78rem">
            <div class="field" style="margin-top:10px"><label>or paste a path / URL</label>
              <input id="pImage" value="${esc(product.image || '')}" placeholder="media/mattress/F1.webp"></div>
            <p class="hint" style="font-size:.7rem;color:#7b8195;margin-top:8px">Max 4 MB. JPG, PNG, WEBP, AVIF or GIF.</p>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3>Save</h3></div>
          <div class="card-body">
            <button class="dbtn green" id="saveProduct" style="width:100%">${icon('check', 14)} ${isNew ? 'Create product' : 'Save changes'}</button>
            ${!isNew ? `<a class="dbtn ghost" href="/product/${esc(product.slug)}" target="_blank" style="width:100%;margin-top:8px">View in shop ${icon('arrow', 12)}</a>` : ''}
            <p class="hint" style="font-size:.7rem;margin-top:10px">Changes go live immediately.</p>
          </div>
        </div>
      </div>
    </div>`;

  /* ---------- variants ---------- */
  const renderVariants = () => {
    const box = $('#variantBox');
    box.innerHTML = variants.length
      ? `<table class="dtable"><thead><tr>
          <th>Label</th><th>Size</th><th class="num">Price</th><th class="num">Cost</th>
          <th class="num">Stock</th><th class="num">Alert at</th><th></th></tr></thead>
          <tbody>${variants.map((v, i) => `<tr>
            <td><input data-f="label" data-i="${i}" value="${esc(v.label)}" style="width:100%;min-width:120px"></td>
            <td><input data-f="size" data-i="${i}" value="${esc(v.size || '')}" style="width:100%;min-width:70px"></td>
            <td class="num"><input data-f="price" data-i="${i}" type="number" value="${v.price}" style="width:92px"></td>
            <td class="num"><input data-f="cost" data-i="${i}" type="number" value="${v.cost}" style="width:82px"></td>
            <td class="num">${num(v.stock)}</td>
            <td class="num"><input data-f="low_stock_threshold" data-i="${i}" type="number" value="${v.low_stock_threshold}" style="width:60px"></td>
            <td class="t-right"><button class="dbtn ghost sm" data-savev="${v.id}">${icon('check', 12)}</button></td>
          </tr>`).join('')}</tbody></table>`
      : '<div class="dash-empty">No variants yet — add at least one size and price.</div>';
    $$('[data-savev]', box).forEach((b) => b.addEventListener('click', async () => {
      const id = Number(b.dataset.savev);
      const payload = {};
      $$(`[data-i]`, box).forEach((inp) => {
        if (Number(inp.dataset.i) !== variants.findIndex((v) => v.id === id)) return;
        payload[inp.dataset.f] = inp.type === 'number' ? Number(inp.value) : inp.value;
      });
      try { await api.patch(`/admin/variants/${id}`, payload); toast('Variant saved'); }
      catch (err) { toast(err.message, 'error'); }
    }));
  };
  renderVariants();

  $('#addVariant').addEventListener('click', () => {
    if (isNew) return toast('Create the product first, then add sizes', 'error');
    const body = h('div', {});
    body.innerHTML = `<div class="field-grid">
      <div class="field"><label>Label *</label><input id="nvLabel" placeholder="Queen — Regular"></div>
      <div class="field"><label>Size</label><select id="nvSize">
        ${['single', 'double', 'queen', 'king', 'other'].map((s) => `<option value="${s}">${labelize(s)}</option>`).join('')}</select></div>
      <div class="field"><label>Price (Rwf) *</label><input id="nvPrice" type="number" min="0" step="500"></div>
      <div class="field"><label>Cost (Rwf)</label><input id="nvCost" type="number" min="0" step="500" value="0"></div>
      <div class="field"><label>Opening stock</label><input id="nvStock" type="number" min="0" value="0"></div>
      <div class="field"><label>Low-stock alert at</label><input id="nvLow" type="number" min="0" value="5"></div>
      <div class="field full"><label>Dimensions</label><input id="nvDims" placeholder="190 × 150 × 20 cm"></div>
    </div>`;
    const m = modal({
      title: 'Add a size', body,
      footer: `<button class="dbtn ghost" data-cancel>Cancel</button><button class="dbtn green" id="nvSave">Add size</button>`,
    });
    m.el.querySelector('[data-cancel]').addEventListener('click', m.close);
    $('#nvSave', m.el).addEventListener('click', async () => {
      try {
        await api.post(`/admin/products/${params.id}/variants`, {
          label: $('#nvLabel', body).value.trim(),
          size: $('#nvSize', body).value,
          price: Number($('#nvPrice', body).value),
          cost: Number($('#nvCost', body).value),
          stock: Number($('#nvStock', body).value),
          low_stock_threshold: Number($('#nvLow', body).value),
          dimensions: $('#nvDims', body).value.trim() || undefined,
        });
        toast('Size added');
        m.close();
        AdminProductEdit({ params });
      } catch (err) { toast(err.message, 'error'); }
    });
  });

  /* ---------- image upload ---------- */
  $('#imgFile').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    try {
      const res = await api.upload('/admin/upload', fd);
      $('#pImage').value = res.url;
      $('#imgPreview').innerHTML = `<img src="/${res.url}" alt="" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px">`;
      toast('Image uploaded — remember to save');
    } catch (err) { toast(err.message, 'error'); }
  });
  $('#pImage').addEventListener('input', (e) => {
    const v = e.target.value.trim();
    $('#imgPreview').innerHTML = v
      ? `<img src="/${v.replace(/^\/+/, '')}" alt="" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px" onerror="this.style.opacity=.3">`
      : '';
  });

  /* ---------- save ---------- */
  $('#saveProduct').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    if (!$('#pName').value.trim()) return toast('A product name is required', 'error');
    btn.disabled = true;
    const payload = {
      name: $('#pName').value.trim(),
      name_rw: $('#pNameRw').value.trim() || null,
      category_slug: $('#pCat').value,
      sku: $('#pSku').value.trim() || undefined,
      short_desc: $('#pShort').value.trim() || null,
      description: $('#pDesc').value.trim() || null,
      firmness: $('#pFirm').value.trim() || null,
      comfort: $('#pComfort').value.trim() || null,
      material: $('#pMaterial').value.trim() || null,
      badge: $('#pBadge').value.trim() || null,
      features: $('#pFeatures').value.split('\n').map((s) => s.trim()).filter(Boolean),
      image: $('#pImage').value.trim() || null,
      is_featured: $('#pFeatured').checked,
      is_active: $('#pActive').checked,
    };
    try {
      if (isNew) {
        const res = await api.post('/admin/products', payload);
        toast('Product created');
        go(`/admin/products/${res.id}`);
      } else {
        await api.patch(`/admin/products/${params.id}`, payload);
        toast('Product saved');
        AdminProductEdit({ params });
      }
    } catch (err) { toast(err.message, 'error'); btn.disabled = false; }
  });
}

/* ==================================================================== stock */
export async function AdminStock({ query = {} }) {
  const ui = dashShell({ area: 'admin', active: '/admin/stock' });
  ui.setTitle('Stock control', 'Inventory levels and movements');
  ui.actions.innerHTML = `<a class="dbtn ghost" href="/api/admin/export/stock.csv" target="_blank">${icon('download', 14)} Export stock</a>`;

  const state = { q: query.q || '', low: query.low === '1' };
  ui.body.innerHTML = `
    <div class="kpi-grid" id="stockKpis"></div>
    <div class="dash-grid two">
      <div class="card">
        <div class="toolbar">
          <input type="search" id="sq" placeholder="Search product, SKU or size…" value="${esc(state.q)}">
          <label class="switch-row" style="font-size:.78rem"><input type="checkbox" id="slow" ${state.low ? 'checked' : ''}> Low stock only</label>
          <div class="spacer"></div><span class="sub" id="ssum" style="font-size:.76rem"></span>
        </div>
        <div id="stable"><div class="dash-loading"><span class="spinner"></span></div></div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Recent movements</h3></div>
        <div class="card-body flush" id="mvBox"><div class="dash-loading"><span class="spinner"></span></div></div>
      </div>
    </div>`;

  const load = async () => {
    const res = await api.get(`/admin/stock${qstr({ q: state.q, low: state.low ? 1 : '' })}`);
    window.history.replaceState({}, '', `/admin/stock${qstr({ q: state.q, low: state.low ? 1 : '' })}`);
    const totalUnits = res.items.reduce((a, v) => a + v.stock, 0);
    const value = res.items.reduce((a, v) => a + v.stock * v.cost, 0);
    const lowCount = res.items.filter((v) => v.stock <= v.low_stock_threshold).length;
    const outCount = res.items.filter((v) => v.stock === 0).length;
    $('#stockKpis').innerHTML = [
      kpiCard({ label: 'Units on hand', value: num(totalUnits), iconName: 'layers' }),
      kpiCard({ label: 'Stock value (cost)', value: money(value), tone: 'green', iconName: 'wallet' }),
      kpiCard({ label: 'Low stock', value: num(lowCount), tone: lowCount ? 'orange' : 'green', iconName: 'alert' }),
      kpiCard({ label: 'Out of stock', value: num(outCount), tone: outCount ? 'red' : 'green', iconName: 'alert' }),
    ].join('');
    $('#ssum').textContent = `${num(res.items.length)} SKUs`;

    $('#stable').innerHTML = dataTable({
      rows: res.items,
      empty: 'Nothing matches.',
      columns: [
        { label: 'Product', render: (v) => `<div style="display:flex;gap:8px;align-items:center">
            <img class="thumb" src="/${esc(v.image)}" alt="" onerror="this.style.visibility='hidden'">
            <div><span class="strong">${hl(v.product_name, state.q)}</span>
              <div class="muted" style="font-size:.72rem">${hl(v.label, state.q)} · ${esc(v.sku)}</div></div></div>` },
        { label: 'Stock', cls: 'num', render: (v) => `<span class="pill ${v.stock === 0 ? 'unpaid' : v.stock <= v.low_stock_threshold ? 'deposit' : 'on'}">${num(v.stock)}</span>` },
        { label: 'Price', cls: 'num', render: (v) => money(v.price) },
        { label: '', cls: 't-right', render: (v) => `<button class="dbtn ghost sm" data-adj="${v.id}" data-label="${esc(v.product_name)} — ${esc(v.label)}" data-stock="${v.stock}">Adjust</button>` },
      ],
    });
    // Pass a plain object — a DOMStringMap's `id` key collides with its own property.
    $$('[data-adj]').forEach((b) => b.addEventListener('click', () => openStockAdjust({
      id: b.dataset.adj, label: b.dataset.label, stock: b.dataset.stock,
    }, load)));

    const mv = await api.get('/admin/stock/movements');
    $('#mvBox').innerHTML = mv.items.length
      ? `<div class="row-list">${mv.items.slice(0, 30).map((m) => `
          <div class="row-item">
            <div class="grow"><strong>${esc(m.product_name)} — ${esc(m.label)}</strong>
              <span>${esc(m.reason)} · ${m.user_name ? esc(m.user_name) : 'system'} · ${timeAgo(m.created_at)}${m.note ? ` · ${esc(m.note)}` : ''}</span></div>
            <div class="end" style="color:${m.delta > 0 ? '#1b7a3c' : '#b3261e'};font-weight:600">${m.delta > 0 ? '+' : ''}${m.delta}</div>
          </div>`).join('')}</div>`
      : '<div class="dash-empty">No stock movements yet. Sales and manual adjustments appear here.</div>';
  };

  let t;
  $('#sq').addEventListener('input', (e) => { state.q = e.target.value; clearTimeout(t); t = setTimeout(load, 260); });
  $('#slow').addEventListener('change', (e) => { state.low = e.target.checked; load(); });
  await load();
}

function openStockAdjust({ id, label, stock }, onDone) {
  const body = h('div', {});
  body.innerHTML = `
    <div class="note" style="margin-bottom:14px">Current stock for <b>${esc(label)}</b>: <b>${stock}</b> units</div>
    <div class="field-grid">
      <div class="field"><label>Change (+ / −)</label><input id="saDelta" type="number" value="10" step="1"></div>
      <div class="field"><label>Reason</label><select id="saReason">
        ${STOCK_REASONS.map((r) => `<option value="${r}">${labelize(r)}</option>`).join('')}</select></div>
      <div class="field full"><label>Note</label><input id="saNote" placeholder="e.g. supplier delivery #A-224"></div>
    </div>
    <div class="seg" style="margin-top:12px">
      <button type="button" data-quick="10">+10</button><button type="button" data-quick="50">+50</button>
      <button type="button" data-quick="-1">−1</button><button type="button" data-quick="-5">−5</button>
    </div>`;
  const m = modal({
    title: 'Adjust stock', body,
    footer: `<button class="dbtn ghost" data-cancel>Cancel</button><button class="dbtn green" id="saSave">Apply</button>`,
  });
  $$('[data-quick]', body).forEach((b) => b.addEventListener('click', () => { $('#saDelta', body).value = b.dataset.quick; }));
  m.el.querySelector('[data-cancel]').addEventListener('click', m.close);
  $('#saSave', m.el).addEventListener('click', async () => {
    try {
      const res = await api.post(`/admin/stock/${id}/adjust`, {
        delta: Number($('#saDelta', body).value),
        reason: $('#saReason', body).value,
        note: $('#saNote', body).value.trim() || undefined,
      });
      toast(`Stock is now ${res.stock}`);
      m.close();
      onDone?.();
    } catch (err) { toast(err.message, 'error'); }
  });
}

/* ==================================================================== orders */
export async function AdminOrders({ query = {} }) {
  // Admin sees the same order workspace as sales, with the assignee filter unlocked.
  const mod = await import('./sales.js');
  const ui = dashShell({ area: 'admin', active: '/admin/orders' });
  ui.setTitle('All orders', 'Every order across the store');
  ui.actions.innerHTML = `<a class="dbtn ghost" href="/api/admin/export/orders.csv" target="_blank">${icon('download', 14)} Export CSV</a>`;

  const state = { status: query.status || 'all', q: query.q || '', page: Number(query.page) || 1, assigned: 'all' };
  ui.body.innerHTML = `
    <div class="kpi-grid" id="ordKpis"></div>
    <div class="card">
      <div class="toolbar">
        <input type="search" id="oQ" placeholder="Search order no, name or phone…" value="${esc(state.q)}">
        <select id="oStatus"><option value="all">All statuses</option>
          ${ORDER_STATUSES.map((s) => `<option value="${s}" ${state.status === s ? 'selected' : ''}>${labelize(s)}</option>`).join('')}</select>
        <select id="oAgent"><option value="all">All agents</option></select>
        <div class="spacer"></div>
        <span class="sub" id="oSum" style="font-size:.76rem"></span>
      </div>
      <div id="oTable"><div class="dash-loading"><span class="spinner"></span></div></div>
      <div class="card-foot" id="oPager"></div>
    </div>`;

  const agents = await api.get('/sales/agents');
  agents.items.forEach((a) => {
    const o = document.createElement('option'); o.value = a.id; o.textContent = a.name; $('#oAgent').append(o);
  });

  const load = async () => {
    const params = qstr({
      status: state.status === 'all' ? '' : state.status,
      q: state.q, assigned: state.assigned, page: state.page, limit: 25,
    });
    const res = await api.get(`/sales/orders${params}`);
    const value = res.items.reduce((a, o) => a + o.total, 0);
    const unpaid = res.items.filter((o) => o.payment_status !== 'paid').length;
    $('#ordKpis').innerHTML = [
      kpiCard({ label: 'Orders matched', value: num(res.total), iconName: 'box' }),
      kpiCard({ label: 'Value on this page', value: money(value), tone: 'green', iconName: 'wallet' }),
      kpiCard({ label: 'Not fully paid', value: num(unpaid), tone: unpaid ? 'orange' : 'green', iconName: 'alert' }),
    ].join('');
    $('#oSum').textContent = `page ${res.page} of ${res.pages}`;
    $('#oTable').innerHTML = dataTable({
      rows: res.items,
      rowHref: (o) => `/sales/orders/${o.id}`,
      empty: 'No orders match these filters.',
      columns: [
        { label: 'Order', render: (o) => `<a class="row-link" href="/sales/orders/${o.id}" data-link>${hl(o.order_no, state.q)}</a>
            <div class="muted" style="font-size:.72rem">${fmtDate(o.created_at)}</div>` },
        { label: 'Customer', render: (o) => `<span class="strong">${hl(o.customer_name, state.q)}</span>
            <div class="muted" style="font-size:.72rem">${esc(o.customer_phone)}</div>` },
        { label: 'Channel', render: (o) => `<span class="muted" style="text-transform:capitalize">${esc(o.channel || '—')}</span>` },
        { label: 'Total', cls: 'num strong', render: (o) => money(o.total) },
        { label: 'Balance', cls: 'num', render: (o) => money(Math.max(0, o.total - o.amount_paid)) },
        { label: 'Status', render: (o) => statusPill(o.status) },
        { label: 'Agent', render: (o) => esc(o.agent_name || '—') },
      ],
    });
    $$('#oTable tbody tr[data-href]').forEach((tr) => tr.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      go(tr.dataset.href);
    }));
    $('#oPager').innerHTML = res.pages > 1
      ? `<div style="display:flex;gap:6px;justify-content:flex-end">${Array.from({ length: res.pages }, (_, i) =>
          `<button class="dbtn ${i + 1 === res.page ? '' : 'ghost'} sm" data-pg="${i + 1}">${i + 1}</button>`).join('')}</div>`
      : `Showing ${num(res.total)} orders`;
    $$('#oPager [data-pg]').forEach((b) => b.addEventListener('click', () => { state.page = Number(b.dataset.pg); load(); }));
  };

  let t;
  $('#oQ').addEventListener('input', (e) => { state.q = e.target.value; clearTimeout(t); t = setTimeout(() => { state.page = 1; load(); }, 260); });
  $('#oStatus').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  $('#oAgent').addEventListener('change', (e) => { state.assigned = e.target.value; state.page = 1; load(); });
  await load();
  return mod; // keep the dynamic import referenced
}

/* ==================================================================== customers */
export async function AdminCustomers() {
  const ui = dashShell({ area: 'admin', active: '/admin/customers' });
  ui.setTitle('Customers', 'Customer base and lifetime value');
  ui.actions.innerHTML = `<a class="dbtn ghost" href="/api/admin/export/customers.csv" target="_blank">${icon('download', 14)} Export CSV</a>`;
  ui.body.innerHTML = `
    <div class="card">
      <div class="toolbar"><input type="search" id="cq" placeholder="Search customers…"><div class="spacer"></div>
        <span class="sub" id="csum" style="font-size:.76rem"></span></div>
      <div id="ctable"><div class="dash-loading"><span class="spinner"></span></div></div>
    </div>`;
  const load = async (q = '') => {
    const res = await api.get(`/sales/customers${qstr({ q })}`);
    $('#csum').textContent = `${num(res.items.length)} customers`;
    $('#ctable').innerHTML = dataTable({
      rows: res.items,
      rowHref: (c) => `/sales/customers/${c.id}`,
      empty: 'No customers yet.',
      columns: [
        { label: 'Customer', render: (c) => `<span class="strong">${hl(c.name, q)}</span>
            <div class="muted" style="font-size:.72rem">${hl(c.phone || '—', q)}</div>` },
        { label: 'Email', render: (c) => `<span class="muted">${esc(c.email || '—')}</span>` },
        { label: 'City', render: (c) => esc(c.city || '—') },
        { label: 'Orders', cls: 'num', render: (c) => num(c.order_count) },
        { label: 'Lifetime value', cls: 'num strong', render: (c) => money(c.lifetime_value) },
        { label: 'Since', render: (c) => fmtDate(c.created_at) },
      ],
    });
    $$('#ctable tbody tr[data-href]').forEach((tr) => tr.addEventListener('click', (e) => {
      if (e.target.closest('a')) return; go(tr.dataset.href);
    }));
  };
  let t;
  $('#cq').addEventListener('input', (e) => { const q = e.target.value; clearTimeout(t); t = setTimeout(() => load(q), 280); });
  await load();
}

/* ==================================================================== coupons */
export async function AdminCoupons() {
  const ui = dashShell({ area: 'admin', active: '/admin/coupons' });
  ui.setTitle('Coupons', 'Discount codes and campaigns');
  ui.actions.innerHTML = `<button class="dbtn" id="newCoupon">${icon('plus', 14)} New coupon</button>`;

  const load = async () => {
    const res = await api.get('/admin/coupons');
    ui.body.innerHTML = `<div class="card"><div id="cbox"></div></div>`;
    $('#cbox').innerHTML = dataTable({
      rows: res.items,
      empty: 'No coupons yet — create your first discount code.',
      columns: [
        { label: 'Code', render: (c) => `<span class="strong" style="font-family:ui-monospace,monospace">${esc(c.code)}</span>` },
        { label: 'Discount', render: (c) => (c.type === 'percent' ? `${c.value}%` : money(c.value)) },
        { label: 'Min spend', cls: 'num', render: (c) => money(c.min_subtotal) },
        { label: 'Used', cls: 'num', render: (c) => `${num(c.used_count)}${c.max_uses ? ` / ${num(c.max_uses)}` : ''}` },
        { label: 'Expires', render: (c) => (c.expires_at ? fmtDate(c.expires_at) : '<span class="muted">never</span>') },
        { label: 'Status', render: (c) => `<span class="pill ${c.is_active ? 'on' : 'off'}">${c.is_active ? 'active' : 'paused'}</span>` },
        { label: '', cls: 't-right', render: (c) => `<div class="dbtn-group">
            <button class="dbtn ghost sm" data-toggle="${c.id}" data-active="${c.is_active}">${c.is_active ? 'Pause' : 'Activate'}</button>
          </div>` },
      ],
    });
    $$('[data-toggle]').forEach((b) => b.addEventListener('click', async () => {
      try {
        await api.patch(`/admin/coupons/${b.dataset.toggle}`, { is_active: b.dataset.active !== '1' });
        toast('Coupon updated'); load();
      } catch (err) { toast(err.message, 'error'); }
    }));
  };

  $('#newCoupon', ui.actions).addEventListener('click', () => {
    const body = h('div', {});
    body.innerHTML = `<div class="field-grid">
      <div class="field"><label>Code *</label><input id="cpCode" placeholder="WELCOME10" style="text-transform:uppercase"></div>
      <div class="field"><label>Type *</label><select id="cpType">
        <option value="percent">Percentage off</option><option value="fixed">Fixed amount (Rwf)</option></select></div>
      <div class="field"><label>Value *</label><input id="cpValue" type="number" min="1" step="1"></div>
      <div class="field"><label>Minimum spend</label><input id="cpMin" type="number" min="0" step="1000" value="0"></div>
      <div class="field"><label>Max uses</label><input id="cpMax" type="number" min="1" placeholder="unlimited"></div>
      <div class="field"><label>Expires on</label><input id="cpExp" type="date"></div>
    </div>`;
    const m = modal({
      title: 'Create a coupon', body,
      footer: `<button class="dbtn ghost" data-cancel>Cancel</button><button class="dbtn green" id="cpSave">Create</button>`,
    });
    m.el.querySelector('[data-cancel]').addEventListener('click', m.close);
    $('#cpSave', m.el).addEventListener('click', async () => {
      try {
        await api.post('/admin/coupons', {
          code: $('#cpCode', body).value.trim(),
          type: $('#cpType', body).value,
          value: Number($('#cpValue', body).value),
          min_subtotal: Number($('#cpMin', body).value || 0),
          max_uses: $('#cpMax', body).value ? Number($('#cpMax', body).value) : null,
          expires_at: $('#cpExp', body).value ? `${$('#cpExp', body).value}T23:59:59.000Z` : null,
        });
        toast('Coupon created'); m.close(); load();
      } catch (err) { toast(err.message, 'error'); }
    });
  });

  await load();
}

/* ==================================================================== categories */
export async function AdminCategories() {
  const ui = dashShell({ area: 'admin', active: '/admin/categories' });
  ui.setTitle('Categories', 'Groups and mattress types');
  ui.actions.innerHTML = `<button class="dbtn" id="newCat">${icon('plus', 14)} New category</button>`;

  const load = async () => {
    const res = await api.get('/admin/categories');
    ui.body.innerHTML = `<div class="card"><div id="catbox"></div></div>`;
    $('#catbox').innerHTML = dataTable({
      rows: res.items,
      empty: 'No categories.',
      columns: [
        { label: 'Name', render: (c) => `<span class="strong">${esc(c.name)}</span>
            <div class="muted" style="font-size:.72rem">${esc(c.name_rw || '')}</div>` },
        { label: 'Slug', render: (c) => `<code style="font-size:.74rem">${esc(c.slug)}</code>` },
        { label: 'Kind', render: (c) => `<span class="pill ${c.kind === 'group' ? 'confirmed' : 'off'}">${esc(c.kind)}</span>` },
        { label: 'Parent', render: (c) => esc(c.parent_slug || '—') },
        { label: 'Order', cls: 'num', render: (c) => num(c.sort_order) },
        { label: 'Status', render: (c) => `<span class="pill ${c.is_active ? 'on' : 'off'}">${c.is_active ? 'active' : 'hidden'}</span>` },
        { label: '', cls: 't-right', render: (c) => `<button class="dbtn ghost sm" data-edit="${esc(c.slug)}" data-name="${esc(c.name)}" data-rw="${esc(c.name_rw || '')}" data-sort="${c.sort_order}" data-active="${c.is_active}">${icon('edit', 12)}</button>` },
      ],
    });
    $$('[data-edit]').forEach((b) => b.addEventListener('click', () => {
      const body = h('div', {});
      body.innerHTML = `<div class="field-grid">
        <div class="field"><label>Name</label><input id="ecName" value="${esc(b.dataset.name)}"></div>
        <div class="field"><label>Kinyarwanda</label><input id="ecRw" value="${esc(b.dataset.rw)}"></div>
        <div class="field"><label>Sort order</label><input id="ecSort" type="number" value="${b.dataset.sort}"></div>
        <div class="field"><label class="switch-row"><input type="checkbox" id="ecActive" ${b.dataset.active === '1' ? 'checked' : ''}> Visible</label></div>
      </div>`;
      const m = modal({
        title: `Edit “${b.dataset.name}”`, body,
        footer: `<button class="dbtn ghost" data-cancel>Cancel</button><button class="dbtn green" id="ecSave">Save</button>`,
      });
      m.el.querySelector('[data-cancel]').addEventListener('click', m.close);
      $('#ecSave', m.el).addEventListener('click', async () => {
        try {
          await api.patch(`/admin/categories/${b.dataset.edit}`, {
            name: $('#ecName', body).value, name_rw: $('#ecRw', body).value,
            sort_order: Number($('#ecSort', body).value), is_active: $('#ecActive', body).checked,
          });
          toast('Category saved'); m.close(); load();
        } catch (err) { toast(err.message, 'error'); }
      });
    }));
  };

  $('#newCat', ui.actions).addEventListener('click', () => {
    const body = h('div', {});
    body.innerHTML = `<div class="field-grid">
      <div class="field"><label>Name *</label><input id="ncName"></div>
      <div class="field"><label>Slug *</label><input id="ncSlug" placeholder="auto from name"></div>
      <div class="field"><label>Kind</label><select id="ncKind">${CATEGORY_KINDS.map((k) => `<option value="${k}">${k}</option>`).join('')}</select></div>
      <div class="field"><label>Parent slug</label><input id="ncParent" placeholder="mattress"></div>
      <div class="field full"><label>Image path</label><input id="ncImage" placeholder="media/mattress/F1.webp"></div>
    </div>`;
    const m = modal({
      title: 'New category', body,
      footer: `<button class="dbtn ghost" data-cancel>Cancel</button><button class="dbtn green" id="ncSave">Create</button>`,
    });
    m.el.querySelector('[data-cancel]').addEventListener('click', m.close);
    $('#ncSave', m.el).addEventListener('click', async () => {
      try {
        await api.post('/admin/categories', {
          name: $('#ncName', body).value.trim(),
          slug: $('#ncSlug', body).value.trim() || $('#ncName', body).value.trim(),
          kind: $('#ncKind', body).value,
          parent_slug: $('#ncParent', body).value.trim() || null,
          image: $('#ncImage', body).value.trim() || null,
        });
        toast('Category created'); m.close(); load();
      } catch (err) { toast(err.message, 'error'); }
    });
  });

  await load();
}

/* ==================================================================== reviews */
export async function AdminReviews() {
  const ui = dashShell({ area: 'admin', active: '/admin/reviews' });
  ui.setTitle('Reviews', 'Moderate customer feedback');
  const res = await api.get('/admin/reviews');
  const pending = res.items.filter((r) => !r.is_approved);
  const approved = res.items.filter((r) => r.is_approved);

  const card = (list, title, showApprove) => `
    <div class="card" style="margin-bottom:16px">
      <div class="card-head"><h3>${title}</h3><div class="spacer"></div><span class="pill ${showApprove ? 'deposit' : 'on'}">${list.length}</span></div>
      <div class="card-body flush">
        ${list.length ? `<div class="row-list">${list.map((r) => `
          <div class="row-item">
            <div class="grow">
              <strong>${esc(r.customer_name || 'Anonymous')} · ${'★'.repeat(Math.round(r.rating))}${'☆'.repeat(5 - Math.round(r.rating))}</strong>
              <span>${esc(r.product_name)} · ${timeAgo(r.created_at)}</span>
              <p style="margin:6px 0 0;font-size:.8rem;color:#3b4160;line-height:1.5">${esc(r.comment || '')}</p>
            </div>
            <div class="end dbtn-group">
              ${showApprove ? `<button class="dbtn green sm" data-approve="${r.id}">${icon('check', 12)} Approve</button>` : `<button class="dbtn ghost sm" data-unapprove="${r.id}">Hide</button>`}
              <button class="dbtn ghost sm" data-delreview="${r.id}">${icon('trash', 12)}</button>
            </div>
          </div>`).join('')}</div>` : '<div class="dash-empty">Nothing here.</div>'}
      </div>
    </div>`;

  ui.body.innerHTML = card(pending, 'Awaiting moderation', true) + card(approved, 'Published', false);

  const act = async (fn) => { try { await fn(); toast('Review updated'); refresh(); } catch (err) { toast(err.message, 'error'); } };
  $$('[data-approve]').forEach((b) => b.addEventListener('click', () => act(() => api.patch(`/admin/reviews/${b.dataset.approve}`, { is_approved: true }))));
  $$('[data-unapprove]').forEach((b) => b.addEventListener('click', () => act(() => api.patch(`/admin/reviews/${b.dataset.unapprove}`, { is_approved: false }))));
  $$('[data-delreview]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await confirmDialog('Delete this review permanently?'))) return;
    act(() => api.del(`/admin/reviews/${b.dataset.delreview}`));
  }));
}

/* ==================================================================== messages */
export async function AdminMessages() {
  const ui = dashShell({ area: 'admin', active: '/admin/messages' });
  ui.setTitle('Messages', 'Contact form submissions');
  const res = await api.get('/admin/messages');
  ui.body.innerHTML = `<div class="card"><div class="card-body flush">
    ${res.items.length ? `<div class="row-list">${res.items.map((m) => `
      <div class="row-item" style="align-items:flex-start">
        <div class="grow">
          <strong>${esc(m.name)} · ${esc(m.phone || m.email || '')} ${m.is_read ? '' : '<span class="pill pending">new</span>'}</strong>
          <span>${timeAgo(m.created_at)}${m.email ? ` · ${esc(m.email)}` : ''}</span>
          <p style="margin:6px 0 0;font-size:.8rem;color:#3b4160;line-height:1.55">${esc(m.message || '')}</p>
        </div>
        <div class="end dbtn-group">
          ${!m.is_read ? `<button class="dbtn ghost sm" data-read="${m.id}">Mark read</button>` : ''}
          ${m.email ? `<a class="dbtn ghost sm" href="mailto:${esc(m.email)}">Reply</a>` : ''}
        </div>
      </div>`).join('')}</div>` : '<div class="dash-empty">No messages yet.</div>'}
  </div></div>`;
  $$('[data-read]').forEach((b) => b.addEventListener('click', async () => {
    await api.patch(`/admin/messages/${b.dataset.read}`, {});
    toast('Marked as read'); refresh();
  }));
}

/* ==================================================================== users */
export async function AdminUsers() {
  const ui = dashShell({ area: 'admin', active: '/admin/users' });
  ui.setTitle('Staff & users', 'Accounts and permissions');
  ui.actions.innerHTML = `<button class="dbtn" id="newUser">${icon('plus', 14)} New account</button>`;

  const load = async () => {
    const res = await api.get('/admin/users');
    ui.body.innerHTML = `
      <div class="note" style="margin-bottom:16px">
        <b>Permissions:</b> admins manage the catalogue, staff and settings. Sales agents see their own pipeline, can create orders and record payments. Clients only see their account and orders.
      </div>
      <div class="card"><div id="ubox"></div></div>`;
    $('#ubox').innerHTML = dataTable({
      rows: res.items,
      empty: 'No users.',
      columns: [
        { label: 'User', render: (u) => `<div style="display:flex;gap:9px;align-items:center">
            <div class="avatar">${esc(initials(u.name))}</div>
            <div><span class="strong">${esc(u.name)}</span><div class="muted" style="font-size:.72rem">${esc(u.email)}</div></div></div>` },
        { label: 'Role', render: (u) => `<span class="pill role-${esc(u.role)}">${esc(u.role)}</span>` },
        { label: 'Phone', render: (u) => esc(u.phone || '—') },
        { label: 'Orders handled', cls: 'num', render: (u) => num(u.orderCount) },
        { label: 'Status', render: (u) => `<span class="pill ${u.is_active ? 'on' : 'off'}">${u.is_active ? 'active' : 'disabled'}</span>` },
        { label: '', cls: 't-right', render: (u) => `<button class="dbtn ghost sm" data-user="${u.id}"
            data-name="${esc(u.name)}" data-role="${esc(u.role)}" data-phone="${esc(u.phone || '')}" data-active="${u.is_active}">${icon('edit', 12)}</button>` },
      ],
    });
    // Plain object again — DOMStringMap's own `id` property shadows the data-id attribute.
    $$('[data-user]').forEach((b) => b.addEventListener('click', () => openUserEditor({
      user: b.dataset.user,
      name: b.dataset.name,
      role: b.dataset.role,
      phone: b.dataset.phone,
      active: b.dataset.active,
    }, load)));
  };

  $('#newUser', ui.actions).addEventListener('click', () => openUserEditor(null, load));
  await load();
}

function openUserEditor(ds, onDone) {
  const editing = !!ds;
  const body = h('div', {});
  body.innerHTML = `<div class="field-grid">
    <div class="field"><label>Full name *</label><input id="uName" value="${esc(ds?.name || '')}"></div>
    <div class="field"><label>Role</label><select id="uRole">
      ${['sales', 'admin', 'client'].map((r) => `<option value="${r}" ${ds?.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
    ${editing ? '' : '<div class="field"><label>Email *</label><input id="uEmail" type="email"></div>'}
    <div class="field"><label>Phone</label><input id="uPhone" value="${esc(ds?.phone || '')}"></div>
    <div class="field full"><label>${editing ? 'New password (leave blank to keep)' : 'Password *'}</label>
      <input id="uPass" type="password" autocomplete="new-password" placeholder="min 8 characters"></div>
    ${editing ? `<div class="field full"><label class="switch-row"><input type="checkbox" id="uActive" ${ds.active === '1' ? 'checked' : ''}> Account active</label></div>` : ''}
  </div>`;
  const m = modal({
    title: editing ? `Edit ${ds.name}` : 'New account', body,
    footer: `<button class="dbtn ghost" data-cancel>Cancel</button><button class="dbtn green" id="uSave">${editing ? 'Save' : 'Create account'}</button>`,
  });
  m.el.querySelector('[data-cancel]').addEventListener('click', m.close);
  $('#uSave', m.el).addEventListener('click', async () => {
    try {
      const payload = {
        name: $('#uName', body).value.trim(),
        phone: $('#uPhone', body).value.trim() || null,
        role: $('#uRole', body).value,
      };
      if ($('#uPass', body).value) payload.password = $('#uPass', body).value;
      if (editing) {
        payload.is_active = $('#uActive', body).checked;
        await api.patch(`/admin/users/${ds.user}`, payload);
      } else {
        payload.email = $('#uEmail', body).value.trim();
        await api.post('/admin/users', payload);
      }
      toast(editing ? 'Account saved' : 'Account created');
      m.close(); onDone?.();
    } catch (err) { toast(err.message, 'error'); }
  });
}

/* ==================================================================== settings */
export async function AdminSettings() {
  const ui = dashShell({ area: 'admin', active: '/admin/settings' });
  ui.setTitle('Settings', 'Store profile and commerce rules');
  const s = await api.get('/admin/settings');
  const store = s.store || {};
  const commerce = s.commerce || {};

  ui.body.innerHTML = `
    <div class="dash-grid two">
      <div class="card">
        <div class="card-head"><h3>Store profile</h3></div>
        <div class="card-body">
          <div class="field-grid">
            <div class="field"><label>Store name</label><input id="stName" value="${esc(store.name || 'MTR Trading Ltd')}"></div>
            <div class="field"><label>Phone</label><input id="stPhone" value="${esc(store.phone || '')}"></div>
            <div class="field"><label>Email</label><input id="stEmail" value="${esc(store.email || '')}"></div>
            <div class="field"><label>WhatsApp</label><input id="stWa" value="${esc(store.whatsapp || '')}"></div>
            <div class="field full"><label>Address</label><input id="stAddr" value="${esc(store.address || '')}"></div>
            <div class="field full"><label>Opening hours</label><input id="stHours" value="${esc(store.hours || '')}"></div>
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Commerce rules</h3></div>
        <div class="card-body">
          <div class="field-grid">
            <div class="field"><label>Deposit amount (Rwf)</label><input id="cmDeposit" type="number" value="${Number(commerce.depositAmount ?? 5000)}"></div>
            <div class="field"><label>Free delivery over (Rwf)</label><input id="cmFree" type="number" value="${Number(commerce.freeDeliveryOver ?? 100000)}"></div>
            <div class="field"><label>Delivery fee in Kigali (Rwf)</label><input id="cmFee" type="number" value="${Number(commerce.deliveryFeeKigali ?? 10000)}"></div>
            <div class="field"><label>Delivery fee upcountry (Rwf)</label><input id="cmFeeOut" type="number" value="${Number(commerce.deliveryFeeUpcountry ?? 25000)}"></div>
            <div class="field"><label>Low-stock threshold</label><input id="cmLow" type="number" value="${Number(commerce.lowStockThreshold ?? 5)}"></div>
            <div class="field"><label>Tax rate (%)</label><input id="cmTax" type="number" step="0.1" value="${Number(commerce.taxRate ?? 0)}"></div>
          </div>
          <div class="note warn" style="margin-top:14px">Changing the deposit or delivery fee only affects new orders — existing orders keep the amounts they were placed with.</div>
        </div>
      </div>
    </div>
    <div class="card" style="margin-top:16px">
      <div class="card-body" style="display:flex;gap:10px;align-items:center">
        <button class="dbtn green" id="saveSettings">${icon('check', 14)} Save settings</button>
        <span class="sub" style="font-size:.76rem;color:#7b8195">Changes apply to the storefront on next page load.</span>
      </div>
    </div>`;

  $('#saveSettings').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await api.patch('/admin/settings', {
        store: {
          name: $('#stName').value, phone: $('#stPhone').value, email: $('#stEmail').value,
          whatsapp: $('#stWa').value, address: $('#stAddr').value, hours: $('#stHours').value,
        },
        commerce: {
          depositAmount: Number($('#cmDeposit').value),
          freeDeliveryOver: Number($('#cmFree').value),
          deliveryFeeKigali: Number($('#cmFee').value),
          deliveryFeeUpcountry: Number($('#cmFeeOut').value),
          lowStockThreshold: Number($('#cmLow').value),
          taxRate: Number($('#cmTax').value),
        },
      });
      toast('Settings saved');
    } catch (err) { toast(err.message, 'error'); }
    btn.disabled = false;
  });
}

/* ==================================================================== activity */
export async function AdminActivity() {
  const ui = dashShell({ area: 'admin', active: '/admin/activity' });
  ui.setTitle('Activity log', 'Who changed what, and when');
  const res = await api.get('/admin/activity');
  ui.body.innerHTML = `<div class="card"><div class="card-body flush">
    ${res.items.length ? `<table class="dtable">
      <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
      <tbody>${res.items.map((a) => `<tr>
        <td class="muted" style="white-space:nowrap">${fmtDateTime(a.created_at)}</td>
        <td>${esc(a.user_name || 'system')}</td>
        <td class="strong" style="text-transform:capitalize">${esc((a.action || '').replace(/[._]/g, ' '))}</td>
        <td class="muted">${esc(a.entity || '—')}${a.entity_id ? ` #${esc(a.entity_id)}` : ''}</td>
        <td class="muted" style="font-family:ui-monospace,monospace;font-size:.72rem">${esc(a.meta || '')}</td>
      </tr>`).join('')}</tbody></table>` : '<div class="dash-empty">No activity recorded yet.</div>'}
  </div></div>`;
}
