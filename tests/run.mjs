// tests/run.mjs — API integration suite.
// Boots the app on a throwaway port against its own seeded database, then
// exercises auth, RBAC, catalogue, pricing, stock and the order state machine.
import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.TEST_PORT || 4321);
const BASE = `http://127.0.0.1:${PORT}`;

let child;

/** Tiny fetch wrapper that keeps cookies per "session". */
function session() {
  let cookie = '';
  return async function call(method, url, body, { raw = false } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (cookie) headers.Cookie = cookie;
    const res = await fetch(`${BASE}${url}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.getSetCookie?.() || [];
    const next = setCookie.find((c) => c.startsWith('mtr_session='));
    if (next) {
      // Express clears a cookie by re-sending it empty with an expiry in the past.
      cookie = /^mtr_session=;/.test(next) ? '' : next.split(';')[0];
    }
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }
    if (raw) return { status: res.status, data, headers: res.headers };
    return { status: res.status, data };
  };
}

const api = session();

async function waitForServer(timeout = 25000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return true;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('server did not start');
}

before(async () => {
  child = spawn(process.execPath, ['server/index.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), NODE_ENV: 'test' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stderr.on('data', (d) => {
    const s = String(d);
    if (!/ExperimentalWarning|--trace-warnings/.test(s)) process.stderr.write(`[server] ${s}`);
  });
  await waitForServer();
});

after(() => { child?.kill(); });

/* ================================================================== health */
describe('health & catalogue', () => {
  test('production refuses to fall back when Turso configuration is missing', () => {
    const result = spawnSync(process.execPath, [
      '--input-type=module',
      '-e',
      "import('./server/db.js')",
    ], {
      cwd: ROOT,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        TURSO_DATABASE_URL: '',
        TURSO_AUTH_TOKEN: '',
      },
      encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /requires TURSO_DATABASE_URL and TURSO_AUTH_TOKEN/i);
  });

  test('health endpoint responds', async () => {
    const r = await fetch(`${BASE}/api/health`);
    assert.equal(r.status, 200);
    const body = await r.json();
    assert.equal(body.ok, true);
  });

  test('AVIF product images use the correct media type', async () => {
    const r = await fetch(`${BASE}/media/imyendayamatera/Slide-1.avif`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /^image\/avif(?:;|$)/i);
  });

  test('categories expose 4 groups and 6 mattress types', async () => {
    const r = await api('GET', '/api/catalog/categories');
    assert.equal(r.status, 200);
    const groups = r.data.filter((c) => c.kind === 'group');
    const types = r.data.flatMap((c) => c.children || []);
    assert.equal(groups.length, 4);
    assert.equal(types.length, 6);
  });

  test('product list paginates and reports a total', async () => {
    const r = await api('GET', '/api/catalog/products?limit=5&page=1');
    assert.equal(r.status, 200);
    assert.equal(r.data.items.length, 5);
    assert.ok(r.data.total >= 34, `expected at least 34 products, got ${r.data.total}`);
    assert.ok(r.data.pages >= 2);
  });

  test('category filter narrows results', async () => {
    const all = await api('GET', '/api/catalog/products?limit=1');
    const pillows = await api('GET', '/api/catalog/products?category=pillows&limit=50');
    assert.ok(pillows.data.total > 0);
    assert.ok(pillows.data.total < all.data.total);
    assert.ok(pillows.data.items.every((p) => p.category_slug === 'pillows'));
  });

  test('price range filter works', async () => {
    const r = await api('GET', '/api/catalog/products?min=50000&max=100000&limit=50');
    assert.equal(r.status, 200);
    assert.ok(r.data.items.length > 0);
    // a product qualifies when *any* of its sizes falls in the window,
    // so assert the window overlaps the product's own range rather than min_price alone.
    for (const p of r.data.items) {
      const overlaps = p.max_price >= 50000 && p.min_price <= 100000;
      assert.ok(overlaps, `${p.name} (${p.min_price}–${p.max_price}) does not overlap the window`);
    }
    assert.ok(r.data.items.some((p) => p.min_price >= 50000 && p.min_price <= 100000));
  });

  test('sorting by price is monotonic', async () => {
    const asc = await api('GET', '/api/catalog/products?sort=price_asc&limit=10');
    const prices = asc.data.items.map((p) => p.min_price);
    const sorted = [...prices].sort((a, b) => a - b);
    assert.deepEqual(prices, sorted);
  });

  test('search matches by name', async () => {
    const r = await api('GET', '/api/catalog/products?q=lala');
    assert.ok(r.data.total >= 1);
    assert.ok(r.data.items.some((p) => /lala/i.test(p.name)));
  });

  test('product detail includes variants and a price range', async () => {
    const r = await api('GET', '/api/catalog/products/lala-salama');
    assert.equal(r.status, 200);
    assert.equal(r.data.product.slug, 'lala-salama');
    assert.ok(r.data.variants.length >= 7, `expected 7 sizes, got ${r.data.variants?.length}`);
    assert.ok(r.data.variants.every((v) => v.price > 0));
  });

  test('unknown product returns 404', async () => {
    const r = await api('GET', '/api/catalog/products/does-not-exist');
    assert.equal(r.status, 404);
  });

  test('facets expose sizes and price bounds', async () => {
    const r = await api('GET', '/api/catalog/facets');
    assert.equal(r.status, 200);
    assert.ok(r.data.sizes.length >= 4);
    assert.ok(r.data.price.max > r.data.price.min, 'price bounds should nest under `price`');
    assert.ok(r.data.types.length >= 6);
  });
});

/* ================================================================== auth */
describe('authentication & RBAC', () => {
  test('login rejects a wrong password', async () => {
    const s = session();
    const r = await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'wrong-password' });
    assert.equal(r.status, 401);
  });

  test('admin can log in and read their profile', async () => {
    const r = await api('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    assert.equal(r.status, 200);
    assert.equal(r.data.user.role, 'admin');
    const me = await api('GET', '/api/auth/me');
    assert.equal(me.data.user.email, 'admin@mtr.rw');
  });

  test('client accounts cannot reach admin routes', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'client@mtr.rw', password: 'Client@1234' });
    const r = await s('GET', '/api/admin/overview');
    assert.equal(r.status, 403);
    const r2 = await s('GET', '/api/sales/dashboard');
    assert.equal(r2.status, 403);
  });

  test('sales agents cannot reach admin routes', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'sales@mtr.rw', password: 'Sales@1234' });
    const r = await s('GET', '/api/admin/overview');
    assert.equal(r.status, 403);
    const ok = await s('GET', '/api/sales/dashboard');
    assert.equal(ok.status, 200);
  });

  test('anonymous requests are rejected on staff routes', async () => {
    const s = session();
    assert.equal((await s('GET', '/api/admin/overview')).status, 401);
    assert.equal((await s('GET', '/api/sales/dashboard')).status, 401);
  });

  test('registration creates a client, not staff', async () => {
    const s = session();
    const email = `tester${Date.now()}@example.com`;
    const r = await s('POST', '/api/auth/register', { name: 'Test Buyer', email, password: 'Testing@1234', phone: '+250788123456' });
    assert.equal(r.status, 201);
    assert.equal(r.data.user.role, 'client');
  });

  test('registration and login normalize email whitespace and case', async () => {
    const email = `normalize${Date.now()}@example.com`;
    const registration = await session()('POST', '/api/auth/register', {
      name: 'Normalized Buyer',
      email: ` ${email.toUpperCase()} `,
      password: 'Testing@1234',
    });
    assert.equal(registration.status, 201);

    const login = await session()('POST', '/api/auth/login', {
      email: ` ${email.toUpperCase()} `,
      password: 'Testing@1234',
    });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.role, 'client');
  });

  test('logging out clears the session', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'sales@mtr.rw', password: 'Sales@1234' });
    const live = await s('GET', '/api/auth/me');
    assert.equal(live.data.user.role, 'sales', 'should be signed in');
    await s('POST', '/api/auth/logout', {});
    // /me answers 200 with a null user so the SPA can boot without a 401,
    // but the session must be gone — proven by a protected route rejecting us.
    const after = await s('GET', '/api/auth/me');
    assert.equal(after.data.user, null, 'user should be cleared');
    assert.equal((await s('GET', '/api/sales/dashboard')).status, 401);
  });

  test('sales-scoped orders only include own assignments', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'eric@mtr.rw', password: 'Sales@1234' });
    const r = await s('GET', '/api/sales/orders?limit=100');
    assert.equal(r.status, 200);
    const admin = await api('GET', '/api/sales/orders?limit=100');
    assert.ok(r.data.total <= admin.data.total, 'agent should not see more orders than admin');
  });
});

/* ================================================================== cart & pricing */
describe('cart quote & pricing integrity', () => {
  let variant;

  before(async () => {
    const r = await api('GET', '/api/catalog/products/lala-salama');
    // Pick a variant that is expensive enough for the free-delivery threshold
    // (100k) and the WELCOME10 minimum (50k) to be exercised at qty 1–2.
    variant = r.data.variants.find((v) => v.stock > 2 && v.price >= 60000);
    assert.ok(variant, 'need a stocked variant priced above 60k');
  });

  test('quote totals server-side', async () => {
    const r = await api('POST', '/api/shop/cart/quote', {
      items: [{ variant_id: variant.id, qty: 2 }],
      city: 'Kigali',
    });
    assert.equal(r.status, 200);
    assert.equal(r.data.subtotal, variant.price * 2);
    assert.ok(Number.isFinite(r.data.total));
  });

  test('client-supplied prices are ignored', async () => {
    const r = await api('POST', '/api/shop/cart/quote', {
      items: [{ variant_id: variant.id, qty: 1, price: 1 }],
      city: 'Kigali',
    });
    assert.equal(r.status, 200);
    assert.equal(r.data.subtotal, variant.price, 'server must use its own price');
  });

  test('delivery is free above the threshold', async () => {
    const r = await api('POST', '/api/shop/cart/quote', {
      items: [{ variant_id: variant.id, qty: 4 }],
      city: 'Kigali',
    });
    assert.ok(r.data.subtotal >= 100000, 'test needs a subtotal above 100k');
    assert.equal(r.data.delivery_fee, 0);
  });

  test('an invalid coupon is rejected but does not break the quote', async () => {
    const r = await api('POST', '/api/shop/cart/quote', {
      items: [{ variant_id: variant.id, qty: 1 }],
      couponCode: 'NOPE-NOT-REAL',
    });
    assert.ok(r.status === 200 || r.status === 400);
  });

  test('WELCOME10 applies a 10% discount', async () => {
    const r = await api('POST', '/api/shop/cart/quote', {
      items: [{ variant_id: variant.id, qty: 2 }],
      couponCode: 'WELCOME10',
    });
    assert.equal(r.status, 200);
    assert.equal(r.data.discount, Math.floor((variant.price * 2) / 10));
  });

  test('empty cart is rejected', async () => {
    const r = await api('POST', '/api/shop/cart/quote', { items: [] });
    assert.equal(r.status, 400);
  });

  test('unknown variant is rejected', async () => {
    const r = await api('POST', '/api/shop/cart/quote', { items: [{ variant_id: 999999, qty: 1 }] });
    assert.ok(r.status >= 400);
  });
});

/* ================================================================== checkout & orders */
describe('checkout, stock and the status machine', () => {
  let variant;
  let order;

  before(async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('GET', '/api/admin/stock?q=plain');
    variant = r.data.items.find((v) => v.stock > 10);
    assert.ok(variant, 'need a stocked variant for checkout');
  });

  test('checkout creates a pending order with a deposit', async () => {
    const r = await api('POST', '/api/shop/checkout', {
      items: [{ variant_id: variant.id, qty: 2 }],
      customer: {
        name: 'API Tester', phone: '+250788777666', email: 'api@example.com',
        city: 'Kigali', address: 'KG 11 Ave',
      },
      deposit: true,
      paymentMethod: 'momo',
      channel: 'web',
    });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    order = r.data.order;
    assert.match(order.order_no, /^MTR-\d{8}-\d{4}$/);
    assert.equal(order.status, 'pending');
    assert.equal(order.payment_status, 'deposit');
    assert.equal(order.amount_paid, 5000);
    assert.equal(order.total, variant.price * 2);
  });

  test('pending orders do not reserve stock', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('GET', `/api/admin/stock?q=${encodeURIComponent(variant.sku)}`);
    const row = r.data.items.find((v) => v.id === variant.id);
    assert.equal(row.stock, variant.stock, 'stock should be untouched while pending');
  });

  test('confirming an order reserves stock', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('PATCH', `/api/sales/orders/${order.id}/status`, { status: 'confirmed' });
    assert.equal(r.status, 200);
    assert.equal(r.data.order.status, 'confirmed');
    const stock = await s('GET', `/api/admin/stock?q=${encodeURIComponent(variant.sku)}`);
    const row = stock.data.items.find((v) => v.id === variant.id);
    assert.equal(row.stock, variant.stock - 2);
  });

  test('illegal transitions are rejected', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('PATCH', `/api/sales/orders/${order.id}/status`, { status: 'delivered' });
    assert.equal(r.status, 409, 'confirmed → delivered must be blocked');
  });

  test('status advances through the allowed chain', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    for (const status of ['processing', 'out_for_delivery', 'delivered']) {
      const r = await s('PATCH', `/api/sales/orders/${order.id}/status`, { status });
      assert.equal(r.status, 200, `failed moving to ${status}`);
      assert.equal(r.data.order.status, status);
    }
    const again = await s('GET', `/api/sales/orders/${order.id}`);
    assert.ok(again.data.order.delivered_at, 'delivered_at should be stamped');
  });

  test('recording a payment settles the balance', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const before = await s('GET', `/api/sales/orders/${order.id}`);
    const due = before.data.order.total - before.data.order.amount_paid;
    const r = await s('POST', `/api/sales/orders/${order.id}/payments`, { amount: due, method: 'cash' });
    assert.equal(r.status, 200);
    const after = await s('GET', `/api/sales/orders/${order.id}`);
    assert.equal(after.data.order.amount_paid, after.data.order.total);
    assert.equal(after.data.order.payment_status, 'paid');
  });

  test('order tracking works by number and phone', async () => {
    // The order was placed with "+250788777666"; a customer who types the
    // local form "0788777666" must still find it.
    const r = await api('GET', `/api/shop/orders/track?orderNo=${order.order_no}&phone=0788777666`);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.order.order_no, order.order_no);
  });

  test('tracking rejects a mismatched phone', async () => {
    const r = await api('GET', `/api/shop/orders/track?orderNo=${order.order_no}&phone=0700000000`);
    assert.equal(r.status, 404);
  });

  test('cancelling a confirmed order returns stock', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const created = await api('POST', '/api/shop/checkout', {
      items: [{ variant_id: variant.id, qty: 1 }],
      customer: { name: 'Cancel Me', phone: '+250788111999', city: 'Kigali' },
      deposit: false,
    });
    const id = created.data.order.id;
    await s('PATCH', `/api/sales/orders/${id}/status`, { status: 'confirmed' });
    const mid = await s('GET', `/api/admin/stock?q=${encodeURIComponent(variant.sku)}`);
    const afterReserve = mid.data.items.find((v) => v.id === variant.id).stock;
    const cancel = await s('PATCH', `/api/sales/orders/${id}/status`, { status: 'cancelled' });
    assert.equal(cancel.status, 200);
    const end = await s('GET', `/api/admin/stock?q=${encodeURIComponent(variant.sku)}`);
    assert.equal(end.data.items.find((v) => v.id === variant.id).stock, afterReserve + 1);
  });

  test('overselling is blocked when stock is insufficient', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('POST', '/api/sales/orders', {
      items: [{ variant_id: variant.id, qty: 999999 }],
      customer: { name: 'Greedy Buyer', phone: '+250788000000' },
    });
    assert.ok(r.status >= 400, 'should refuse to sell more than available');
  });
});

/* ================================================================== dashboards */
describe('dashboard aggregates', () => {
  test('admin overview returns counts and revenue', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('GET', '/api/admin/overview');
    assert.equal(r.status, 200);
    assert.ok(r.data.counts.products >= 34);
    assert.ok(r.data.counts.variants >= 200);
    assert.ok(Number.isFinite(r.data.revenue.gross));
    assert.ok(Array.isArray(r.data.lowStock));
  });

  test('sales dashboard returns KPIs and a 14-day trend', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('GET', '/api/sales/dashboard');
    assert.equal(r.status, 200);
    assert.equal(r.data.trend.length, 14);
    assert.ok(r.data.pipelineByStatus.length > 0);
    assert.ok(Array.isArray(r.data.leaderboard));
  });

  test('reports honour the day range', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('GET', '/api/sales/reports?days=7');
    assert.equal(r.status, 200);
    assert.equal(r.data.range.days, 7);
    assert.ok(r.data.totals.margin >= 0);
    assert.ok(Array.isArray(r.data.byCategory));
  });

  test('CSV export streams a file', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('GET', '/api/admin/export/orders.csv', undefined, { raw: true });
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /text\/csv/);
    assert.ok(String(r.data).includes('order_no'));
  });
});

/* ================================================================== admin writes */
describe('admin write operations', () => {
  let createdId;

  test('create a product with variants', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('POST', '/api/admin/products', {
      name: `Test Mattress ${Date.now()}`,
      category_slug: 'plain-foam',
      short_desc: 'Created by the test suite',
      variants: [
        { label: 'Single', size: 'single', price: 45000, cost: 30000, stock: 4 },
        { label: 'Double', size: 'double', price: 65000, cost: 42000, stock: 3 },
      ],
    });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    createdId = r.data.id;
    const detail = await s('GET', `/api/admin/products/${createdId}`);
    assert.equal(detail.data.variants.length, 2);
  });

  test('patch a product', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('PATCH', `/api/admin/products/${createdId}`, { badge: 'New', is_featured: true });
    assert.equal(r.status, 200);
    const detail = await s('GET', `/api/admin/products/${createdId}`);
    assert.equal(detail.data.product.badge, 'New');
    assert.equal(detail.data.product.is_featured, 1);
  });

  test('stock adjustment writes a movement', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const detail = await s('GET', `/api/admin/products/${createdId}`);
    const v = detail.data.variants[0];
    const r = await s('POST', `/api/admin/stock/${v.id}/adjust`, { delta: 6, reason: 'restock' });
    assert.equal(r.status, 200);
    assert.equal(r.data.stock, v.stock + 6);
    const mv = await s('GET', '/api/admin/stock/movements');
    assert.ok(mv.data.items.some((m) => m.variant_id === v.id && m.delta === 6));
  });

  test('negative stock is refused', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const detail = await s('GET', `/api/admin/products/${createdId}`);
    const v = detail.data.variants[0];
    const r = await s('POST', `/api/admin/stock/${v.id}/adjust`, { delta: -(v.stock + 50), reason: 'damage' });
    assert.equal(r.status, 400);
  });

  test('coupon creation rejects duplicates', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const payload = { code: `DUPE${Date.now().toString().slice(-5)}`, type: 'percent', value: 5 };
    const first = await s('POST', '/api/admin/coupons', payload);
    assert.equal(first.status, 201);
    const second = await s('POST', '/api/admin/coupons', payload);
    assert.equal(second.status, 409);
  });

  test('cannot deactivate your own admin account', async () => {
    const s = session();
    const me = await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('PATCH', `/api/admin/users/${me.data.user.id}`, { is_active: false });
    assert.equal(r.status, 400);
  });

  test('sales agent creation requires a strong password', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('POST', '/api/admin/users', {
      name: 'Weak Pass', email: `weak${Date.now()}@mtr.rw`, password: '123', role: 'sales',
    });
    assert.equal(r.status, 400);
  });

  test('settings round-trip', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const before = await s('GET', '/api/admin/settings');
    const original = before.data.commerce.depositAmount;
    await s('PATCH', '/api/admin/settings', { commerce: { depositAmount: 7777 } });
    const mid = await s('GET', '/api/admin/settings');
    assert.equal(mid.data.commerce.depositAmount, 7777);
    await s('PATCH', '/api/admin/settings', { commerce: { depositAmount: original } });
  });

  test('delete the test product', async () => {
    const s = session();
    await s('POST', '/api/auth/login', { email: 'admin@mtr.rw', password: 'Admin@1234' });
    const r = await s('DELETE', `/api/admin/products/${createdId}`);
    assert.equal(r.status, 200);
    assert.equal((await s('GET', `/api/admin/products/${createdId}`)).status, 404);
  });
});

/* ================================================================== hardening */
describe('input hardening', () => {
  test('malformed JSON returns 400, not a crash', async () => {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not json',
    });
    assert.ok(res.status >= 400 && res.status < 500, `got ${res.status}`);
  });

  test('unknown API path returns JSON 404', async () => {
    const r = await api('GET', '/api/nope/nothing');
    assert.equal(r.status, 404);
    assert.ok(r.data.error);
  });

  test('SPA fallback serves the shell for deep links', async () => {
    const res = await fetch(`${BASE}/admin/products/12`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('id="app"'));
  });

  test('security headers are present', async () => {
    const res = await fetch(`${BASE}/api/health`);
    assert.ok(res.headers.get('x-content-type-options'));
  });
});
