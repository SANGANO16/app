// public/js/storefront.js — every public page of the MTR shop
import {
  h, $, $$, esc, icons, money, num, api, store, auth, toast, debounce, fmtDate, labelize, starRow,
} from './core.js';
import { getSettings, productCard, variantBadge, openCart } from './shop-ui.js';

const app = () => $('#app');

function setTitle(t) { document.title = `${t} · MTR Trading Ltd`; }

// ==================================================================== HOME
export async function Home() {
  setTitle('Mattresses, pillows & beds in Rwanda');
  const [settings, featured, categories, newest] = await Promise.all([
    getSettings(),
    api.get('/catalog/products?featured=1&limit=8&sort=recommended'),
    api.get('/catalog/categories'),
    api.get('/catalog/products?sort=newest&limit=8'),
  ]);
  const s = settings.commerce || {};
  app().innerHTML = `
  <section class="hero">
    <img class="hero-bg" src="/media/mattress/banner.png" alt="">
    <div class="wrap">
      <div class="hero-inner">
        <span class="hero-eyebrow">Made in Rwanda · Since the 1990s</span>
        <h1>Uhahe <span>ku cyiranguzo</span>, rara neza buri joro.</h1>
        <p>MTR Trading brings Dodoma-quality mattresses, covers, toppers and pillows straight from our Nyabugogo workshop to your bedroom — at the lowest prices in Kigali.</p>
        <div class="hero-actions">
          <a href="/shop" data-link class="btn btn-green">Tumiza nonaha ${icons.arrow}</a>
          <a href="/shop?category=mattress" data-link class="btn btn-ghost" style="background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.3);color:#fff">Browse mattresses</a>
        </div>
        <div class="hero-stats">
          <div><strong>34</strong><span>product lines</span></div>
          <div><strong>260+</strong><span>sizes in stock</span></div>
          <div><strong>200</strong><span>night trial</span></div>
          <div><strong>1–3</strong><span>days delivery</span></div>
        </div>
      </div>
    </div>
  </section>

  <div class="promo-strip">
    <div class="promo">${icons.truck}<div><strong>Free delivery in Kigali</strong><span>On every order above ${money(s.freeDeliveryOver || 100000)}</span></div></div>
    <div class="promo">${icons.shield}<div><strong>${s.depositAmount ? money(s.depositAmount) : '5,000 Rwf'} deposit</strong><span>Reserves your mattress, deducted from the total</span></div></div>
    <div class="promo">${icons.wallet}<div><strong>MoMo & Airtel Money</strong><span>Pay on delivery or by mobile money</span></div></div>
    <div class="promo">${icons.phone}<div><strong>Talk to a human</strong><span>+250 790 702 734 · 8am–6pm</span></div></div>
  </div>

  <section class="block">
    <div class="wrap">
      <div class="block-head">
        <div><h2>Shop by category</h2><p>Everything for a better night, from the frame up.</p></div>
        <a href="/shop" data-link class="link">All products ${icons.arrow}</a>
      </div>
      <div class="cat-grid">
        ${categories.map((c, i) => `
          <a href="/shop?category=${esc(c.slug)}" data-link class="cat-tile ${i === 0 ? 'wide' : ''}">
            <img src="/${esc(c.image)}" alt="${esc(c.name)}" loading="lazy">
            <div class="cat-tile-body">
              <strong>${esc(c.name)}</strong>
              <span>${esc(c.name_rw || '')} · ${c.productCount} products</span>
            </div>
          </a>`).join('')}
      </div>
    </div>
  </section>

  <section class="block" style="background:var(--canvas)">
    <div class="wrap">
      <div class="block-head">
        <div><h2>Ibicuruzwa by'ibanze</h2><p>The mattresses our customers buy most.</p></div>
        <a href="/shop?category=mattress" data-link class="link">All mattresses ${icons.arrow}</a>
      </div>
      <div class="product-grid">
        ${featured.items.slice(0, 4).map(productCard).join('')}
      </div>
    </div>
  </section>

  <section class="block">
    <div class="wrap">
      <div class="undermat" style="display:grid;grid-template-columns:1fr 1fr;gap:36px;align-items:center;padding:0">
        <div>
          <h2 style="font-size:clamp(1.6rem,3vw,2.3rem);font-weight:600;line-height:1.2">The <span style="color:var(--navy)">money-saving</span><br>mattress store</h2>
          <p style="color:var(--ink-2);margin-top:14px;font-size:.94rem;max-width:460px">MTR mattresses, pillows, beds and toppers come in a range of prices, styles and comfort levels to suit everyone. Every mattress carries a written warranty and is delivered by our own team.</p>
          <div style="display:flex;gap:10px;margin-top:22px;flex-wrap:wrap">
            <a href="/shop?category=mattress&size=queen" data-link class="chip">Queen size</a>
            <a href="/shop?category=mattress&size=king" data-link class="chip">King size</a>
            <a href="/shop?max=50000" data-link class="chip">Under 50,000 Rwf</a>
            <a href="/shop?category=pillows" data-link class="chip">Imisego</a>
          </div>
        </div>
        <img src="/media/mattress/Sleepshaper_Mattress_Roomset_2.webp" alt="Bedroom with an MTR mattress" style="border-radius:18px;aspect-ratio:4/3;object-fit:cover" loading="lazy">
      </div>
    </div>
  </section>

  <section class="block tight" style="background:var(--canvas)">
    <div class="wrap">
      <div class="block-head"><div><h2>Browse every size</h2><p>Single · Double · Queen · King — seven thicknesses from 8 cm to 30 cm.</p></div></div>
      <div class="gura" style="display:grid;grid-template-columns:1fr 1fr;gap:22px">
        <div class="panel">
          <h3>Gura ugendeye ku bunini</h3>
          <div class="chip-row">
            ${['single', 'double', 'queen', 'king'].map((sz) => `<a href="/shop?category=mattress&size=${sz}" data-link class="chip">${labelize(sz)}</a>`).join('')}
          </div>
        </div>
        <div class="panel">
          <h3>Gura ugendeye ku bushobozi</h3>
          <div class="chip-row">
            <a href="/shop?category=mattress" data-link class="chip">Izivamo umwenda</a>
            <a href="/shop?q=plain" data-link class="chip">Izitavamo umwenda</a>
            <a href="/shop?sort=price_asc" data-link class="chip">Byose ku giciro gito</a>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="block">
    <div class="wrap">
      <div class="block-head">
        <div><h2>New & recommended</h2><p>Fresh arrivals from the workshop.</p></div>
        <a href="/shop?sort=newest" data-link class="link">See what's new ${icons.arrow}</a>
      </div>
      <div class="product-grid">
        ${newest.items.slice(0, 4).map(productCard).join('')}
      </div>
    </div>
  </section>

  <section class="block" style="background:var(--navy-deep);color:#fff">
    <div class="wrap" style="display:grid;grid-template-columns:1.2fr 1fr;gap:40px;align-items:center">
      <div>
        <h2 style="font-size:clamp(1.5rem,2.8vw,2.1rem);font-weight:600;line-height:1.25">Matera za Dodoma quality, produced in Rwanda.</h2>
        <p style="opacity:.8;margin-top:14px;font-size:.93rem">Dodoma mattresses, produced by Matelas Dodoma, are a staple of East African bedding — known for durable “Made in Rwanda” craftsmanship since the early 1990s. From the budget-friendly Lala Salama foam range to the luxurious Five Star Spring pocket-spring series, every MTR mattress is built for the way Rwandans actually sleep.</p>
        <a href="/quality-guide" data-link class="btn btn-green" style="margin-top:24px">Read the quality guide ${icons.arrow}</a>
      </div>
      <img src="/media/mattress/bedset.jpg" alt="Complete bed set" style="border-radius:18px;aspect-ratio:4/3;object-fit:cover" loading="lazy">
    </div>
  </section>`;

  // featured add-to-cart quick action is handled on product page; nothing else to bind
}

// ==================================================================== SHOP
export async function Shop({ query = {}, params = {} }) {
  // Deep links such as /shop/mattress/sweet-dreams fall back to path segments.
  const pathCat = params.category || '';
  const pathType = params.type || '';
  const categories = await api.get('/catalog/categories');
  const facets = await api.get('/catalog/facets');
  const state = {
    category: query.category || pathCat,
    type: query.type || pathType,
    q: query.q || '',
    size: query.size || '',
    min: query.min || '',
    max: query.max || '',
    sort: query.sort || 'recommended',
    page: Number(query.page) || 1,
    inStock: query.inStock === '1',
  };
  setTitle(state.type ? labelize(state.type) : state.category ? labelize(state.category) : 'All products');

  const activeGroup = categories.find((c) => c.slug === state.category);
  const activeType = activeGroup?.children?.find((t) => t.slug === state.type)
    || categories.flatMap((c) => c.children || []).find((t) => t.slug === state.type);
  if (!state.category && activeType) state.category = activeType.parent_slug || '';
  const heading = activeType?.name || activeGroup?.name || 'Ibicuruzwa byose';
  const crumb = [state.category ? activeGroup?.name : null, activeType?.name].filter(Boolean).join(' / ');
  app().innerHTML = `
    <div class="wrap">
      <div class="page-head">
        <nav class="breadcrumb"><a href="/" data-link>Home</a><span>/</span><a href="/shop" data-link>Shop</a>${crumb ? `<span>/</span><span>${esc(crumb)}</span>` : ''}</nav>
        <h1>${esc(heading)} ${activeGroup || activeType ? `<span style="font-size:.9rem;color:var(--ink-3);font-weight:400">${esc(activeType?.name_rw || activeGroup?.name_rw || '')}</span>` : ''}</h1>
        <p>${state.q ? `Results for “${esc(state.q)}”` : 'Every mattress, cover, topper and pillow we carry — filter by size, price or type.'}</p>
      </div>
      <div class="shop-layout">
        <aside class="filters" id="filters">
          <div class="filter-group">
            <h4>Category</h4>
            <div class="chip-row">
              <button class="chip ${!state.category ? 'active' : ''}" data-cat="">All</button>
              ${categories.map((c) => `<button class="chip ${state.category === c.slug ? 'active' : ''}" data-cat="${esc(c.slug)}">${esc(c.name)}</button>`).join('')}
            </div>
          </div>
          ${(activeGroup?.children?.length ? activeGroup : categories.find((c) => c.children?.length)) ? `
          <div class="filter-group">
            <h4>Mattress type</h4>
            <div class="chip-row">
              <button class="chip ${!state.type ? 'active' : ''}" data-type="">All types</button>
              ${((activeGroup?.children?.length ? activeGroup : categories.find((c) => c.children?.length)).children)
                .map((t) => `<button class="chip ${state.type === t.slug ? 'active' : ''}" data-type="${esc(t.slug)}">${esc(t.name)}</button>`).join('')}
            </div>
          </div>` : ''}
          <div class="filter-group">
            <h4>Size</h4>
            <div class="chip-row">
              ${facets.sizes.map((s) => `<button class="chip ${state.size === s ? 'active' : ''}" data-size="${esc(s)}">${labelize(s)}</button>`).join('')}
            </div>
          </div>
          <div class="filter-group">
            <h4>Price (Rwf)</h4>
            <div class="range-row">
              <input type="number" id="minPrice" placeholder="Min" value="${esc(state.min)}" min="0" step="1000" aria-label="Minimum price">
              <span style="color:var(--ink-3)">–</span>
              <input type="number" id="maxPrice" placeholder="Max" value="${esc(state.max)}" min="0" step="1000" aria-label="Maximum price">
            </div>
            <div class="chip-row" style="margin-top:10px">
              <button class="chip" data-range="50000">Under 50k</button>
              <button class="chip" data-range="50000-100000">50k–100k</button>
              <button class="chip" data-range="100000-200000">100k–200k</button>
              <button class="chip" data-range="200000-">200k+</button>
            </div>
            <button class="btn btn-ghost btn-sm btn-block" id="applyRange" style="margin-top:10px">Apply range</button>
          </div>
          <div class="filter-group">
            <label class="check-row"><input type="checkbox" id="inStockOnly" ${state.inStock ? 'checked' : ''}> In stock only</label>
            <button class="btn btn-quiet btn-sm" id="clearFilters" style="margin-top:8px">Clear all filters</button>
          </div>
        </aside>
        <div>
          <div class="shop-toolbar">
            <p id="resultCount">Loading…</p>
            <div style="display:flex;gap:10px;align-items:center">
              <label for="sortBy" class="sr-only">Sort by</label>
              <select id="sortBy">
                <option value="recommended" ${state.sort === 'recommended' ? 'selected' : ''}>Recommended</option>
                <option value="price_asc" ${state.sort === 'price_asc' ? 'selected' : ''}>Price: low to high</option>
                <option value="price_desc" ${state.sort === 'price_desc' ? 'selected' : ''}>Price: high to low</option>
                <option value="rating" ${state.sort === 'rating' ? 'selected' : ''}>Best rated</option>
                <option value="newest" ${state.sort === 'newest' ? 'selected' : ''}>Newest</option>
                <option value="name" ${state.sort === 'name' ? 'selected' : ''}>Name A–Z</option>
              </select>
            </div>
          </div>
          <div id="shopResults"><div class="loading-block"><span class="spinner"></span>Loading products…</div></div>
          <div class="pagination" id="pager"></div>
        </div>
      </div>
    </div>`;

  /** Keeps the address bar in sync; returns the current query object. */
  const syncURL = () => {
    const p = new URLSearchParams();
    Object.entries(state).forEach(([k, v]) => {
      if (!v || v === 'recommended' || v === false) return;
      p.set(k, k === 'inStock' ? '1' : v);
    });
    const qs = p.toString();
    window.history.replaceState({}, '', `/shop${qs ? `?${qs}` : ''}`);
    return Object.fromEntries(p.entries());
  };

  const load = async () => {
    const params = new URLSearchParams();
    params.set('limit', '12');
    params.set('page', String(state.page));
    params.set('sort', state.sort);
    if (state.category) params.set('category', state.category);
    if (state.type) params.set('type', state.type);
    if (state.q) params.set('q', state.q);
    if (state.size) params.set('size', state.size);
    if (state.min) params.set('min', state.min);
    if (state.max) params.set('max', state.max);
    if (state.inStock) params.set('inStock', '1');
    const res = await api.get(`/catalog/products?${params}`);
    $('#resultCount').textContent = `${num(res.total)} product${res.total === 1 ? '' : 's'}${state.q ? ` for “${state.q}”` : ''}`;
    $('#shopResults').innerHTML = res.items.length
      ? `<div class="product-grid">${res.items.map(productCard).join('')}</div>`
      : `<div class="empty-state">${icons.search}<h4>No products found</h4><p>Try widening your price range or clearing a filter.</p></div>`;
    const pager = $('#pager');
    pager.innerHTML = res.pages > 1
      ? `${Array.from({ length: res.pages }, (_, i) => `<button data-page="${i + 1}" class="${res.page === i + 1 ? 'active' : ''}">${i + 1}</button>`).join('')}`
      : '';
    $$('[data-page]', pager).forEach((b) => b.addEventListener('click', () => {
      state.page = Number(b.dataset.page); syncURL(); load(); window.scrollTo({ top: 180, behavior: 'smooth' });
    }));
  };

  $$('[data-cat]').forEach((b) => b.addEventListener('click', () => {
    state.category = b.dataset.cat; state.type = ''; state.page = 1;
    // re-render so the type filter appears/disappears
    Shop({ query: syncURL(), params: {} });
  }));
  $$('[data-type]').forEach((b) => b.addEventListener('click', () => {
    state.type = b.dataset.type; state.page = 1;
    $$('[data-type]').forEach((x) => x.classList.toggle('active', x === b));
    syncURL(); load();
  }));
  $$('[data-size]').forEach((b) => b.addEventListener('click', () => {
    state.size = state.size === b.dataset.size ? '' : b.dataset.size; state.page = 1;
    $$('[data-size]').forEach((x) => x.classList.toggle('active', x.dataset.size === state.size));
    syncURL(); load();
  }));
  $$('[data-range]').forEach((b) => b.addEventListener('click', () => {
    const [lo, hi] = b.dataset.range.split('-');
    state.min = lo || ''; state.max = hi || ''; state.page = 1;
    $('#minPrice').value = state.min; $('#maxPrice').value = state.max;
    syncURL(); load();
  }));
  $('#applyRange').addEventListener('click', () => {
    state.min = $('#minPrice').value; state.max = $('#maxPrice').value; state.page = 1; syncURL(); load();
  });
  $('#inStockOnly').addEventListener('change', (e) => { state.inStock = e.target.checked; state.page = 1; syncURL(); load(); });
  $('#sortBy').addEventListener('change', (e) => { state.sort = e.target.value; state.page = 1; syncURL(); load(); });
  $('#clearFilters').addEventListener('click', () => {
    window.history.replaceState({}, '', '/shop');
    Shop({ query: {} });
  });
  await load();
}

// ==================================================================== PRODUCT
export async function Product({ params }) {
  const data = await api.get(`/catalog/products/${params.slug}`);
  const { product, variants, reviews, related, category } = data;
  setTitle(product.name);

  // group variants by size band
  const bands = [];
  for (const v of variants) {
    let band = bands.find((b) => b.label === v.size_label);
    if (!band) { band = { label: v.size_label, size: v.size, items: [] }; bands.push(band); }
    band.items.push(v);
  }
  const gallery = [product.image, ...(product.gallery || [])].filter((v, i, a) => a.indexOf(v) === i);

  app().innerHTML = `
  <div class="wrap">
    <nav class="breadcrumb" style="margin-top:22px">
      <a href="/" data-link>Home</a><span>/</span>
      <a href="/shop" data-link>Shop</a><span>/</span>
      <a href="/shop?category=${esc(product.category_slug)}" data-link>${esc(category?.name || '')}</a><span>/</span>
      <span>${esc(product.name)}</span>
    </nav>
    <div class="pdp">
      <div class="pdp-gallery">
        <div class="pdp-main"><img id="mainImage" src="/${esc(gallery[0])}" alt="${esc(product.name)}"></div>
        ${gallery.length > 1 ? `<div class="pdp-thumbs">${gallery.map((g, i) => `<button class="${i === 0 ? 'active' : ''}" data-img="/${esc(g)}"><img src="/${esc(g)}" alt=""></button>`).join('')}</div>` : ''}
      </div>
      <div class="pdp-info">
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
          ${product.badge ? `<span class="card-badge" style="position:static">${esc(product.badge)}</span>` : ''}
          ${product.review_count ? `<span style="font-size:.8rem;color:var(--ink-3)">${starRow(product.rating, product.review_count)}</span>` : ''}
        </div>
        <h1>${esc(product.name)}</h1>
        <p class="pdp-sub">${esc(product.name_rw)} · SKU ${esc(product.sku)}</p>
        <div class="pdp-price-row">
          <span class="pdp-price" id="priceLabel">${money(variants[0]?.price || product.min_price)}</span>
          <span style="font-size:.8rem;color:var(--ink-3)" id="priceNote">incl. VAT</span>
        </div>
        <p class="pdp-desc">${esc(product.short_desc || '')}</p>

        <div class="variant-block">
          <h4>Size</h4>
          <div class="size-grid" id="sizeGrid">
            ${bands.map((b) => {
              const available = b.items.some((i) => i.stock > 0);
              return `<button class="size-opt ${b === bands[0] ? 'active' : ''}" data-band="${esc(b.label)}" ${available ? '' : 'disabled'}>
                ${esc(b.label)}<small>${available ? `from ${money(Math.min(...b.items.map((i) => i.price)))}` : 'out of stock'}</small>
              </button>`;
            }).join('')}
          </div>
        </div>

        <div class="variant-block">
          <h4>Thickness / dimensions</h4>
          <div class="dim-grid" id="dimGrid"></div>
        </div>

        <div class="stock-line" id="stockLine"></div>

        <div class="buy-row">
          <div class="qty">
            <button id="qtyMinus" aria-label="Decrease quantity">−</button>
            <span id="qtyValue">1</span>
            <button id="qtyPlus" aria-label="Increase quantity">+</button>
          </div>
          <button class="btn btn-primary" id="addToCart">${icons.cart} Yitumize nonaha</button>
        </div>
        <div class="trust-row">
          <div>${icons.truck} Free Kigali delivery over 100k</div>
          <div>${icons.shield} 1-year warranty</div>
          <div>${icons.refresh} 200-night trial</div>
        </div>

        <div class="tabs" role="tablist">
          <button class="tab active" data-tab="details">Details</button>
          <button class="tab" data-tab="specs">Specifications</button>
          <button class="tab" data-tab="reviews">Reviews (${reviews.length})</button>
        </div>
        <div id="tabBody"></div>
      </div>
    </div>

    ${related.length ? `<section class="block" style="padding-top:10px">
      <div class="block-head"><div><h2>You may also like</h2></div></div>
      <div class="product-grid">${related.map(productCard).join('')}</div>
    </section>` : ''}
  </div>`;

  let selectedBand = bands[0];
  let selectedVariant = selectedBand?.items[0];
  let qty = 1;

  const renderDims = () => {
    $('#dimGrid').innerHTML = selectedBand.items.map((v) => `
      <button class="dim-opt ${v.id === selectedVariant?.id ? 'active' : ''}" data-variant="${v.id}" ${v.stock === 0 ? 'disabled' : ''} title="${esc(v.dimensions || '')}">
        ${esc((v.dimensions || v.label).replace(' cm', ''))}
      </button>`).join('');
    $$('[data-variant]').forEach((b) => b.addEventListener('click', () => {
      selectedVariant = selectedBand.items.find((v) => v.id === Number(b.dataset.variant));
      renderDims(); renderPrice();
    }));
  };

  const renderPrice = () => {
    if (!selectedVariant) return;
    $('#priceLabel').textContent = money(selectedVariant.price);
    const stock = selectedVariant.stock;
    $('#stockLine').innerHTML = `<span class="dot ${stock === 0 ? 'out' : stock <= 5 ? 'warn' : ''}"></span>
      ${stock === 0 ? 'Out of stock — call us to reserve the next batch'
        : stock <= 5 ? `Only ${stock} left in stock` : `${stock} in stock, ready to deliver`}`;
    $('#qtyValue').textContent = qty;
    const addBtn = $('#addToCart');
    addBtn.disabled = stock === 0;
    addBtn.innerHTML = stock === 0 ? 'Out of stock' : `${icons.cart} Yitumize nonaha`;
    $$('.dim-opt').forEach((b) => b.classList.toggle('active', Number(b.dataset.variant) === selectedVariant.id));
  };

  $$('[data-band]').forEach((b) => b.addEventListener('click', () => {
    selectedBand = bands.find((x) => x.label === b.dataset.band);
    selectedVariant = selectedBand.items.find((v) => v.stock > 0) || selectedBand.items[0];
    qty = 1;
    $$('[data-band]').forEach((x) => x.classList.toggle('active', x === b));
    renderDims(); renderPrice();
  }));
  $$('[data-img]').forEach((b) => b.addEventListener('click', () => {
    $('#mainImage').src = b.dataset.img;
    $$('[data-img]').forEach((x) => x.classList.toggle('active', x === b));
  }));
  $('#qtyMinus').addEventListener('click', () => { qty = Math.max(1, qty - 1); renderPrice(); });
  $('#qtyPlus').addEventListener('click', () => { qty = Math.min(20, qty + 1); renderPrice(); });
  $('#addToCart').addEventListener('click', () => {
    if (!selectedVariant) return;
    const result = store.add({ variantId: selectedVariant.id, productSlug: product.slug }, qty);
    toast(`${product.name} ${result === 'added' ? 'added to cart' : 'quantity updated'}`, 'success');
    openCart();
  });

  const tabContent = {
    details: `<p style="color:var(--ink-2);font-size:.92rem">${esc(product.description || product.short_desc || '')}</p>`,
    specs: `<ul class="spec-list">${(product.features || []).map((f) => `<li>${esc(f)}</li>`).join('')}
      ${product.firmness ? `<li>Firmness: ${esc(product.firmness)}</li>` : ''}
      ${product.comfort ? `<li>Comfort: ${esc(product.comfort)}</li>` : ''}
      ${product.material ? `<li>Material: ${esc(product.material)}</li>` : ''}
      <li>${bands.length} size band${bands.length === 1 ? '' : 's'}, ${variants.length} variants</li>
    </ul>`,
    reviews: reviews.length
      ? `${reviews.map((r) => `<div class="review">
           <div class="review-head"><span class="avatar">${esc(r.customer_name.slice(0, 2).toUpperCase())}</span>
             <strong>${esc(r.customer_name)}</strong>
             <span style="margin-left:8px">${starRow(r.rating)}</span>
             <time>${fmtDate(r.created_at)}</time></div>
           <p>${esc(r.comment || '')}</p></div>`).join('')}
         <div style="margin-top:20px">
           <h4 style="font-size:.9rem;margin-bottom:10px">Leave a review</h4>
           <form id="reviewForm" class="form-grid">
             <div class="field"><label>Your name</label><input name="name" required maxlength="60"></div>
             <div class="field"><label>Rating</label><select name="rating"><option value="5">★★★★★ — Excellent</option><option value="4">★★★★ — Good</option><option value="3">★★★ — Average</option><option value="2">★★ — Poor</option><option value="1">★ — Bad</option></select></div>
             <div class="field full"><label>Comment</label><textarea name="comment" rows="3" maxlength="500"></textarea></div>
             <div class="field full"><button class="btn btn-ghost" type="submit">Submit review</button></div>
           </form>
         </div>`
      : `<div class="empty-state"><h4>No reviews yet</h4><p>Be the first to review ${esc(product.name)}.</p>
         <form id="reviewForm" class="form-grid" style="margin-top:20px;text-align:left">
           <div class="field"><label>Your name</label><input name="name" required maxlength="60"></div>
           <div class="field"><label>Rating</label><select name="rating"><option value="5">★★★★★</option><option value="4">★★★★</option><option value="3">★★★</option><option value="2">★★</option><option value="1">★</option></select></div>
           <div class="field full"><label>Comment</label><textarea name="comment" rows="3" maxlength="500"></textarea></div>
           <div class="field full"><button class="btn btn-ghost" type="submit">Submit review</button></div>
         </form></div>`,
  };

  const bindReview = () => {
    $('#reviewForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await api.post('/catalog/reviews', {
          productId: product.id,
          name: fd.get('name'),
          rating: Number(fd.get('rating')),
          comment: fd.get('comment'),
        });
        toast(res.message, 'success');
        e.target.reset();
      } catch (err) { toast(err.message, 'error'); }
    });
  };

  const showTab = (name) => {
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    $('#tabBody').innerHTML = tabContent[name];
    if (name === 'reviews') bindReview();
  };
  $$('.tab').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab)));

  renderDims();
  renderPrice();
  showTab('details');
}

// ==================================================================== CHECKOUT
export async function Checkout() {
  setTitle('Checkout');
  const settings = await getSettings();
  const user = auth.user;
  const deposit = settings.commerce?.depositAmount || 5000;

  if (!store.lines.length) {
    app().innerHTML = `<div class="page-narrow"><div class="empty-state" style="padding:90px 20px">
      ${icons.cart}<h4>Your cart is empty</h4><p>Add something to your cart before checking out.</p>
      <a href="/shop" data-link class="btn btn-primary" style="margin-top:18px">Browse the shop</a></div></div>`;
    return;
  }

  app().innerHTML = `
  <div class="wrap">
    <div class="page-head">
      <nav class="breadcrumb"><a href="/" data-link>Home</a><span>/</span><a href="/shop" data-link>Shop</a><span>/</span><span>Checkout</span></nav>
      <h1>Checkout</h1>
      <p>${user ? `Signed in as ${esc(user.name)}` : 'No account needed — order as a guest.'}</p>
    </div>
    <div class="checkout-grid">
      <form id="checkoutForm" novalidate>
        <div class="panel">
          <h3><span class="step">1</span> Delivery details</h3>
          <div id="checkoutError"></div>
          <div class="form-grid">
            <div class="field"><label for="cName">Full name <span class="req">*</span></label><input id="cName" name="name" required value="${esc(user?.name || '')}" autocomplete="name"></div>
            <div class="field"><label for="cPhone">Phone <span class="req">*</span></label><input id="cPhone" name="phone" required placeholder="0788 123 456" value="${esc(user?.phone || '')}" autocomplete="tel"><small>MoMo / Airtel number — we call before delivery</small></div>
            <div class="field"><label for="cEmail">Email</label><input id="cEmail" name="email" type="email" value="${esc(user?.email || '')}" autocomplete="email"><small>Receipt is sent here</small></div>
            <div class="field"><label for="cCity">City / district <span class="req">*</span></label>
              <select id="cCity" name="city" required>
                <option value="Kigali">Kigali</option><option value="Musanze">Musanze</option><option value="Huye">Huye</option>
                <option value="Rubavu">Rubavu</option><option value="Muhanga">Muhanga</option><option value="Rwamagana">Rwamagana</option>
                <option value="Nyagatare">Nyagatare</option><option value="Other">Other district</option>
              </select>
            </div>
            <div class="field full"><label for="cAddress">Address / landmark</label><input id="cAddress" name="address" placeholder="e.g. Kimironko, KG 11 Ave, house 24" autocomplete="street-address"></div>
            <div class="field full"><label for="cNote">Delivery note</label><textarea id="cNote" name="note" rows="2" placeholder="Anything we should know? Gate code, preferred time…"></textarea></div>
          </div>
        </div>

        <div class="panel">
          <h3><span class="step">2</span> Payment method</h3>
          <div class="chip-row" id="payMethods">
            <button type="button" class="chip active" data-method="momo">MTN MoMo</button>
            <button type="button" class="chip" data-method="airtel">Airtel Money</button>
            <button type="button" class="chip" data-method="cash">Cash on delivery</button>
            <button type="button" class="chip" data-method="bank">Bank transfer</button>
          </div>
          <div class="deposit-box" style="margin-top:18px">
            <strong>Reservation deposit · ${money(deposit)}</strong>
            <ul>
              <li>✓ Confirms your order and reserves your size</li>
              <li>✓ Deducted from the total you pay on delivery</li>
              <li>✓ Fully refundable if we cannot deliver</li>
            </ul>
          </div>
          <button class="btn btn-primary btn-block" type="submit" id="placeOrder">Place order · <span id="placeAmount"></span></button>
          <p class="form-note" style="text-align:center;margin-top:10px">By ordering you accept our warranty and delivery terms.</p>
        </div>
      </form>

      <div>
        <div class="panel" style="position:sticky;top:calc(var(--header-h) + 12px)">
          <h3>Order summary</h3>
          <div id="summaryItems"></div>
          <div class="coupon-row">
            <input id="couponCode" placeholder="Coupon code" value="${esc(sessionStorage.getItem('mtr.coupon') || '')}">
            <button class="btn btn-ghost btn-sm" id="applyCoupon" type="button">Apply</button>
          </div>
          <div id="summaryTotals"><div class="loading-block"><span class="spinner"></span></div></div>
          <div style="display:flex;gap:10px;margin-top:14px">
            <a href="/shop" data-link class="btn btn-quiet btn-sm">Continue shopping</a>
            <button class="btn btn-quiet btn-sm" id="clearCart" type="button">Clear cart</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;

  let method = 'momo';
  let coupon = sessionStorage.getItem('mtr.coupon') || '';

  const refresh = async () => {
    const city = $('#cCity').value;
    const quote = await api.post('/shop/cart/quote', { items: store.lines, couponCode: coupon || undefined, city });
    $('#summaryItems').innerHTML = quote.lines.map((l) => `
      <div class="summary-item">
        <img src="/${esc(l.image)}" alt="">
        <div style="flex:1"><strong>${esc(l.product_name)}</strong><small>${esc(l.label)} · qty ${l.qty}</small></div>
        <strong style="font-size:.85rem">${money(l.lineTotal)}</strong>
      </div>`).join('');
    $('#summaryTotals').innerHTML = `
      <div class="summary-line"><span>Subtotal</span><span>${money(quote.subtotal)}</span></div>
      ${quote.discount ? `<div class="summary-line" style="color:var(--green-deep)"><span>Discount (${esc(coupon)})</span><span>− ${money(quote.discount)}</span></div>` : ''}
      ${quote.couponError ? `<div class="summary-line" style="color:var(--red)"><span>${esc(quote.couponError)}</span></div>` : ''}
      <div class="summary-line"><span>Delivery</span><span>${quote.deliveryFee ? money(quote.deliveryFee) : 'Free'}</span></div>
      <div class="summary-line total"><span>Total</span><span>${money(quote.total)}</span></div>
      <div class="summary-line" style="font-size:.78rem;color:var(--ink-3)"><span>Deposit due now</span><span>${money(Math.min(deposit, quote.total))}</span></div>`;
    $('#placeAmount').textContent = money(quote.total);
    return quote;
  };

  $$('[data-method]').forEach((b) => b.addEventListener('click', () => {
    method = b.dataset.method;
    $$('[data-method]').forEach((x) => x.classList.toggle('active', x === b));
  }));
  $('#cCity').addEventListener('change', refresh);
  $('#applyCoupon').addEventListener('click', () => {
    coupon = $('#couponCode').value.trim().toUpperCase();
    sessionStorage.setItem('mtr.coupon', coupon);
    refresh().then((q) => {
      if (q.discount) toast(`Coupon applied — ${money(q.discount)} off`, 'success');
      else if (q.couponError) toast(q.couponError, 'error');
    });
  });
  $('#clearCart').addEventListener('click', () => { store.clear(); Checkout(); });

  $('#checkoutForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const customer = {
      name: String(fd.get('name') || '').trim(),
      phone: String(fd.get('phone') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      city: fd.get('city'),
      address: String(fd.get('address') || '').trim(),
    };
    const errBox = $('#checkoutError');
    errBox.innerHTML = '';
    if (!customer.name || !customer.phone) {
      errBox.innerHTML = '<div class="form-error">Name and phone number are required.</div>';
      return;
    }
    const btn = $('#placeOrder');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Placing order…';
    try {
      const res = await api.post('/shop/checkout', {
        items: store.lines.map((l) => ({ variantId: l.variantId, qty: l.qty })),
        customer,
        couponCode: coupon || undefined,
        note: String(fd.get('note') || ''),
        paymentMethod: method,
      });
      store.clear();
      sessionStorage.removeItem('mtr.coupon');
      window.__lastOrder = res.order;
      new RouterGo(`/order/${res.order.order_no}`);
    } catch (err) {
      errBox.innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
      btn.disabled = false;
      btn.innerHTML = `Place order · <span id="placeAmount">${$('#placeAmount')?.textContent || ''}</span>`;
      window.scrollTo({ top: 200, behavior: 'smooth' });
    }
  });

  await refresh();
}

// small helper to avoid importing router circularly
function RouterGo(path) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

// ==================================================================== ORDER CONFIRMATION
export async function OrderConfirm({ params }) {
  setTitle('Order confirmed');
  const orderNo = params.orderNo;
  const order = window.__lastOrder?.order_no === orderNo ? window.__lastOrder : null;
  const contact = order?.customer_phone || localStorage.getItem('mtr.lastPhone');
  let detail = null;
  if (contact) {
    try {
      detail = await api.get(`/shop/orders/track?orderNo=${encodeURIComponent(orderNo)}&phone=${encodeURIComponent(contact)}`);
    } catch { detail = null; }
  }
  if (!detail && !order) {
    app().innerHTML = `<div class="page-narrow"><div class="empty-state">${icons.box}
      <h4>We could not find that order</h4><p>Use the tracking page with your order number and phone.</p>
      <a href="/track" data-link class="btn btn-primary" style="margin-top:16px">Track my order</a></div></div>`;
    return;
  }
  const o = detail?.order || order;
  const items = detail?.items || order?.items || [];
  const deposit = order?.deposit_paid || 5000;
  const remaining = (o.total || 0) - deposit;
  const waText = encodeURIComponent(`Hello MTR, I placed order ${orderNo}. Here is my ${money(deposit)} MoMo deposit screenshot.`);
  app().innerHTML = `
  <div class="page-narrow">
    <div style="text-align:center;padding:40px 0 10px">
      <div style="width:64px;height:64px;border-radius:50%;background:#e7f7ec;color:#1b7a3d;display:grid;place-items:center;margin:0 auto 18px">${icons.check}</div>
      <h1 style="font-size:1.8rem;font-weight:600">Murakoze! Order received.</h1>
      <p style="color:var(--ink-3);margin-top:8px">Order <strong style="color:var(--ink)">${esc(orderNo)}</strong> · we will call you within 30 minutes to confirm.</p>
    </div>

    <div class="panel" style="margin-top:22px">
      <h3>${icons.wallet} Complete your deposit</h3>
      <p style="font-size:.88rem;color:var(--ink-2)">Send <strong>${money(deposit)}</strong> by mobile money to reserve your order. Use the reference below.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:16px">
        <div class="info-card"><div><h4>MTN MoMo / Airtel</h4><p style="font-size:1rem;font-weight:600">+250 790 702 734</p></div></div>
        <div class="info-card"><div><h4>Reference</h4><p style="font-size:1rem;font-weight:600">${esc(orderNo)}</p></div></div>
      </div>
      <a href="https://wa.me/250790702734?text=${waText}" target="_blank" rel="noopener" class="btn btn-green btn-block" style="margin-top:16px">${icons.whatsapp} Send payment proof on WhatsApp</a>
    </div>

    <div class="panel">
      <h3>${icons.box} What happens next</h3>
      <ol style="display:grid;gap:12px;counter-reset:s">
        ${['We verify your deposit (usually under 30 minutes).', 'A sales agent calls to confirm your size and delivery date.', 'Our team delivers in 1–3 days inside Kigali, 2–5 days upcountry.', `You pay the remaining ${money(Math.max(remaining, 0))} on delivery.`]
          .map((t, i) => `<li style="display:flex;gap:12px;font-size:.88rem;color:var(--ink-2)"><span style="width:22px;height:22px;border-radius:50%;background:var(--canvas-2);display:grid;place-items:center;font-size:.75rem;font-weight:600;flex-shrink:0">${i + 1}</span>${t}</li>`).join('')}
      </ol>
    </div>

    ${items.length ? `<div class="panel">
      <h3>Items</h3>
      ${items.map((i) => `<div class="summary-item"><img src="/${esc(i.image || 'media/mattress/F1.webp')}" alt="">
        <div style="flex:1"><strong>${esc(i.name)}</strong><small>Qty ${i.qty} · ${money(i.unit_price)} each</small></div>
        <strong>${money(i.line_total)}</strong></div>`).join('')}
      <div class="summary-line total"><span>Total</span><span>${money(o.total)}</span></div>
    </div>` : ''}

    <div style="display:flex;gap:10px;margin-top:22px;flex-wrap:wrap">
      <a href="/track?orderNo=${encodeURIComponent(orderNo)}" data-link class="btn btn-ghost">Track this order</a>
      <a href="/shop" data-link class="btn btn-primary">Continue shopping</a>
    </div>
  </div>`;
  if (o.customer_phone) localStorage.setItem('mtr.lastPhone', o.customer_phone);
}

// ==================================================================== TRACK
export async function Track({ query }) {
  setTitle('Track your order');
  app().innerHTML = `
  <div class="page-narrow">
    <div class="page-head"><h1>Kurikirana commande</h1><p>Enter the order number from your receipt and the phone number you ordered with.</p></div>
    <div class="panel" style="margin-top:20px">
      <form id="trackForm" class="form-grid">
        <div class="field"><label for="tOrder">Order number</label><input id="tOrder" name="orderNo" required placeholder="MTR-20261128-1234" value="${esc(query.orderNo || '')}"></div>
        <div class="field"><label for="tPhone">Phone</label><input id="tPhone" name="phone" required placeholder="0788 123 456" value="${esc(localStorage.getItem('mtr.lastPhone') || '')}"></div>
        <div class="field full"><button class="btn btn-primary" type="submit">Find my order</button></div>
      </form>
    </div>
    <div id="trackResult" style="margin-top:20px"></div>
  </div>`;

  const steps = ['pending', 'confirmed', 'processing', 'out_for_delivery', 'delivered'];
  const search = async (e) => {
    if (e) e.preventDefault();
    const fd = new FormData($('#trackForm'));
    const out = $('#trackResult');
    out.innerHTML = '<div class="loading-block"><span class="spinner"></span>Looking up your order…</div>';
    try {
      const res = await api.get(`/shop/orders/track?orderNo=${encodeURIComponent(fd.get('orderNo'))}&phone=${encodeURIComponent(fd.get('phone'))}`);
      const o = res.order;
      const idx = steps.indexOf(o.status);
      out.innerHTML = `<div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
          <h3 style="margin:0">${esc(o.order_no)}</h3>
          <span class="pill ${esc(o.status)}">${esc(labelize(o.status))}</span>
        </div>
        <p style="font-size:.85rem;color:var(--ink-3);margin-top:6px">Placed ${fmtDate(o.created_at)} · ${money(o.total)} · paid ${money(o.amount_paid)}</p>
        ${o.status === 'cancelled' || o.status === 'returned' ? `<div class="form-error" style="margin-top:14px">This order was ${esc(o.status)}. Call us on +250 790 702 734 if this is unexpected.</div>` : `
        <div style="display:flex;margin-top:24px;gap:4px">
          ${steps.map((s, i) => `<div style="flex:1;text-align:center">
            <div style="height:4px;border-radius:2px;background:${i <= idx ? 'var(--green)' : 'var(--line)'}"></div>
            <p style="font-size:.7rem;margin-top:8px;color:${i <= idx ? 'var(--ink)' : 'var(--ink-3)'};text-transform:capitalize">${s.replace(/_/g, ' ')}</p>
          </div>`).join('')}
        </div>`}
        <div style="margin-top:22px">
          ${res.items.map((i) => `<div class="summary-item"><img src="/${esc(i.image || 'media/mattress/F1.webp')}" alt=""><div style="flex:1"><strong>${esc(i.name)}</strong><small>Qty ${i.qty}</small></div><strong>${money(i.line_total)}</strong></div>`).join('')}
        </div>
        ${o.delivery_date ? `<p style="font-size:.85rem;margin-top:14px">Scheduled delivery: <strong>${fmtDate(o.delivery_date)}</strong></p>` : ''}
      </div>`;
    } catch (err) {
      out.innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
    }
  };
  $('#trackForm').addEventListener('submit', search);
  if (query.orderNo && query.orderNo) search();
}

// ==================================================================== AUTH
export async function Login() {
  setTitle('Sign in');
  const next = new URLSearchParams(location.search).get('next') || '';
  app().innerHTML = `
  <div class="auth-shell">
    <div class="auth-card">
      <h1>Welcome back</h1>
      <p>Sign in to track orders, or to open the sales and admin dashboards.</p>
      <div id="loginError"></div>
      <form id="loginForm" class="form-grid">
        <div class="field full"><label for="lEmail">Email</label><input id="lEmail" name="email" type="email" required autocomplete="email"></div>
        <div class="field full"><label for="lPass">Password</label><input id="lPass" name="password" type="password" required autocomplete="current-password"></div>
        <div class="field full"><button class="btn btn-primary btn-block" type="submit">Sign in</button></div>
      </form>
      <p class="auth-alt">New customer? <a href="/register" data-link>Create an account</a></p>
      <div class="demo-creds">
        <p>Demo accounts — click to fill</p>
        <button type="button" data-fill="admin@mtr.rw|Admin@1234"><span>Administrator</span><span>admin@mtr.rw</span></button>
        <button type="button" data-fill="sales@mtr.rw|Sales@1234"><span>Sales manager</span><span>sales@mtr.rw</span></button>
        <button type="button" data-fill="client@mtr.rw|Client@1234"><span>Customer</span><span>client@mtr.rw</span></button>
      </div>
    </div>
  </div>`;
  $$('[data-fill]').forEach((b) => b.addEventListener('click', () => {
    const [email, pass] = b.dataset.fill.split('|');
    $('#lEmail').value = email; $('#lPass').value = pass;
  }));
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
    try {
      const user = await auth.login(fd.get('email'), fd.get('password'));
      toast(`Welcome, ${user.name.split(' ')[0]}`, 'success');
      const target = next || (user.role === 'admin' ? '/admin' : user.role === 'sales' ? '/sales' : '/account');
      window.location.href = target;
    } catch (err) {
      $('#loginError').innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
      btn.disabled = false; btn.textContent = 'Sign in';
    }
  });
}

export async function Register() {
  setTitle('Create account');
  app().innerHTML = `
  <div class="auth-shell">
    <div class="auth-card">
      <h1>Create your account</h1>
      <p>Save your details, track orders and keep your warranty in one place.</p>
      <div id="regError"></div>
      <form id="regForm" class="form-grid">
        <div class="field full"><label for="rName">Full name</label><input id="rName" name="name" required autocomplete="name"></div>
        <div class="field full"><label for="rEmail">Email</label><input id="rEmail" name="email" type="email" required autocomplete="email"></div>
        <div class="field full"><label for="rPhone">Phone</label><input id="rPhone" name="phone" placeholder="0788 123 456" autocomplete="tel"></div>
        <div class="field full"><label for="rPass">Password</label><input id="rPass" name="password" type="password" required minlength="8" autocomplete="new-password"><small>At least 8 characters</small></div>
        <div class="field full"><button class="btn btn-primary btn-block" type="submit">Create account</button></div>
      </form>
      <p class="auth-alt">Already have an account? <a href="/login" data-link>Sign in</a></p>
    </div>
  </div>`;
  $('#regForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await auth.register(Object.fromEntries(fd));
      toast('Account created', 'success');
      window.location.href = '/account';
    } catch (err) {
      $('#regError').innerHTML = `<div class="form-error">${esc(err.message)}</div>`;
    }
  });
}

// ==================================================================== ACCOUNT
export async function Account() {
  setTitle('My account');
  if (!auth.user) { window.location.href = '/login?next=/account'; return; }
  const { orders } = await api.get('/shop/my/orders');
  app().innerHTML = `
  <div class="wrap">
    <div class="page-head"><h1>Muraho, ${esc(auth.user.name.split(' ')[0])}</h1><p>${esc(auth.user.email)} · ${esc(labelize(auth.user.role))} account</p></div>
    <div class="account-grid">
      <nav class="side-nav">
        <a href="/account" data-link class="active">${icons.box} My orders</a>
        <a href="/track" data-link>${icons.truck} Track an order</a>
        ${auth.user.role !== 'client' ? `<a href="${auth.user.role === 'admin' ? '/admin' : '/sales'}" data-link>${icons.chart} ${auth.user.role === 'admin' ? 'Admin' : 'Sales'} dashboard</a>` : ''}
        <a href="#" id="logoutLink">${icons.logout} Sign out</a>
      </nav>
      <div>
        <div class="panel">
          <h3>Order history</h3>
          ${orders.length ? orders.map((o) => `
            <div class="order-card">
              <div class="order-card-head">
                <div><strong>${esc(o.order_no)}</strong><br><small>${fmtDate(o.created_at)} · ${o.item_count} item${o.item_count === 1 ? '' : 's'}</small></div>
                <div style="display:flex;gap:8px;align-items:center"><span class="pill ${esc(o.status)}">${esc(labelize(o.status))}</span><span class="pill ${esc(o.payment_status)}">${esc(labelize(o.payment_status))}</span></div>
              </div>
              <div style="display:flex;justify-content:space-between;margin-top:12px;align-items:center">
                <span style="font-size:.9rem;font-weight:600">${money(o.total)}</span>
                <a href="/track?orderNo=${encodeURIComponent(o.order_no)}" data-link class="btn btn-ghost btn-sm">Track</a>
              </div>
            </div>`).join('')
            : `<div class="empty-state">${icons.box}<h4>No orders yet</h4><p>When you place an order it will appear here.</p><a href="/shop" data-link class="btn btn-primary" style="margin-top:16px">Start shopping</a></div>`}
        </div>
        <div class="panel">
          <h3>Profile</h3>
          <form id="profileForm" class="form-grid">
            <div class="field"><label>Name</label><input name="name" value="${esc(auth.user.name)}"></div>
            <div class="field"><label>Phone</label><input name="phone" value="${esc(auth.user.phone || '')}"></div>
            <div class="field full"><label>Email</label><input value="${esc(auth.user.email)}" disabled></div>
            <div class="field full"><button class="btn btn-ghost" type="submit">Save changes</button></div>
          </form>
        </div>
      </div>
    </div>
  </div>`;
  $('#logoutLink').addEventListener('click', async (e) => {
    e.preventDefault();
    await auth.logout();
    toast('Signed out');
    window.location.href = '/';
  });
  $('#profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch('/auth/me', Object.fromEntries(new FormData(e.target)));
      auth.user = res.user;
      toast('Profile updated', 'success');
    } catch (err) { toast(err.message, 'error'); }
  });
}

// ==================================================================== CONTENT PAGES
export async function About() {
  setTitle('About MTR Trading');
  const s = (await getSettings()).store || {};
  app().innerHTML = `
  <div class="wrap">
    <div class="page-head"><h1>Ibitwerekeye · About MTR Trading</h1><p>Mattresses made in Rwanda, sold at the price a family can actually afford.</p></div>
    <div class="prose" style="margin-top:24px">
      <h2>Our story</h2>
      <p>MTR Trading started from a small shop in Nyabugogo, Kigali, and grew into one of the most trusted names in Rwandan bedding. We sell Dodoma-quality mattresses produced locally, together with covers, toppers, pillows and complete bed sets.</p>
      <p>The idea has never changed: high-density foam, honest prices, and delivery that shows up when we say it will. Every size — from a single guest mattress to a king bed set — is cut and finished in our own workshop.</p>
      <h2>Our mission</h2>
      <p>To provide every Rwandan family with access to high-quality mattresses that promote better sleep and healthier lives, at prices that are fair and affordable.</p>
      <h2>Why customers stay</h2>
      <ul>
        <li>Quality materials and craftsmanship</li>
        <li>Affordable prices for every budget</li>
        <li>Excellent customer service — a real person answers</li>
        <li>Fast and reliable delivery, free inside Kigali above 100,000 Rwf</li>
        <li>A written warranty and a 200-night trial</li>
      </ul>
      <h2 id="contact">Aho mwadusanga</h2>
      <div class="info-cards">
        <div class="info-card">${icons.pin}<div><h4>Our address</h4><p><strong>NYABUGOGO</strong><br>Mugikari Cy’ Amashyirahamwe<br>Kigali, Rwanda</p></div></div>
        <div class="info-card">${icons.phone}<div><h4>Call us</h4><p><a href="tel:${esc(String(s.phone || '').replace(/\s/g, ''))}">${esc(s.phone || '+250 790 702 734')}</a></p></div></div>
        <div class="info-card">${icons.whatsapp}<div><h4>WhatsApp</h4><p><a href="https://wa.me/${esc(s.whatsapp || '250790702734')}" target="_blank" rel="noopener">${esc(s.phone || '+250 790 702 734')}</a></p></div></div>
        <div class="info-card">${icons.mail}<div><h4>Email</h4><p><a href="mailto:${esc(s.email || '')}">${esc(s.email || '')}</a></p></div></div>
        <div class="info-card">${icons.clock}<div><h4>Opening hours</h4><p>Mon–Fri 8:00–18:00<br>Sat 9:00–17:00<br>Sun closed</p></div></div>
        <div class="info-card">${icons.bed}<div><h4>Visit the showroom</h4><p>Try every firmness before you buy — no appointment needed.</p></div></div>
      </div>
      <h2>Send us a message</h2>
      <form id="contactForm" class="form-grid">
        <div class="field"><label>Name</label><input name="name" required></div>
        <div class="field"><label>Phone</label><input name="phone"></div>
        <div class="field full"><label>Email</label><input name="email" type="email"></div>
        <div class="field full"><label>Message</label><textarea name="message" rows="4" required></textarea></div>
        <div class="field full"><button class="btn btn-primary" type="submit">Send message</button></div>
      </form>
    </div>
  </div>`;
  $('#contactForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/catalog/contact', Object.fromEntries(new FormData(e.target)));
      toast(res.message, 'success');
      e.target.reset();
    } catch (err) { toast(err.message, 'error'); }
  });
}

const FAQS = [
  ['What types of mattresses do you sell?', 'Plain Foam (PF), Lala Salama (LS), Sweet Dreams (SD), Prestige Quilted (PQ), Five Star Spring and Ortho-Medic (OM). Each has different features and price points for different budgets.'],
  ['What sizes are available?', 'Single (190×90 cm), Double (190×120 and 190×140 cm), Queen (190×160 and 190×180 cm) and King (200×180 and 200×200 cm). Thickness ranges from 8 cm to 30 cm. Custom sizes on request.'],
  ['How do I choose the right firmness?', 'Side sleepers usually prefer medium or plush (Prestige, Five Star Spring). Back sleepers and people with back pain do better on firm (Plain Foam) or extra-firm (Ortho-Medic). Visit the showroom to try them.'],
  ['How do I place an order?', 'Click “Yitumize nonaha” on any product, choose your size and thickness, fill in your details, then send the 5,000 Rwf deposit by MTN MoMo or Airtel Money. We confirm within 30 minutes.'],
  ['Why do I need to pay a deposit?', 'The 5,000 Rwf deposit confirms your order, reserves your exact size, and covers delivery preparation. It is deducted from the total price — you pay the balance on delivery.'],
  ['Which payment methods do you accept?', 'MTN MoMo, Airtel Money, cash on delivery and bank transfer.'],
  ['Is my deposit refundable?', 'Yes — fully refundable if we cannot deliver in the agreed window, or if you cancel before dispatch.'],
  ['How long does delivery take?', '1–3 business days inside Kigali and 2–5 days upcountry.'],
  ['Do you offer free delivery?', 'Yes, free inside Kigali on orders above 100,000 Rwf. Below that, Kigali delivery is 10,000 Rwf and upcountry is 25,000 Rwf.'],
  ['What is your warranty policy?', 'Every mattress carries a 1-year manufacturer warranty against sagging and seam failure. Covers are warranted for 6 months.'],
  ['Can I return my mattress?', 'Yes, within 200 nights if you are not comfortable — we exchange or refund, provided the mattress is clean and undamaged.'],
];

export async function Faq() {
  setTitle('FAQ');
  app().innerHTML = `
  <div class="wrap">
    <div class="page-head"><h1>Ibibazo bikunzwe kwibaza</h1><p>Everything customers ask us before buying.</p></div>
    <div class="prose" style="margin-top:22px">
      ${FAQS.map(([q, a], i) => `<div class="faq-item ${i === 0 ? 'open' : ''}">
        <button class="faq-q" aria-expanded="${i === 0}"><span style="font-weight:500">${esc(q)}</span><span>+</span></button>
        <div class="faq-a">${esc(a)}</div>
      </div>`).join('')}
      <div class="panel" style="margin-top:26px;text-align:center">
        <h3 style="justify-content:center">Still have questions?</h3>
        <p style="font-size:.88rem;color:var(--ink-2)">Call <a href="tel:+250790702734" style="color:var(--navy)">+250 790 702 734</a> or message us on WhatsApp.</p>
        <a href="https://wa.me/250790702734" target="_blank" rel="noopener" class="btn btn-green" style="margin-top:14px">${icons.whatsapp} Chat with us</a>
      </div>
    </div>
  </div>`;
  $$('.faq-q').forEach((b) => b.addEventListener('click', () => {
    const item = b.parentElement;
    item.classList.toggle('open');
    b.setAttribute('aria-expanded', String(item.classList.contains('open')));
  }));
}

export async function Warranty() {
  setTitle('Warranty');
  app().innerHTML = `
  <div class="wrap"><div class="page-head"><h1>Warranty dutanga</h1><p>What is covered, for how long, and how to claim.</p></div>
  <div class="prose" style="margin-top:22px">
    <h2>Warranty coverage</h2>
    <ul>
      <li><strong>Mattresses:</strong> 1 year against sagging deeper than 2.5 cm and seam separation.</li>
      <li><strong>Covers and toppers:</strong> 6 months against stitching and zip failure.</li>
      <li><strong>Pillows:</strong> 6 months against core collapse.</li>
      <li><strong>Bed sets:</strong> 1 year on the frame, 1 year on the mattress.</li>
    </ul>
    <h2>What the warranty covers</h2>
    <ul>
      <li>Manufacturing defects in foam density, springs and stitching</li>
      <li>Body impressions deeper than the industry tolerance</li>
      <li>Cover separation that is not caused by misuse</li>
    </ul>
    <h2>What it does not cover</h2>
    <ul>
      <li>Stains, burns, tears or damage from moving the mattress without help</li>
      <li>Comfort preference (“too firm” / “too soft”) after the 200-night trial</li>
      <li>Mattresses used without a suitable base or on the floor</li>
    </ul>
    <h2>How to make a claim</h2>
    <p>Call +250 790 702 734 or visit the Nyabugogo showroom with your order number. We inspect within 3 working days and repair, replace or refund according to the fault.</p>
    <a href="/track" data-link class="btn btn-ghost" style="margin-top:10px">Find my order number</a>
  </div></div>`;
}

export async function QualityGuide() {
  setTitle('Quality guide');
  app().innerHTML = `
  <div class="wrap"><div class="page-head"><h1>Uko wamenya quality ya matelas</h1><p>How to tell a good mattress from a cheap one before you pay.</p></div>
  <div class="prose" style="margin-top:22px">
    <h2>1. Foam density beats thickness</h2>
    <p>A 30 cm mattress made of low-density foam will sag faster than a 13 cm mattress of high-density foam. Ask for the density (kg/m³) — our Plain Foam and Lala Salama cores are 25–30 kg/m³.</p>
    <h2>2. Springs: count and pocketing</h2>
    <p>Pocketed springs move independently, which is why the Five Star Spring isolates movement. Bonnell springs (cheaper) are joined and transmit motion across the bed.</p>
    <h2>3. The cover tells you the price bracket</h2>
    <p>Quilted jacquard with machine-taped edges (Prestige Quilted) lasts years longer than a stitched-on plain cover.</p>
    <h2>Quality checklist</h2>
    <ul>
      <li>Press the edge — a good mattress recovers in under 3 seconds</li>
      <li>Look for a removable, washable cover if children use the bed</li>
      <li>Check the warranty card, not just the sales pitch</li>
      <li>Lie on it for 10 minutes in the showroom, on your usual side</li>
    </ul>
    <h2>Compare our ranges</h2>
    <table style="width:100%;border-collapse:collapse;font-size:.87rem">
      <thead><tr style="background:var(--canvas);text-align:left"><th style="padding:10px">Range</th><th style="padding:10px">Firmness</th><th style="padding:10px">Core</th><th style="padding:10px">Best for</th></tr></thead>
      <tbody>
        ${[['Plain Foam', 'Firm', 'High-density foam', 'Guest rooms, rentals'], ['Lala Salama', 'Medium-firm', 'Foam + removable cover', 'Everyday family use'], ['Sweet Dreams', 'Medium-firm', '1000 pocket springs', 'Back pain'], ['Prestige Quilted', 'Firm / medium', 'Quilted jacquard', 'Luxury feel'], ['Five Star Spring', 'Medium', 'Pocket springs + memory foam', 'Couples'], ['Ortho-Medic', 'Extra firm', 'Rebonded medical foam', 'Spinal support']]
          .map((r) => `<tr style="border-bottom:1px solid var(--line-2)">${r.map((c, i) => `<td style="padding:10px;color:var(--ink-2);${i === 0 ? 'font-weight:500;color:var(--ink)' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  </div></div>`;
}

// ==================================================================== NOT FOUND
export async function NotFound() {
  app().innerHTML = `<div class="page-narrow"><div class="empty-state" style="padding:100px 20px">
    ${icons.search}<h4>Page not found</h4><p>The page you were looking for does not exist.</p>
    <a href="/" data-link class="btn btn-primary" style="margin-top:18px">Back to the store</a></div></div>`;
}
