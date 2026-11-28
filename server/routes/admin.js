// server/routes/admin.js — catalogue, stock, coupons, users, settings (admin only)
import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { all, get, run, tx, getSetting, setSetting, ROOT } from '../db.js';
import { requireRole, hashPassword, publicUser } from '../lib/auth.js';
import { logActivity } from '../lib/log.js';
import { nowIso, slugify } from '../lib/util.js';

export const adminRouter = Router();
adminRouter.use(requireRole('admin'));

const UPLOAD_DIR = path.join(ROOT, 'public', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
    },
  }),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = /^image\/(jpe?g|png|webp|avif|gif)$/.test(file.mimetype);
    cb(ok ? null : new Error('Only JPG, PNG, WEBP, AVIF or GIF images are allowed'), ok);
  },
});

const parseJSON = (v) => { try { return JSON.parse(v); } catch { return []; } };

// ---------------------------------------------------------------- overview
adminRouter.get('/overview', (_req, res) => {
  const lowStock = all(
    `SELECT v.id, v.sku, v.label, v.stock, v.low_stock_threshold, p.name AS product_name, p.image
     FROM variants v JOIN products p ON p.id = v.product_id
     WHERE v.stock <= v.low_stock_threshold AND v.is_active = 1 AND p.is_active = 1
     ORDER BY v.stock ASC LIMIT 12`
  );
  const counts = {
    products: get('SELECT COUNT(*) c FROM products').c,
    activeProducts: get('SELECT COUNT(*) c FROM products WHERE is_active = 1').c,
    variants: get('SELECT COUNT(*) c FROM variants').c,
    customers: get('SELECT COUNT(*) c FROM customers').c,
    staff: get("SELECT COUNT(*) c FROM users WHERE role != 'client'").c,
    orders: get('SELECT COUNT(*) c FROM orders').c,
    pendingOrders: get("SELECT COUNT(*) c FROM orders WHERE status = 'pending'").c,
    outOfStock: get('SELECT COUNT(*) c FROM variants WHERE stock = 0 AND is_active = 1').c,
    unreadMessages: get('SELECT COUNT(*) c FROM contact_messages WHERE is_read = 0').c,
    pendingReviews: get('SELECT COUNT(*) c FROM reviews WHERE is_approved = 0').c,
  };
  const revenue = get(
    `SELECT COALESCE(SUM(o.total),0) AS gross, COALESCE(SUM(o.amount_paid),0) AS collected,
            COALESCE((SELECT SUM(i.qty * i.cost) FROM order_items i JOIN orders oo ON oo.id = i.order_id
                      WHERE oo.status NOT IN ('cancelled','returned')),0) AS cost
     FROM orders o WHERE o.status NOT IN ('cancelled','returned')`
  );
  const inventoryValue = get('SELECT COALESCE(SUM(stock * cost),0) AS v FROM variants');
  res.json({
    counts,
    revenue,
    inventoryValue: inventoryValue.v,
    lowStock,
    recentActivity: all('SELECT * FROM activity_log ORDER BY id DESC LIMIT 10'),
  });
});

// ---------------------------------------------------------------- products
adminRouter.get('/products', (req, res) => {
  const { q, category, active } = req.query;
  const where = ['1=1'];
  const params = [];
  if (q) { where.push('(p.name LIKE ? OR p.sku LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
  if (category) { where.push('p.category_slug = ?'); params.push(category); }
  if (active === '1') where.push('p.is_active = 1');
  if (active === '0') where.push('p.is_active = 0');
  const rows = all(
    `SELECT p.*,
      (SELECT COUNT(*) FROM variants v WHERE v.product_id = p.id) AS variant_count,
      (SELECT COALESCE(SUM(stock),0) FROM variants v WHERE v.product_id = p.id) AS stock_total,
      (SELECT COALESCE(MIN(price),0) FROM variants v WHERE v.product_id = p.id) AS min_price,
      (SELECT COALESCE(MAX(price),0) FROM variants v WHERE v.product_id = p.id) AS max_price
     FROM products p WHERE ${where.join(' AND ')} ORDER BY p.category_slug, p.name`,
    params
  );
  res.json({ items: rows.map((p) => ({ ...p, features: parseJSON(p.features), gallery: parseJSON(p.gallery) })) });
});

adminRouter.get('/products/:id', (req, res) => {
  const p = get('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const variants = all('SELECT * FROM variants WHERE product_id = ? ORDER BY sort_order, id', [p.id]);
  res.json({ product: { ...p, features: parseJSON(p.features), gallery: parseJSON(p.gallery) }, variants });
});

const productPayload = (body, existing = {}) => ({
  name: (body.name ?? existing.name ?? '').trim(),
  name_rw: body.name_rw ?? existing.name_rw ?? null,
  category_slug: body.category_slug ?? existing.category_slug,
  short_desc: body.short_desc ?? existing.short_desc ?? null,
  description: body.description ?? existing.description ?? null,
  features: JSON.stringify(Array.isArray(body.features) ? body.features : parseJSON(existing.features || '[]')),
  badge: body.badge ?? existing.badge ?? null,
  image: body.image ?? existing.image ?? null,
  gallery: JSON.stringify(Array.isArray(body.gallery) ? body.gallery : parseJSON(existing.gallery || '[]')),
  firmness: body.firmness ?? existing.firmness ?? null,
  comfort: body.comfort ?? existing.comfort ?? null,
  material: body.material ?? existing.material ?? null,
  is_featured: body.is_featured != null ? (body.is_featured ? 1 : 0) : (existing.is_featured ?? 0),
  is_active: body.is_active != null ? (body.is_active ? 1 : 0) : (existing.is_active ?? 1),
});

adminRouter.post('/products', (req, res) => {
  const body = req.body || {};
  if (!body.name || !body.category_slug) return res.status(400).json({ error: 'name and category are required' });
  if (!get('SELECT slug FROM categories WHERE slug = ?', [body.category_slug])) {
    return res.status(400).json({ error: 'Unknown category' });
  }
  const now = nowIso();
  const slugBase = slugify(body.slug || body.name);
  let slug = slugBase;
  let n = 1;
  while (get('SELECT id FROM products WHERE slug = ?', [slug])) slug = `${slugBase}-${++n}`;
  const sku = body.sku || `MTR-${slug.slice(0, 3).toUpperCase()}-${Math.floor(Math.random() * 9000 + 1000)}`;
  const d = productPayload(body);
  const info = run(
    `INSERT INTO products (sku,slug,name,name_rw,category_slug,short_desc,description,features,badge,image,gallery,
      firmness,comfort,material,is_featured,is_active,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [sku, slug, d.name, d.name_rw, d.category_slug, d.short_desc, d.description, d.features, d.badge, d.image,
      d.gallery, d.firmness, d.comfort, d.material, d.is_featured, d.is_active, now, now]
  );
  const id = Number(info.lastInsertRowid);
  const variants = Array.isArray(body.variants) ? body.variants : [];
  for (const [i, v] of variants.entries()) {
    if (!v.label || !Number(v.price)) continue;
    run(
      `INSERT INTO variants (product_id, sku, label, size, size_label, dimensions, price, cost, stock,
        low_stock_threshold, weight_kg, is_active, sort_order)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, v.sku || `${sku}-${String(i + 1).padStart(2, '0')}`, v.label, v.size || null, v.size_label || null,
        v.dimensions || null, Number(v.price), Number(v.cost || 0), Number(v.stock || 0),
        Number(v.low_stock_threshold ?? 5), v.weight_kg ?? null, v.is_active === false ? 0 : 1, i]
    );
  }
  logActivity(req, 'product.create', 'product', id, { name: d.name });
  res.status(201).json({ id, slug });
});

adminRouter.patch('/products/:id', (req, res) => {
  const p = get('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const d = productPayload(req.body || {}, p);
  run(
    `UPDATE products SET name=?, name_rw=?, category_slug=?, short_desc=?, description=?, features=?, badge=?,
      image=?, gallery=?, firmness=?, comfort=?, material=?, is_featured=?, is_active=?, updated_at=? WHERE id=?`,
    [d.name, d.name_rw, d.category_slug, d.short_desc, d.description, d.features, d.badge, d.image,
      d.gallery, d.firmness, d.comfort, d.material, d.is_featured, d.is_active, nowIso(), p.id]
  );
  logActivity(req, 'product.update', 'product', p.id, { name: d.name });
  res.json({ ok: true });
});

adminRouter.delete('/products/:id', (req, res) => {
  const p = get('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  // Orders keep a snapshot of the item, so a hard delete is safe for history.
  run('DELETE FROM products WHERE id = ?', [p.id]);
  logActivity(req, 'product.delete', 'product', p.id, { name: p.name });
  res.json({ ok: true });
});

adminRouter.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded' });
  res.json({ url: `uploads/${req.file.filename}` });
});

// ---------------------------------------------------------------- stock
adminRouter.get('/stock', (req, res) => {
  const { q, low } = req.query;
  const where = ['v.is_active = 1'];
  const params = [];
  if (q) { where.push('(p.name LIKE ? OR v.sku LIKE ? OR v.label LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (low === '1') where.push('v.stock <= v.low_stock_threshold');
  const rows = all(
    `SELECT v.*, p.name AS product_name, p.image, p.category_slug
     FROM variants v JOIN products p ON p.id = v.product_id
     WHERE ${where.join(' AND ')} ORDER BY (v.stock * 1.0 / MAX(v.low_stock_threshold,1)) ASC, p.name LIMIT 300`,
    params
  );
  res.json({ items: rows });
});

adminRouter.post('/stock/:variantId/adjust', (req, res) => {
  const { delta, reason = 'adjustment', note } = req.body || {};
  const d = Math.trunc(Number(delta));
  if (!Number.isFinite(d) || d === 0) return res.status(400).json({ error: 'Enter a non-zero quantity' });
  const v = get('SELECT * FROM variants WHERE id = ?', [req.params.variantId]);
  if (!v) return res.status(404).json({ error: 'Variant not found' });
  const next = v.stock + d;
  if (next < 0) return res.status(400).json({ error: `Cannot remove ${Math.abs(d)} — only ${v.stock} in stock` });
  tx(() => {
    run('UPDATE variants SET stock = ? WHERE id = ?', [next, v.id]);
    run(
      `INSERT INTO stock_movements (variant_id, delta, reason, note, user_id, created_at) VALUES (?,?,?,?,?,?)`,
      [v.id, d, reason, note || null, req.user.id, nowIso()]
    );
  });
  logActivity(req, 'stock.adjust', 'variant', v.id, { delta: d, reason, from: v.stock, to: next });
  res.json({ ok: true, stock: next });
});

adminRouter.get('/stock/movements', (req, res) => {
  const rows = all(
    `SELECT m.*, v.sku, v.label, p.name AS product_name, u.name AS user_name
     FROM stock_movements m
     JOIN variants v ON v.id = m.variant_id
     JOIN products p ON p.id = v.product_id
     LEFT JOIN users u ON u.id = m.user_id
     ORDER BY m.id DESC LIMIT 100`
  );
  res.json({ items: rows });
});

// ---------------------------------------------------------------- variants
adminRouter.post('/products/:id/variants', (req, res) => {
  const p = get('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const b = req.body || {};
  if (!b.label || !b.price) return res.status(400).json({ error: 'label and price are required' });
  const sku = b.sku || `${p.sku}-${Math.floor(Math.random() * 9000 + 1000)}`;
  const info = run(
    `INSERT INTO variants (product_id, sku, label, size, size_label, dimensions, price, cost, stock,
      low_stock_threshold, weight_kg, is_active, sort_order)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?)`,
    [p.id, sku, b.label, b.size || null, b.size_label || null, b.dimensions || null, Number(b.price),
      Number(b.cost || 0), Number(b.stock || 0), Number(b.low_stock_threshold ?? 5), b.weight_kg ?? null,
      Number(b.sort_order || 99)]
  );
  logActivity(req, 'variant.create', 'variant', Number(info.lastInsertRowid), { product: p.name });
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

adminRouter.patch('/variants/:id', (req, res) => {
  const v = get('SELECT * FROM variants WHERE id = ?', [req.params.id]);
  if (!v) return res.status(404).json({ error: 'Variant not found' });
  const b = req.body || {};
  run(
    `UPDATE variants SET label=?, size=?, size_label=?, dimensions=?, price=?, cost=?, low_stock_threshold=?,
      weight_kg=?, is_active=? WHERE id=?`,
    [b.label ?? v.label, b.size ?? v.size, b.size_label ?? v.size_label, b.dimensions ?? v.dimensions,
      b.price != null ? Number(b.price) : v.price, b.cost != null ? Number(b.cost) : v.cost,
      b.low_stock_threshold != null ? Number(b.low_stock_threshold) : v.low_stock_threshold,
      b.weight_kg ?? v.weight_kg, b.is_active != null ? (b.is_active ? 1 : 0) : v.is_active, v.id]
  );
  logActivity(req, 'variant.update', 'variant', v.id, { sku: v.sku });
  res.json({ ok: true });
});

adminRouter.delete('/variants/:id', (req, res) => {
  const v = get('SELECT * FROM variants WHERE id = ?', [req.params.id]);
  if (!v) return res.status(404).json({ error: 'Variant not found' });
  run('UPDATE variants SET is_active = 0 WHERE id = ?', [v.id]);
  logActivity(req, 'variant.archive', 'variant', v.id, { sku: v.sku });
  res.json({ ok: true });
});

// ---------------------------------------------------------------- categories
adminRouter.get('/categories', (_req, res) => {
  res.json({ items: all('SELECT * FROM categories ORDER BY sort_order') });
});

adminRouter.post('/categories', (req, res) => {
  const b = req.body || {};
  if (!b.slug || !b.name) return res.status(400).json({ error: 'slug and name are required' });
  run(
    `INSERT INTO categories (slug,name,name_rw,kind,parent_slug,image,description,sort_order,is_active)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [slugify(b.slug), b.name, b.name_rw || null, b.kind || 'group', b.parent_slug || null, b.image || null,
      b.description || null, Number(b.sort_order || 99), b.is_active === false ? 0 : 1]
  );
  res.status(201).json({ ok: true });
});

adminRouter.patch('/categories/:slug', (req, res) => {
  const c = get('SELECT * FROM categories WHERE slug = ?', [req.params.slug]);
  if (!c) return res.status(404).json({ error: 'Category not found' });
  const b = req.body || {};
  run(
    `UPDATE categories SET name=?, name_rw=?, image=?, description=?, sort_order=?, is_active=? WHERE slug=?`,
    [b.name ?? c.name, b.name_rw ?? c.name_rw, b.image ?? c.image, b.description ?? c.description,
      b.sort_order != null ? Number(b.sort_order) : c.sort_order,
      b.is_active != null ? (b.is_active ? 1 : 0) : c.is_active, c.slug]
  );
  res.json({ ok: true });
});

// ---------------------------------------------------------------- coupons
adminRouter.get('/coupons', (_req, res) => {
  res.json({ items: all('SELECT * FROM coupons ORDER BY id DESC') });
});

adminRouter.post('/coupons', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.type || !b.value) return res.status(400).json({ error: 'code, type and value are required' });
  if (get('SELECT id FROM coupons WHERE code = ? COLLATE NOCASE', [b.code])) {
    return res.status(409).json({ error: 'That coupon code already exists' });
  }
  run(
    `INSERT INTO coupons (code,type,value,min_subtotal,max_uses,used_count,starts_at,expires_at,is_active,created_at)
     VALUES (?,?,?,?,?,0,?,?,?,?)`,
    [String(b.code).toUpperCase(), b.type, Number(b.value), Number(b.min_subtotal || 0),
      b.max_uses ? Number(b.max_uses) : null, b.starts_at || nowIso(), b.expires_at || null,
      b.is_active === false ? 0 : 1, nowIso()]
  );
  logActivity(req, 'coupon.create', 'coupon', b.code);
  res.status(201).json({ ok: true });
});

adminRouter.patch('/coupons/:id', (req, res) => {
  const c = get('SELECT * FROM coupons WHERE id = ?', [req.params.id]);
  if (!c) return res.status(404).json({ error: 'Coupon not found' });
  const b = req.body || {};
  run('UPDATE coupons SET is_active=?, max_uses=?, value=?, expires_at=? WHERE id=?', [
    b.is_active != null ? (b.is_active ? 1 : 0) : c.is_active,
    b.max_uses != null ? Number(b.max_uses) : c.max_uses,
    b.value != null ? Number(b.value) : c.value,
    b.expires_at !== undefined ? b.expires_at : c.expires_at,
    c.id,
  ]);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- users & staff
adminRouter.get('/users', (_req, res) => {
  const rows = all('SELECT * FROM users ORDER BY role, name');
  res.json({
    items: rows.map((u) => ({
      ...publicUser(u),
      orderCount: get('SELECT COUNT(*) c FROM orders WHERE assigned_to = ?', [u.id]).c,
    })),
  });
});

adminRouter.post('/users', (req, res) => {
  const { name, email, phone, role, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'name, email and password are required' });
  if (!['client', 'sales', 'admin'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
  if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  if (get('SELECT id FROM users WHERE email = ?', [String(email).toLowerCase()])) {
    return res.status(409).json({ error: 'Email already in use' });
  }
  const now = nowIso();
  const info = run(
    `INSERT INTO users (name,email,phone,password_hash,role,is_active,created_at,updated_at) VALUES (?,?,?,?,?,1,?,?)`,
    [name, String(email).toLowerCase(), phone || null, hashPassword(password), role, now, now]
  );
  logActivity(req, 'user.create', 'user', Number(info.lastInsertRowid), { role, email });
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

adminRouter.patch('/users/:id', (req, res) => {
  const u = get('SELECT * FROM users WHERE id = ?', [req.params.id]);
  if (!u) return res.status(404).json({ error: 'User not found' });
  const b = req.body || {};
  if (u.id === req.user.id && b.is_active === false) {
    return res.status(400).json({ error: 'You cannot deactivate your own account' });
  }
  if (u.id === req.user.id && b.role && b.role !== 'admin') {
    return res.status(400).json({ error: 'You cannot remove your own admin role' });
  }
  run(
    `UPDATE users SET name=?, phone=?, role=?, is_active=?, password_hash=?, updated_at=? WHERE id=?`,
    [b.name ?? u.name, b.phone ?? u.phone, b.role ?? u.role,
      b.is_active != null ? (b.is_active ? 1 : 0) : u.is_active,
      b.password ? hashPassword(b.password) : u.password_hash, nowIso(), u.id]
  );
  logActivity(req, 'user.update', 'user', u.id, { role: b.role, active: b.is_active });
  res.json({ ok: true });
});

// ---------------------------------------------------------------- settings
adminRouter.get('/settings', (_req, res) => {
  res.json({
    store: getSetting('store', {}),
    commerce: getSetting('commerce', {}),
    roles: getSetting('roles', {}),
  });
});

adminRouter.patch('/settings', (req, res) => {
  const b = req.body || {};
  if (b.store) setSetting('store', { ...getSetting('store', {}), ...b.store });
  if (b.commerce) setSetting('commerce', { ...getSetting('commerce', {}), ...b.commerce });
  if (b.roles) setSetting('roles', { ...getSetting('roles', {}), ...b.roles });
  logActivity(req, 'settings.update', 'settings');
  res.json({ ok: true, store: getSetting('store', {}), commerce: getSetting('commerce', {}) });
});

// ---------------------------------------------------------------- moderation
adminRouter.get('/reviews', (_req, res) => {
  res.json({
    items: all(
      `SELECT r.*, p.name AS product_name FROM reviews r JOIN products p ON p.id = r.product_id
       ORDER BY r.is_approved ASC, r.created_at DESC LIMIT 200`
    ),
  });
});

adminRouter.patch('/reviews/:id', (req, res) => {
  const r = get('SELECT * FROM reviews WHERE id = ?', [req.params.id]);
  if (!r) return res.status(404).json({ error: 'Review not found' });
  const approve = req.body?.is_approved ? 1 : 0;
  run('UPDATE reviews SET is_approved = ? WHERE id = ?', [approve, r.id]);
  run(
    `UPDATE products SET
      rating = COALESCE((SELECT ROUND(AVG(rating),1) FROM reviews x WHERE x.product_id = products.id AND x.is_approved = 1), 0),
      review_count = COALESCE((SELECT COUNT(*) FROM reviews x WHERE x.product_id = products.id AND x.is_approved = 1), 0)
     WHERE id = ?`,
    [r.product_id]
  );
  logActivity(req, 'review.moderate', 'review', r.id, { approved: !!approve });
  res.json({ ok: true });
});

adminRouter.delete('/reviews/:id', (req, res) => {
  run('DELETE FROM reviews WHERE id = ?', [Number(req.params.id)]);
  res.json({ ok: true });
});

adminRouter.get('/messages', (_req, res) => {
  res.json({ items: all('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 200') });
});

adminRouter.patch('/messages/:id', (req, res) => {
  run('UPDATE contact_messages SET is_read = 1 WHERE id = ?', [Number(req.params.id)]);
  res.json({ ok: true });
});

adminRouter.get('/activity', (_req, res) => {
  res.json({ items: all('SELECT * FROM activity_log ORDER BY id DESC LIMIT 200') });
});

/** CSV export of any report the admin is looking at. */
adminRouter.get('/export/:report.csv', (req, res) => {
  const map = {
    products: `SELECT p.sku, p.name, p.category_slug, v.sku AS variant_sku, v.label, v.price, v.cost, v.stock
               FROM products p JOIN variants v ON v.product_id = p.id ORDER BY p.name, v.sort_order`,
    orders: `SELECT order_no, created_at, customer_name, customer_phone, city, channel, status, payment_status,
             subtotal, discount, delivery_fee, total, amount_paid, assigned_to
             FROM orders ORDER BY created_at DESC`,
    customers: `SELECT id, name, email, phone, city, address, created_at FROM customers ORDER BY created_at DESC`,
    stock: `SELECT p.name, v.sku, v.label, v.stock, v.low_stock_threshold, v.price
            FROM variants v JOIN products p ON p.id = v.product_id ORDER BY v.stock ASC`,
  };
  const sql = map[req.params.report];
  if (!sql) return res.status(404).json({ error: 'Unknown report' });
  const rows = all(sql);
  const headers = rows.length ? Object.keys(rows[0]) : ['empty'];
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="mtr-${req.params.report}-${Date.now()}.csv"`);
  res.send(`\uFEFF${csv}`);
});
