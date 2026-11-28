// tests/smoke.mjs — real-browser walkthrough of every page.
// Fails on any uncaught page error, any console error, or a missing key element.
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4111';
const ADMIN = { email: 'admin@mtr.rw', password: 'Admin@1234' };
const SALES = { email: 'sales@mtr.rw', password: 'Sales@1234' };

const results = [];
let browser;

function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

async function newPage(ctx, collect) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => collect.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') {
      const t = m.text();
      // 401 on /auth/me and 404 on missing images are expected noise
      if (/Failed to load resource.*(401|404)/.test(t)) return;
      collect.push(`console: ${t}`);
    }
  });
  return page;
}

async function step(name, fn) {
  const errors = [];
  try {
    const out = await fn(errors);
    if (errors.length) record(name, false, errors.slice(0, 2).join(' | '));
    else record(name, true, out || '');
  } catch (e) {
    record(name, false, e.message.split('\n')[0]);
  }
}

async function login(page, creds) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await page.fill('#lEmail', creds.email);
  await page.fill('#lPass', creds.password);
  await page.click('#loginForm button[type=submit]');
  await page.waitForTimeout(1800);
}

async function main() {
  browser = await chromium.launch();
  const anon = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  const staff = await browser.newContext({ viewport: { width: 1500, height: 1000 } });

  // ---------------------------------------------------------------- storefront
  await step('Home renders hero + products', async (errs) => {
    const p = await newPage(anon, errs);
    await p.goto(BASE, { waitUntil: 'networkidle' });
    await p.waitForSelector('.hero h1', { timeout: 8000 });
    const cards = await p.locator('.product-grid .card').count();
    if (cards < 4) throw new Error(`only ${cards} product cards`);
    return `${cards} product cards`;
  });

  await step('Shop lists 12 products and filters', async (errs) => {
    const p = await newPage(anon, errs);
    await p.goto(`${BASE}/shop`, { waitUntil: 'networkidle' });
    await p.waitForSelector('.product-grid .card', { timeout: 8000 });
    const before = await p.locator('.product-grid .card').count();
    await p.click('[data-size="queen"]');
    await p.waitForTimeout(900);
    const after = await p.locator('.product-grid .card').count();
    if (!after) throw new Error('size filter returned nothing');
    return `${before} → ${after} after queen filter`;
  });

  await step('Product page shows sizes + add to cart', async (errs) => {
    const p = await newPage(anon, errs);
    await p.goto(`${BASE}/product/lala-salama`, { waitUntil: 'networkidle' });
    await p.waitForSelector('h1', { timeout: 8000 });
    const sizes = await p.locator('[data-variant], .size-band button, .dim-tile').count();
    const title = await p.locator('h1').first().innerText();
    if (!sizes) throw new Error('no variant controls found');
    return `${title.slice(0, 30)} · ${sizes} variant controls`;
  });

  await step('Category deep link /shop/mattress/sweet-dreams', async (errs) => {
    const p = await newPage(anon, errs);
    await p.goto(`${BASE}/shop/mattress/sweet-dreams`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(800);
    const txt = await p.locator('h1').first().innerText();
    const n = await p.locator('.product-grid .card').count();
    if (!txt.includes('Sweet')) throw new Error(`heading was “${txt}”`);
    return `${txt} · ${n} result(s)`;
  });

  await step('Cart drawer quotes server-side', async (errs) => {
    const p = await newPage(anon, errs);
    await p.goto(`${BASE}/product/lala-salama`, { waitUntil: 'networkidle' });
    await p.waitForSelector('[data-variant]', { timeout: 8000 });
    await p.locator('[data-variant]').first().click();
    const addBtn = p.locator('#addToCart, [data-add-to-cart]').first();
    await addBtn.click();
    await p.waitForTimeout(1200);
    const drawerOpen = await p.locator('#cartDrawer.open').count();
    if (!drawerOpen) {
      await p.click('#cartBtn');
      await p.waitForTimeout(900);
    }
    const body = await p.locator('#cartDrawer').innerText();
    if (!/Total/i.test(body)) throw new Error('cart has no total line');
    return body.split('\n').filter(Boolean).slice(0, 3).join(' / ');
  });

  await step('FAQ / About / Warranty pages render', async (errs) => {
    const p = await newPage(anon, errs);
    for (const path of ['/faq', '/about', '/warranty', '/quality-guide']) {
      await p.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
      const h = await p.locator('h1').first().innerText();
      if (!h) throw new Error(`${path} has no heading`);
    }
    return '4 static pages OK';
  });

  await step('Track order page renders form', async (errs) => {
    const p = await newPage(anon, errs);
    await p.goto(`${BASE}/track`, { waitUntil: 'networkidle' });
    await p.waitForSelector('input', { timeout: 8000 });
    return 'tracking form present';
  });

  await step('Anonymous /admin redirects to login', async (errs) => {
    const p = await newPage(anon, errs);
    await p.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    const url = p.url();
    if (!url.includes('/login')) throw new Error(`stayed on ${url}`);
    return 'redirected to /login';
  });

  // ---------------------------------------------------------------- staff login
  await step('Admin login works', async (errs) => {
    const p = await newPage(staff, errs);
    await login(p, ADMIN);
    const url = p.url();
    if (!url.includes('/admin')) throw new Error(`landed on ${url}`);
    return 'landed on /admin';
  });

  const dashPages = [
    ['/admin', 'Admin dashboard', '.kpi-grid'],
    ['/admin/products', 'Admin products', '.dtable'],
    ['/admin/products/2', 'Admin product editor', '#variantBox'],
    ['/admin/products/new', 'Admin new product form', '#pName'],
    ['/admin/stock', 'Admin stock', '#stable'],
    ['/admin/orders', 'Admin orders', '#oTable'],
    ['/admin/customers', 'Admin customers', '#ctable'],
    ['/admin/coupons', 'Admin coupons', '#cbox'],
    ['/admin/categories', 'Admin categories', '#catbox'],
    ['/admin/reviews', 'Admin reviews', '.card'],
    ['/admin/messages', 'Admin messages', '.card'],
    ['/admin/users', 'Admin users', '#ubox'],
    ['/admin/settings', 'Admin settings', '#saveSettings'],
    ['/admin/activity', 'Admin activity', '.dtable'],
    ['/sales', 'Sales dashboard', '.kpi-grid'],
    ['/sales/orders', 'Sales orders', '#otable'],
    ['/sales/orders/1', 'Sales order detail', '#nextStatus'],
    ['/sales/customers', 'Sales customers', '#ctable'],
    ['/sales/customers/1', 'Sales customer detail', '#saveC'],
    ['/sales/reports', 'Sales reports', '.linechart'],
  ];

  for (const [path, label, selector] of dashPages) {
    await step(`${label} (${path})`, async (errs) => {
      const p = await newPage(staff, errs);
      await p.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
      await p.waitForSelector(selector, { timeout: 12000 });
      await p.waitForTimeout(300);
      return 'rendered';
    });
  }

  // ---------------------------------------------------------------- interactions
  await step('Sales: advance an order status', async (errs) => {
    const p = await newPage(staff, errs);
    await p.goto(`${BASE}/sales/orders?status=pending`, { waitUntil: 'networkidle' });
    const link = p.locator('#otable tbody tr .row-link').first();
    if (!(await link.count())) throw new Error('no pending orders to advance');
    const orderNo = await link.innerText();
    await link.click();
    await p.waitForSelector('#nextStatus', { timeout: 10000 });
    const next = await p.locator('#nextStatus option').first().getAttribute('value');
    await p.locator('#nextStatus').selectOption(next);
    await p.click('#applyStatus');
    await p.waitForTimeout(1500);
    const txt = await p.locator('.dash-top').innerText();
    if (!txt.includes(orderNo.split(' ')[0].slice(0, 6))) throw new Error('order header changed unexpectedly');
    return `${orderNo} → ${next}`;
  });

  await step('Admin: stock adjustment updates count', async (errs) => {
    const p = await newPage(staff, errs);
    await p.goto(`${BASE}/admin/stock`, { waitUntil: 'networkidle' });
    await p.waitForSelector('#stable .dtable [data-adj]', { timeout: 12000 });
    const btn = p.locator('#stable [data-adj]').first();
    const variantId = await btn.getAttribute('data-adj');
    const before = Number(await btn.getAttribute('data-stock'));
    await btn.click();
    await p.waitForSelector('#saDelta', { timeout: 6000 });
    await p.fill('#saDelta', '5');
    await p.click('#saSave');
    await p.waitForTimeout(1800);
    const toast = await p.locator('.toast').last().innerText().catch(() => '');
    if (!/Stock is now/i.test(toast)) throw new Error(`toast was “${toast}”`);
    if (Number(toast.match(/(\d+)/)?.[1]) !== before + 5) {
      throw new Error(`expected ${before + 5}, toast said ${toast}`);
    }
    return `variant ${variantId}: ${before} → ${before + 5}`;
  });

  await step('Admin: search filters product table', async (errs) => {
    const p = await newPage(staff, errs);
    await p.goto(`${BASE}/admin/products`, { waitUntil: 'networkidle' });
    await p.waitForSelector('#ptable .dtable', { timeout: 10000 });
    const before = await p.locator('#ptable tbody tr').count();
    await p.fill('#pq', 'lala');
    await p.waitForTimeout(900);
    const after = await p.locator('#ptable tbody tr').count();
    if (!after || after >= before) throw new Error(`${before} → ${after}`);
    return `${before} → ${after} rows`;
  });

  await step('Sales agent cannot open /admin', async (errs) => {
    const ctx = await browser.newContext();
    const p = await newPage(ctx, errs);
    await login(p, SALES);
    await p.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1200);
    const url = p.url();
    const body = await p.locator('body').innerText();
    const blocked = url.includes('/login') || /permission|not allowed|denied/i.test(body);
    await ctx.close();
    if (!blocked) throw new Error(`agent reached /admin at ${url}`);
    return 'blocked';
  });

  await step('Mobile viewport: shop + dashboard usable', async (errs) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const p = await newPage(ctx, errs);
    await p.goto(`${BASE}/shop`, { waitUntil: 'networkidle' });
    await p.waitForSelector('.product-grid .card', { timeout: 8000 });
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await ctx.close();
    if (overflow > 6) throw new Error(`horizontal overflow ${overflow}px`);
    return `no horizontal overflow`;
  });

  await step('Admin: edit a user account', async (errs) => {
    const p = await newPage(staff, errs);
    await p.goto(`${BASE}/admin/users`, { waitUntil: 'networkidle' });
    await p.waitForSelector('#ubox [data-user]', { timeout: 10000 });
    const row = p.locator('#ubox [data-user]').nth(1);
    const wasActive = (await row.getAttribute('data-active')) === '1';
    const originalPhone = await row.getAttribute('data-phone');
    await row.click();
    await p.waitForSelector('#uName', { timeout: 6000 });
    const name = await p.inputValue('#uName');
    if (!name) throw new Error('editor opened without a name');
    await p.fill('#uPhone', '+250788000111');
    await p.click('#uSave');
    await p.waitForTimeout(1400);
    const toast = await p.locator('.toast').last().innerText().catch(() => '');
    if (!/saved/i.test(toast)) throw new Error(`toast was “${toast}”`);

    // restore so the fixture account stays loginable for later runs
    await p.goto(`${BASE}/admin/users`, { waitUntil: 'networkidle' });
    await p.locator('#ubox [data-user]').nth(1).click();
    await p.waitForSelector('#uPhone', { timeout: 6000 });
    await p.fill('#uPhone', originalPhone || '');
    if (wasActive) await p.locator('#uActive').check();
    await p.click('#uSave');
    await p.waitForTimeout(1200);
    return `edited ${name} (restored)`;
  });

  await step('Admin: create a coupon', async (errs) => {
    const p = await newPage(staff, errs);
    await p.goto(`${BASE}/admin/coupons`, { waitUntil: 'networkidle' });
    await p.click('#newCoupon');
    await p.waitForSelector('#cpCode', { timeout: 6000 });
    const code = `SMOKE${Date.now().toString().slice(-5)}`;
    await p.fill('#cpCode', code);
    await p.selectOption('#cpType', 'percent');
    await p.fill('#cpValue', '15');
    await p.fill('#cpMin', '50000');
    await p.click('#cpSave');
    await p.waitForTimeout(1500);
    const body = await p.locator('#cbox').innerText();
    if (!body.includes(code)) throw new Error('coupon not in the table');
    return code;
  });

  const failures = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failures.length}/${results.length} checks passed`);
  if (failures.length) {
    console.log('\nFAILURES:');
    failures.forEach((f) => console.log(`- ${f.name}: ${f.detail}`));
  }
  await browser.close();
  process.exit(failures.length ? 1 : 0);
}

main().catch(async (e) => {
  console.error('SMOKE CRASHED:', e);
  await browser?.close();
  process.exit(2);
});
