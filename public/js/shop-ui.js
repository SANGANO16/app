// public/js/shop-ui.js — storefront chrome: header, nav, search, cart drawer, footer
import {
  h, $, $$, esc, icons, money, api, store, auth, toast, debounce, labelize,
} from './core.js';

let settingsCache = null;
export async function getSettings() {
  if (settingsCache) return settingsCache;
  settingsCache = await api.get('/catalog/settings');
  return settingsCache;
}

const MAXTYPES = [
  ['Plain Mattress', '/shop/mattress/plain-foam'],
  ['Lala Salama', '/shop/mattress/lala-salama'],
  ['Sweet Dreams', '/shop/mattress/sweet-dreams'],
  ['Prestige Quilted', '/shop/mattress/prestige-quilted'],
  ['Five Star Spring', '/shop/mattress/five-star-spring'],
  ['Ortho-Medic', '/shop/mattress/ortho-medic'],
];

export function header() {
  const el = h('div', {});
  el.innerHTML = `
    <div class="announce">
      <span>Free delivery in Kigali on orders over <b>100,000 Rwf</b></span>
      <span>·</span>
      <span>200-night mattress trial</span>
      <span>·</span>
      <span>Call <b>+250 790 702 734</b></span>
    </div>
    <header class="site-header">
      <div class="wrap">
        <div class="header-main">
          <button class="icon-btn mobile-toggle" id="navToggle" aria-label="Open menu" aria-expanded="false">${icons.menu}</button>
          <a href="/" class="logo" data-link aria-label="MTR Trading home">
            <img src="/media/logo/MTR LOGO.png" alt="MTR Trading Ltd" width="64" height="38">
            <span class="logo-text"><strong>MTR TRADING</strong><small>Mattress store</small></span>
          </a>
          <div class="search-shell">
            ${icons.search}
            <input type="search" id="globalSearch" placeholder="Mukiriya mwiza urifuza icyi? Search mattresses, pillows…" autocomplete="off" aria-label="Search products">
            <div class="search-suggest" id="searchSuggest"></div>
          </div>
          <div class="header-actions">
            <a href="/account" class="icon-btn" data-link id="accountBtn" aria-label="Account">
              ${icons.user}<span class="label">Account</span>
            </a>
            <a href="/track" class="icon-btn" data-link aria-label="Track order">
              ${icons.box}<span class="label">Track</span>
            </a>
            <button class="icon-btn" id="cartBtn" aria-label="Open cart">
              ${icons.cart}<span class="label">Cart</span>
              <span class="cart-count" id="cartCount" data-empty="1">0</span>
            </button>
          </div>
        </div>
      </div>
      <div class="header-nav" id="mainNav">
        <div class="wrap">
          <ul>
            <li class="has-dropdown">
              <a href="/shop?category=mattress" data-link class="nav-link">Ubwoko bwa matera ${icons.chevron.replace('width="20" height="20"', 'width="14" height="14"')}</a>
              <div class="dropdown">
                ${MAXTYPES.map(([n, href]) => `<a href="${href}" data-link>${n}</a>`).join('')}
                <a href="/shop?category=mattress" data-link style="border-top:1px solid var(--line-2);margin-top:6px;padding-top:10px;font-weight:500;color:var(--navy)">All mattresses →</a>
              </div>
            </li>
            <li><a href="/shop?category=covers" data-link class="nav-link">Imyenda ya matera</a></li>
            <li><a href="/shop?category=pillows" data-link class="nav-link">Imisego</a></li>
            <li><a href="/shop" data-link class="nav-link">Ibicuruzwa Byose</a></li>
            <li class="has-dropdown">
              <a href="/faq" data-link class="nav-link">Ubufasha ${icons.chevron.replace('width="20" height="20"', 'width="14" height="14"')}</a>
              <div class="dropdown">
                <a href="/quality-guide" data-link>Uko Wamenya Quality</a>
                <a href="/warranty" data-link>Warranty Dutanga</a>
                <a href="/faq" data-link>Ibibazo Bikunzwe Kwibaza</a>
                <a href="/track" data-link>Gukurikirana commande</a>
              </div>
            </li>
            <li><a href="/about" data-link class="nav-link">Aho mwadusanga</a></li>
          </ul>
        </div>
      </div>
    </header>`;
  return el;
}

export function bindHeader(root) {
  // mobile nav
  const navToggle = $('#navToggle', root);
  const nav = $('#mainNav', root);
  navToggle?.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(open));
  });
  $$('.has-dropdown > .nav-link', root).forEach((link) => {
    link.addEventListener('click', (e) => {
      if (window.matchMedia('(max-width: 900px)').matches) {
        e.preventDefault();
        link.parentElement.classList.toggle('open');
      }
    });
  });

  // search with suggestions
  const input = $('#globalSearch', root);
  const box = $('#searchSuggest', root);
  const run = debounce(async () => {
    const q = input.value.trim();
    if (q.length < 2) { box.classList.remove('open'); return; }
    try {
      const { items } = await api.get(`/catalog/products?q=${encodeURIComponent(q)}&limit=5`);
      box.innerHTML = items.length
        ? items.map((p) => `<a href="/product/${esc(p.slug)}" data-link>
             <img src="/${esc(p.image)}" alt="" loading="lazy">
             <span><strong>${esc(p.name)}</strong><span>From ${money(p.min_price)} · ${esc(p.category_slug.replace(/-/g, ' '))}</span></span>
           </a>`).join('') + `<a href="/shop?q=${encodeURIComponent(q)}" data-link style="justify-content:center;font-size:.8rem;color:var(--navy);border-top:1px solid var(--line-2)">See all results</a>`
        : `<div class="search-empty">No products match “${esc(q)}”.</div>`;
      box.classList.add('open');
    } catch { box.classList.remove('open'); }
  }, 220);
  input?.addEventListener('input', run);
  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      window.location.href = `/shop?q=${encodeURIComponent(input.value.trim())}`;
    }
    if (e.key === 'Escape') box.classList.remove('open');
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-shell')) box?.classList.remove('open');
  });

  // cart badge
  const badge = $('#cartCount', root);
  const sync = () => {
    const c = store.count;
    badge.textContent = c;
    badge.dataset.empty = c === 0 ? '1' : '0';
  };
  store.subscribe(sync);
  sync();

  $('#cartBtn', root)?.addEventListener('click', () => openCart());

  // account label
  if (auth.user) {
    const btn = $('#accountBtn', root);
    btn.querySelector('.label').textContent = auth.user.name.split(' ')[0];
    if (auth.user.role !== 'client') {
      const staffLink = h('a', {
        href: auth.user.role === 'admin' ? '/admin' : '/sales',
        class: 'icon-btn',
        html: `${icons.chart}<span class="label">Dashboard</span>`,
      });
      $('.header-actions', root).insertBefore(staffLink, btn);
    }
  }
}

// ------------------------------------------------------------------ cart drawer
let drawerEl;
let scrimEl;

export function mountCartDrawer() {
  scrimEl = h('div', { class: 'scrim', id: 'scrim' });
  drawerEl = h('aside', { class: 'drawer', id: 'cartDrawer', 'aria-label': 'Shopping cart', role: 'dialog', 'aria-modal': 'true' });
  document.body.append(scrimEl, drawerEl);
  scrimEl.addEventListener('click', closeCart);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCart(); });
  store.subscribe(() => { if (drawerEl.classList.contains('open')) renderCart(); });
}

export async function openCart() {
  drawerEl.classList.add('open');
  scrimEl.classList.add('open');
  document.body.style.overflow = 'hidden';
  await renderCart();
}
export function closeCart() {
  drawerEl?.classList.remove('open');
  scrimEl?.classList.remove('open');
  document.body.style.overflow = '';
}

async function renderCart() {
  const lines = store.lines;
  if (!lines.length) {
    drawerEl.innerHTML = `
      <div class="drawer-head"><h3>Your cart</h3>
        <button class="icon-btn" onclick="document.getElementById('scrim').click()" aria-label="Close">${icons.x}</button>
      </div>
      <div class="drawer-body empty-state">
        ${icons.bed}
        <h4>Your cart is empty</h4>
        <p>Add a mattress, a cover or a pillow to get started.</p>
        <a href="/shop" data-link class="btn btn-primary" style="margin-top:18px" id="cartShopBtn">Browse products</a>
      </div>`;
    $('#cartShopBtn', drawerEl)?.addEventListener('click', closeCart);
    return;
  }

  drawerEl.innerHTML = `<div class="drawer-head"><h3>Your cart (<span id="cartLineCount">${store.count}</span>)</h3>
    <button class="icon-btn" onclick="document.getElementById('scrim').click()" aria-label="Close cart">${icons.x}</button></div>
    <div class="drawer-body" id="cartBody"><div class="loading-block"><span class="spinner"></span>Loading prices…</div></div>
    <div class="drawer-foot" id="cartFoot"></div>`;

  let quote;
  try {
    quote = await api.post('/shop/cart/quote', { items: lines });
  } catch (err) {
    $('#cartBody', drawerEl).innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
    return;
  }

  const body = $('#cartBody', drawerEl);
  body.innerHTML = lines.map((line) => {
    const q = quote.lines.find((l) => l.id === line.variantId);
    if (!q) return '';
    return `<div class="cart-line">
      <img src="/${esc(q.image)}" alt="">
      <div class="cart-line-body">
        <strong>${esc(q.product_name)}</strong>
        <small>${esc(q.label)}</small>
        <div class="cart-line-foot">
          <div class="qty">
            <button data-dec="${q.id}" aria-label="Decrease quantity">−</button>
            <span>${q.qty}</span>
            <button data-inc="${q.id}" aria-label="Increase quantity" ${q.qty >= 20 ? 'disabled' : ''}>+</button>
          </div>
          <strong style="font-size:.86rem">${money(q.lineTotal)}</strong>
        </div>
        ${q.inStock ? '' : `<div style="font-size:.72rem;color:var(--red);margin-top:4px">Only ${q.available} left — quantity will be adjusted</div>`}
        <button class="cart-remove" data-remove="${q.id}">Remove</button>
      </div>
    </div>`;
  }).join('');

  const foot = $('#cartFoot', drawerEl);
  foot.innerHTML = `
    <div class="totals-row"><span>Subtotal</span><span>${money(quote.subtotal)}</span></div>
    <div class="totals-row"><span>Delivery (estimate)</span><span>${quote.deliveryFee ? money(quote.deliveryFee) : 'Free'}</span></div>
    <div class="totals-row grand"><span>Total</span><span>${money(quote.total)}</span></div>
    <p class="form-note" style="margin:8px 0 14px">A ${money(5000)} deposit confirms your order — deducted from the total.</p>
    <a href="/checkout" data-link class="btn btn-primary btn-block" id="goCheckout">Checkout · ${money(quote.total)}</a>
    <button class="btn btn-quiet btn-block" style="margin-top:6px" id="keepShopping">Continue shopping</button>`;

  $$('[data-inc]', body).forEach((b) => b.addEventListener('click', () => {
    store.setQty(b.dataset.inc, (lines.find((l) => l.variantId === Number(b.dataset.inc))?.qty || 0) + 1);
  }));
  $$('[data-dec]', body).forEach((b) => b.addEventListener('click', () => {
    store.setQty(b.dataset.dec, (lines.find((l) => l.variantId === Number(b.dataset.dec))?.qty || 0) - 1);
  }));
  $$('[data-remove]', body).forEach((b) => b.addEventListener('click', () => {
    store.remove(b.dataset.remove);
    toast('Removed from cart');
  }));
  $('#goCheckout', foot)?.addEventListener('click', closeCart);
  $('#keepShopping', foot)?.addEventListener('click', closeCart);
}

// ------------------------------------------------------------------ footer
/**
 * Returns an element (not a string) so it can be handed straight to
 * replaceChildren() — passing markup to that method renders it as literal text.
 */
export function footer(s = {}) {
  const store_ = s.store || {};
  const el = h('div', {});
  el.innerHTML = `
  <footer class="site-footer">
    <div class="wrap">
      <div class="footer-top">
        <div class="footer-brand">
          <img src="/media/logo/MTR LOGO.png" alt="MTR Trading Ltd">
          <p>${esc(store_.tagline || 'The money-saving mattress store')}. Mattresses, pillows, beds and toppers made in Rwanda, delivered countrywide.</p>
          <div class="socials">
            <a href="#" aria-label="Instagram">${icons.instagram}</a>
            <a href="#" aria-label="Facebook">${icons.facebook}</a>
            <a href="#" aria-label="X">${icons.x}</a>
            <a href="https://wa.me/${esc(store_.whatsapp || '250790702734')}" aria-label="WhatsApp" target="_blank" rel="noopener">${icons.whatsapp}</a>
          </div>
        </div>
        <div class="footer-col">
          <h4>Shop</h4>
          <a href="/shop?category=mattress" data-link>Mattresses</a>
          <a href="/shop?category=covers" data-link>Mattress covers</a>
          <a href="/shop?category=pillows" data-link>Imisego / Pillows</a>
          <a href="/shop?category=accessories" data-link>Toppers & accessories</a>
        </div>
        <div class="footer-col">
          <h4>Support</h4>
          <a href="/track" data-link>Track your order</a>
          <a href="/warranty" data-link>Warranty</a>
          <a href="/faq" data-link>FAQ</a>
          <a href="/quality-guide" data-link>Quality guide</a>
        </div>
        <div class="footer-col">
          <h4>Company</h4>
          <a href="/about" data-link>About MTR</a>
          <a href="/about#contact" data-link>Contact us</a>
          <a href="/login" data-link>Staff sign-in</a>
          <a href="tel:${esc(String(store_.phone || '').replace(/\s/g, ''))}">${esc(store_.phone || '+250 790 702 734')}</a>
        </div>
      </div>
      <div class="footer-bottom">
        <p>© ${new Date().getFullYear()} ${esc(store_.name || 'MTR Trading Ltd')}. All rights reserved.</p>
        <p>${esc(store_.address || 'Nyabugogo, Kigali, Rwanda')} · MoMo & Airtel Money accepted</p>
      </div>
    </div>
  </footer>`;
  return el;
}

/** Renders a product card linking to the PDP. */
export function productCard(p) {
  const badgeClass = /premium|luxury/i.test(p.badge || '') ? 'premium' : /popular|best seller/i.test(p.badge || '') ? 'hot' : '';
  const feats = (p.features || []).slice(0, 2).map((f) => `<li>${esc(f)}</li>`).join('');
  const priceLabel = p.min_price === p.max_price ? money(p.min_price) : `From ${money(p.min_price)}`;
  return `<div class="card fade-in">
    <a href="/product/${esc(p.slug)}" data-link class="card-media">
      <img src="/${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">
      ${p.badge ? `<span class="card-badge ${badgeClass}">${esc(p.badge)}</span>` : ''}
    </a>
    <div class="card-body">
      <div class="card-cat">${esc(p.category_slug.replace(/-/g, ' '))}</div>
      <a href="/product/${esc(p.slug)}" data-link class="card-title">${esc(p.name)}</a>
      <ul class="card-feats">${feats}</ul>
      <div class="card-foot">
        <div>
          <div class="price">${priceLabel}<small>${p.stockTotal > 0 ? `${p.stockTotal} in stock` : 'Out of stock'}</small></div>
        </div>
        <a href="/product/${esc(p.slug)}" data-link class="card-add" aria-label="Choose options for ${esc(p.name)}">${icons.plus}</a>
      </div>
    </div>
  </div>`;
}

export function variantBadge(v) {
  return `<span class="pill ${v.stock === 0 ? 'cancelled' : v.stock <= 5 ? 'pending' : 'delivered'}">${
    v.stock === 0 ? 'Out of stock' : v.stock <= 5 ? `Only ${v.stock} left` : 'In stock'
  }</span>`;
}

export { labelize };
