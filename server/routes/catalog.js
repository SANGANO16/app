// server/routes/catalog.js — public storefront catalogue + search
import { Router } from 'express';
import { all, get, getSetting, run } from '../db.js';

export const catalogRouter = Router();

const parseProduct = (p) => ({
  ...p,
  features: safeJson(p.features, []),
  gallery: safeJson(p.gallery, []),
  is_featured: !!p.is_featured,
  is_active: !!p.is_active,
  minPrice: p.min_price,
  maxPrice: p.max_price,
  stockTotal: p.stock_total ?? 0,
  inStock: (p.stock_total ?? 0) > 0,
});

function safeJson(v, fallback) {
  try { return JSON.parse(v); } catch { return fallback; }
}

const PRODUCT_SELECT = `
  SELECT p.*,
    (SELECT COALESCE(MIN(price),0) FROM variants v WHERE v.product_id = p.id AND v.is_active = 1) AS min_price,
    (SELECT COALESCE(MAX(price),0) FROM variants v WHERE v.product_id = p.id AND v.is_active = 1) AS max_price,
    (SELECT COALESCE(SUM(stock),0) FROM variants v WHERE v.product_id = p.id AND v.is_active = 1) AS stock_total
  FROM products p
`;

catalogRouter.get('/settings', (_req, res) => {
  res.json({
    store: getSetting('store', {}),
    commerce: getSetting('commerce', {}),
  });
});

catalogRouter.get('/categories', (_req, res) => {
  const rows = all(`SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order`);
  const groups = rows.filter((r) => r.kind === 'group').map((g) => ({
    ...g,
    children: rows.filter((r) => r.parent_slug === g.slug),
    productCount: get(
      `SELECT COUNT(*) AS c FROM products p WHERE p.is_active = 1 AND (
         p.category_slug = ? OR p.category_slug IN (SELECT slug FROM categories WHERE parent_slug = ?))`,
      [g.slug, g.slug]
    ).c,
  }));
  res.json(groups);
});

/**
 * GET /api/catalog/products
 * ?category=mattress&type=plain-foam&q=prestige&min=&max=&size=queen&sort=price_asc|price_desc|newest|rating&page=1&limit=12&featured=1
 */
catalogRouter.get('/products', (req, res) => {
  const {
    category, type, q, min, max, size, featured, sort = 'recommended', page = '1', limit = '12', inStock,
  } = req.query;
  const where = ['p.is_active = 1'];
  const params = [];

  if (category) {
    where.push('(p.category_slug = ? OR p.category_slug IN (SELECT slug FROM categories WHERE parent_slug = ?))');
    params.push(category, category);
  }
  if (type) { where.push('p.category_slug = ?'); params.push(type); }
  if (q) {
    where.push('(p.name LIKE ? OR p.name_rw LIKE ? OR p.short_desc LIKE ? OR p.sku LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (featured === '1') where.push('p.is_featured = 1');
  if (min) { where.push('EXISTS (SELECT 1 FROM variants v WHERE v.product_id=p.id AND v.price >= ?)'); params.push(Number(min)); }
  if (max) { where.push('EXISTS (SELECT 1 FROM variants v WHERE v.product_id=p.id AND v.price <= ?)'); params.push(Number(max)); }
  if (size) { where.push('EXISTS (SELECT 1 FROM variants v WHERE v.product_id=p.id AND v.size = ?)'); params.push(size); }
  if (inStock === '1') where.push('(SELECT SUM(stock) FROM variants v WHERE v.product_id=p.id) > 0');

  const orderBy = {
    price_asc: 'min_price ASC',
    price_desc: 'min_price DESC',
    newest: 'p.created_at DESC, p.id DESC',
    rating: 'p.rating DESC, p.review_count DESC',
    name: 'p.name ASC',
    recommended: 'p.is_featured DESC, p.rating DESC, p.id ASC',
  }[sort] || 'p.id ASC';

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(60, Math.max(1, Number(limit) || 12));
  const whereSql = `WHERE ${where.join(' AND ')}`;

  const total = get(`SELECT COUNT(*) AS c FROM products p ${whereSql}`, params).c;
  const rows = all(
    `${PRODUCT_SELECT} ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    [...params, pageSize, (pageNum - 1) * pageSize]
  );

  res.json({
    items: rows.map(parseProduct),
    total,
    page: pageNum,
    pages: Math.max(1, Math.ceil(total / pageSize)),
    limit: pageSize,
  });
});

catalogRouter.get('/products/:slug', (req, res) => {
  const p = get(`${PRODUCT_SELECT} WHERE p.slug = ? AND p.is_active = 1`, [req.params.slug]);
  if (!p) return res.status(404).json({ error: 'Product not found' });

  const product = parseProduct(p);
  const variants = all(
    `SELECT id, sku, label, size, size_label, dimensions, price, stock, is_active
     FROM variants WHERE product_id = ? AND is_active = 1 ORDER BY sort_order`,
    [p.id]
  );
  const reviews = all(
    `SELECT id, customer_name, rating, comment, created_at FROM reviews
     WHERE product_id = ? AND is_approved = 1 ORDER BY created_at DESC LIMIT 20`,
    [p.id]
  );
  const related = all(
    `${PRODUCT_SELECT} WHERE p.is_active = 1 AND p.id != ? AND p.category_slug = ? ORDER BY p.rating DESC LIMIT 4`,
    [p.id, p.category_slug]
  ).map(parseProduct);
  const category = get('SELECT * FROM categories WHERE slug = ?', [p.category_slug]);

  res.json({ product, variants, reviews, related, category });
});

/** Facets used by the storefront filter sidebar. */
catalogRouter.get('/facets', (_req, res) => {
  const sizes = all(`SELECT DISTINCT size FROM variants WHERE size IS NOT NULL AND size != 'one-size' ORDER BY size`);
  const price = get(`SELECT COALESCE(MIN(price),0) AS min, COALESCE(MAX(price),0) AS max FROM variants`);
  const types = all(`SELECT slug, name, name_rw FROM categories WHERE kind='type' AND is_active=1 ORDER BY sort_order`);
  res.json({ sizes: sizes.map((s) => s.size), price, types });
});

catalogRouter.post('/reviews', (req, res) => {
  const { productId, name, rating, comment } = req.body || {};
  if (!productId || !name || !rating) return res.status(400).json({ error: 'name, rating and productId are required' });
  const r = Math.min(5, Math.max(1, Number(rating)));
  if (!get('SELECT id FROM products WHERE id = ?', [productId])) {
    return res.status(404).json({ error: 'Product not found' });
  }
  run(
    `INSERT INTO reviews (product_id, customer_name, rating, comment, is_approved, created_at)
     VALUES (?,?,?,?,0,?)`,
    [Number(productId), String(name).slice(0, 80), r, String(comment || '').slice(0, 600), new Date().toISOString()]
  );
  res.status(201).json({ ok: true, message: 'Thank you — your review is awaiting moderation.' });
});

catalogRouter.post('/contact', (req, res) => {
  const { name, email, phone, message } = req.body || {};
  if (!name || !message) return res.status(400).json({ error: 'name and message are required' });
  run(
    `INSERT INTO contact_messages (name,email,phone,message,is_read,created_at) VALUES (?,?,?,?,0,?)`,
    [name, email || null, phone || null, String(message).slice(0, 2000), new Date().toISOString()]
  );
  res.status(201).json({ ok: true, message: 'Message received — we will call you back.' });
});
