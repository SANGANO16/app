// server/routes/admin.js — catalogue, stock, coupons, users, settings (admin only)
import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { all, get, run, tx, getSetting, setSetting, ROOT } from '../db.js';
import { asyncHandler } from '../lib/asyncHandler.js';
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
adminRouter.get('/overview', asyncHandler(async (_req, res) => {
  const lowStock = await all(
    `SELECT v.id, v.sku, v.label, v.stock, v.low_stock_threshold, p.name AS product_name, p.image
     FROM variants v JOIN products p ON p.id = v.product_id
     WHERE v.stock <= v.low_stock_threshold AND v.is_active = 1 AND p.is_active = 1
     ORDER BY v.stock ASC LIMIT 12`
  );
  const counts = {
    products: (await get('SELECT COUNT(*) c FROM products')).c,
    activeProducts: (await get('SELECT COUNT(*) c FROM products WHERE is_active = 1')).c,
    variants: (await get('SELECT COUNT(*) c FROM variants')).c,
    customers: (await get('SELECT COUNT(*) c FROM customers')).c,
    staff: (await get("SELECT COUNT(*) c FROM users WHERE role != 'client'")).c,
    orders: (await get('SELECT COUNT(*) c FROM orders')).c,
    pendingOrders: (await get("SELECT COUNT(*) c FROM orders WHERE status = 'pending'")).c,
    outOfStock: (await get('SELECT COUNT(*) c FROM variants WHERE stock = 0 AND is_active = 1')).c,
    unreadMessages: (await get('SELECT COUNT(*) c FROM contact_messages WHERE is_read = 0')).c,
    pendingReviews: (await get('SELECT COUNT(*) c FROM reviews WHERE is_approved = 0')).c,
  };
  const revenue = await get(
    `SELECT COALESCE(SUM(o.total),0) AS gross, COALESCE(SUM(o.amount_paid),0) AS collected,
            COALESCE((SELECT SUM(i.qty * i.cost) FROM order_items i JOIN orders oo ON oo.id = i.order_id
                      WHERE oo.status NOT IN ('cancelled','returned')),0) AS cost
     FROM orders o WHERE o.status NOT IN ('cancelled','returned')`
  );
  const inventoryValue = await get('SELECT COALESCE(SUM(stock * cost),0) AS v FROM variants');
  res.json({
    counts,
    revenue,
    inventoryValue: inventoryValue.v,
    lowStock,
    recentActivity: await all('SELECT * FROM activity_log ORDER BY id DESC LIMIT 10'),
  });
}));

// ---------------------------------------------------------------- products
adminRouter.get('/products', asyncHandler(async (req, res) => {
  const { q, category, active } = req.query;
  const where = ['1=1'];
  const params = [];
  if (q) { where.push('(p.name LIKE ? OR p.sku LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
  if (category) { where.push('p.category_slug = ?'); params.push(category); }
  if (active === '1') where.push('p.is_active = 1');
  if (active === '0') where.push('p.is_active = 0');
  const rows = await all(
    `SELECT p.*,
      (SELECT COUNT(*) FROM variants v WHERE v.product_id = p.id) AS variant_count,
      (SELECT COALESCE(SUM(stock),0) FROM variants v WHERE v.product_id = p.id) AS stock_total,
      (SELECT COALESCE(MIN(price),0) FROM variants v WHERE v.product_id = p.id) AS min_price,
      (SELECT COALESCE(MAX(price),0) FROM variants v WHERE v.product_id = p.id) AS max_price
     FROM products p WHERE ${where.join(' AND ')} ORDER BY p.category_slug, p.name`,
    params
  );
  res.json({ items: rows.map((p) => ({ ...p, features: parseJSON(p.features), gallery: parseJSON(p.gallery) })) }));
}));

adminRouter.get('/products/:id', asyncHandler(async (req, res) => {
  const p = await get('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const variants = await all('SELECT * FROM variants WHERE product_id = ? ORDER BY sort_order, id', [p.id]);
  res.json({ product: { ...p, features: parseJSON(p.features), gallery: parseJSON(p.gallery) }, variants });
}));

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

adminRouter.post('/products', asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (!body.name || !body.category_slug) return res.status(400).json({ error: 'name and category are required' });
  if (!await get('SELECT slug FROM categories WHERE slug = ?', [body.category_slug])) {
    return res.status(400).json({ error: 'Unknown category' });
  }
  const now = nowIso();
  const slugBase = slugify(body.slug || body.name);
  let slug = slugBase;
  let n = 1;
  while (await get('SELECT id FROM products WHERE slug = ?', [slug])) slug = `${slugBase}-${++n}`;
  const sku = body.sku || `MTR-${slug.slice(0, 3).toUpperCase()}-${Math.floor(Math.random() * 9000 + 1000)}`;
  const d = productPayload(body);
  const info = await run(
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
    await run(
      `INSERT INTO variants (product_id, sku, label, size, size_label, dimensions, price, cost, stock,
        low_stock_threshold, weight_kg, is_active, sort_order)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, v.sku || `${sku}-${String(i + 1).padStart(2, '0')}`, v.label, v.size || null, v.size_label || null,
        v.dimensions || null, Number(v.price), Number(v.cost || 0), Number(v.stock || 0),
        Number(v.low_stock_threshold ?? 5), v.weight_kg ?? null, v.is_active === false ? 0 : 1, i]
    );
  }
  await logActivity(req, 'product.create', 'product', id, { name: d.name });
  res.status(201).json({ id, slug }));
}));

adminRouter.patch('/products/:id', asyncHandler(async (req, res) => {
  const p = await get('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const d = productPayload(req.body || {}, p);
  await run(
    `UPDATE products SET name=?, name_rw=?, category_slug=?, short_desc=?, description=?, features=?, badge=?,
      image=?, gallery=?, firmness=?, comfort=?, material=?, is_featured=?, is_active=?, updated_at=? WHERE id=?`,
    [d.name, d.name_rw, d.category_slug, d.short_desc, d.description, d.features, d.badge, d.image,
      d.gallery, d.firmness, d.comfort, d.material, d.is_featured, d.is_active, nowIso(), p.id]
  );
  await logActivity(req, 'product.update', 'product', p.id, { name: d.name });
  res.json({ ok: true });
}));

adminRouter.delete('/products/:id', asyncHandler(async (req, res) => {
  const p = await get('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  // Orders keep a snapshot of the item, so a hard delete is safe for history.
  await run('DELETE FROM products WHERE id = ?', [p.id]);
  await logActivity(req, 'product.delete', 'product', p.id, { name: p.name });
  res.json({ ok: true });
}));

adminRouter.post('/upload', upload.single('image'), asyncHandler(async (req, res) => {
// ---------------------------------------------------------------- stock
adminRouter.get('/stock', asyncHandler(async (req, res) => {
  const { q, low } = req.query;
  const where = ['v.is_active = 1'];
  const params = [];
  if (q) { where.push('(p.name LIKE ? OR v.sku LIKE ? OR v.label LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (low === '1') where.push('v.stock <= v.low_stock_threshold');
  const rows = await all(
    `SELECT v.*, p.name AS product_name, p.image, p.category_slug
     FROM variants v JOIN products p ON p.id = v.product_id
     WHERE ${where.join(' AND ')} ORDER BY (v.stock * 1.0 / MAX(v.low_stock_threshold,1)) ASC, p.name LIMIT 300`,
    params
  );
  res.json({ items: rows });
}));

adminRouter.post('/stock/:variantId/adjust', asyncHandler(async (req, res) => {
  const { delta, reason = 'adjustment', note } = req.body || {};
  const d = Math.trunc(Number(delta));
  if (!Number.isFinite(d) || d === 0) return res.status(400).json({ error: 'Enter a non-zero quantity' });
  const v = await get('SELECT * FROM variants WHERE id = ?', [req.params.variantId]);
  if (!v) return res.status(404).json({ error: 'Variant not found' });
  const next = v.stock + d;
  if (next < 0) return res.status(400).json({ error: `Cannot remove ${Math.abs(d)} — only ${v.stock} in stock` });
  await tx(async () => {
    await run('UPDATE variants SET stock = ? WHERE id = ?', [next, v.id]);
    await run(
      `INSERT INTO stock_movements (variant_id, delta, reason, note, user_id, created_at) VALUES (?,?,?,?,?,?)`,
      [v.id, d, reason, note || null, req.user.id, nowIso()]
    );
  });
  await logActivity(req, 'stock.adjust', 'variant', v.id, { delta: d, reason, from: v.stock, to: next });
  res.json({ ok: true, stock: next });
}));

adminRouter.get('/stock/movements', asyncHandler(async (req, res) => {
  const rows = await all(
    `SELECT m.*, v.sku, v.label, p.name AS product_name, u.name AS user_name
     FROM stock_movements m
     JOIN variants v ON v.id = m.variant_id
     JOIN products p ON p.id = v.product_id
     LEFT JOIN users u ON u.id = m.user_id
     ORDER BY m.id DESC LIMIT 100`
  );
  res.json({ items: rows });
}));

  if (!req.file) return res.status(400).json({ error: 'No image uploaded' });
  res.json({ url: `uploads/${req.file.filename}` });
}));

