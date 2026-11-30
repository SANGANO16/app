// server/seed.js — builds the catalogue + accounts (+ optional demo orders)
// usage: node server/seed.js [--force] [--demo]
import {
  db, run, get, all, migrate, setSetting, tx, getSetting,
} from './db.js';
import {
  CATEGORIES, MATTRESS_FAMILIES, COVER_BANDS, COVER_IMAGE, PILLOWS,
  ACCESSORIES, SETTINGS_DEFAULTS,
} from './seed-data.js';
import { hashPassword } from './lib/auth.js';
import { makeOrderNo, nowIso, addDaysIso, slugify } from './lib/util.js';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const DEMO = args.includes('--demo');

const SIZE_META = {
  'Single (Regular)': { size: 'single', dims: ['190 x 90 x 8', '190 x 90 x 10', '190 x 90 x 13', '190 x 90 x 15', '190 x 90 x 20', '190 x 90 x 25', '190 x 90 x 30'] },
  'Double (Regular)': { size: 'double', dims: ['190 x 120 x 10', '190 x 120 x 13', '190 x 120 x 15', '190 x 120 x 20', '190 x 120 x 25', '190 x 120 x 30'] },
  'Double (Large)': { size: 'double', dims: ['190 x 140 x 10', '190 x 140 x 13', '190 x 140 x 15', '190 x 140 x 20', '190 x 140 x 25', '190 x 140 x 30'] },
  'Queen (Large)': { size: 'queen', dims: ['190 x 160 x 13', '190 x 160 x 15', '190 x 160 x 20', '190 x 160 x 25', '190 x 160 x 30'] },
  'Queen (Super)': { size: 'queen', dims: ['190 x 180 x 15', '190 x 180 x 20', '190 x 180 x 25', '190 x 180 x 30'] },
  'King (Regular)': { size: 'king', dims: ['200 x 180 x 15', '200 x 180 x 20', '200 x 180 x 25', '200 x 180 x 30'] },
  'King (Super)': { size: 'king', dims: ['200 x 200 x 15', '200 x 200 x 20', '200 x 200 x 25', '200 x 200 x 30'] },
};

const THICKNESS_MULTIPLIER = { 8: 0.78, 10: 0.88, 13: 1.0, 15: 1.08, 20: 1.22, 25: 1.36, 30: 1.5 };

function costFromPrice(price, ratio) {
  return Math.round((price * ratio) / 500) * 500;
}

function thicknessOf(dims) {
  const parts = String(dims).split('x').map((s) => parseInt(s.trim(), 10));
  return parts[2] || 13;
}

/** deterministic pseudo-random so seeds are reproducible */
function rng(seedStr) {
  let h = crypto.createHash('sha256').update(seedStr).digest();
  let i = 0;
  return () => {
    if (i >= h.length) { h = crypto.createHash('sha256').update(h).digest(); i = 0; }
    return h[i++] / 256;
  };
}

async function wipe() {
  const tables = [
    'order_items', 'payments', 'orders', 'stock_movements', 'variants', 'products',
    'reviews', 'categories', 'customers', 'contact_messages', 'activity_log',
    'coupons', 'users', 'settings',
  ];
  await run('PRAGMA foreign_keys = OFF;');
  for (const t of tables) await run(`DELETE FROM ${t};`);
  await run(`DELETE FROM sqlite_sequence WHERE name IN (${tables.map((t) => `'${t}'`).join(',')});`);
  await run('PRAGMA foreign_keys = ON;');
}

export async function seed({ demo = DEMO, force = FORCE } = {}) {
  await migrate();
  const row = await get('SELECT COUNT(*) AS c FROM products');
  const hasProducts = Number(row?.c) > 0;
  if (hasProducts && !force) {
    console.log('Database already seeded — pass --force to rebuild.');
    return { skipped: true };
  }
  if (force) await wipe();

  const NOW = nowIso();
  await setSetting('jwt_secret', process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex'));
  for (const [k, v] of Object.entries(SETTINGS_DEFAULTS)) await setSetting(k, v);

  // ---------- users ----------
  const staff = [
    { name: 'MTR Administrator', email: 'admin@mtr.rw', role: 'admin', phone: '+250790702734', password: 'Admin@1234' },
    { name: 'Claudine Uwase', email: 'sales@mtr.rw', role: 'sales', phone: '+250788111222', password: 'Sales@1234' },
    { name: 'Eric Nshimiyimana', email: 'eric@mtr.rw', role: 'sales', phone: '+250788333444', password: 'Sales@1234' },
    { name: 'Jean Claude Sangano', email: 'client@mtr.rw', role: 'client', phone: '+250788999000', password: 'Client@1234' },
  ];
  await tx(async () => {
    for (const u of staff) {
      await run(
        `INSERT INTO users (name, email, phone, password_hash, role, is_active, created_at, updated_at)
         VALUES (?,?,?,?,?,1,?,?)`,
        [u.name, u.email, u.phone, hashPassword(u.password), u.role, NOW, NOW]
      );
    }
  });

  // ---------- categories ----------
  await tx(async () => {
    for (const c of CATEGORIES) {
      await run(
        `INSERT INTO categories (slug,name,name_rw,kind,parent_slug,image,description,sort_order,is_active)
         VALUES (?,?,?,?,?,?,?,?,1)`,
        [c.slug, c.name, c.name_rw, c.kind, c.parent_slug, c.image, c.description || null, c.sort_order]
      );
    }
  });

  const productIds = [];
  const variantRows = [];

  // ---------- mattresses ----------
  await tx(async () => {
    for (const fam of MATTRESS_FAMILIES) {
      const priceByBand = fam.sizes;
      const lowest = Math.min(...Object.values(priceByBand));
      const ratio = fam.slug === 'five-star-spring' || fam.slug === 'ortho-medic' ? 0.62 : 0.58;
      const res = await run(
        `INSERT INTO products (sku, slug, name, name_rw, category_slug, short_desc, description, features, badge,
           image, gallery, firmness, comfort, material, is_featured, is_active, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)`,
        [
          `MTR-${fam.sku}`, fam.slug, fam.name, fam.name_rw, fam.slug, fam.short_desc, fam.description,
          JSON.stringify(fam.features), fam.badge, fam.image,
          JSON.stringify([fam.image, 'media/mattress/bedset.jpg', 'media/mattress/banner.png']),
          fam.firmness, fam.comfort, fam.material, fam.featured, NOW, NOW,
        ]
      );
      const pid = Number(res.lastInsertRowid);
      productIds.push(pid);
      let sort = 0;
      for (const [band, basePrice] of Object.entries(priceByBand)) {
        const meta = SIZE_META[band];
        for (const dims of meta.dims) {
          sort += 1;
          const t = thicknessOf(dims);
          const mult = THICKNESS_MULTIPLIER[t] || 1;
          const price = Math.round((basePrice * mult) / 500) * 500;
          const r = rng(`${fam.sku}-${dims}`);
          const stock = Math.floor(r() * 26);
          await run(
            `INSERT INTO variants (product_id, sku, label, size, size_label, dimensions, price, cost, stock,
               low_stock_threshold, weight_kg, is_active, sort_order)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?)`,
            [
              pid,
              `MTR-${fam.sku}-${meta.size.toUpperCase().slice(0, 2)}-${dims.replace(/[^0-9]/g, '')}-${sort}`,
              `${band} · ${dims} cm`,
              meta.size, band, `${dims} cm`,
              price, costFromPrice(price, ratio), stock,
              fam.slug === 'five-star-spring' ? 3 : 5,
              Math.round((parseInt(dims.split('x')[0]) * parseInt(dims.split('x')[1]) * t) / 800),
              sort,
            ]
          );
        }
      }
    }
  });

  // ---------- covers ----------
  await tx(async () => {
    const bands = Object.keys(SIZE_META);
    for (const band of bands) {
      const cover = COVER_BANDS.find((c) => c.band === band) || { price: 6000, dims: SIZE_META[band].dims.slice(0, 2) };
      const slug = `cover-${slugify(band)}`;
      const res = await run(
        `INSERT INTO products (sku, slug, name, name_rw, category_slug, short_desc, description, features, badge,
           image, gallery, firmness, comfort, material, is_featured, is_active, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,1,?,?)`,
        [
          `MTR-CV-${slugify(band).toUpperCase().slice(0, 12)}`,
          slug,
          `Mattress Cover — ${band.replace(' (', ' (').replace(')', ')')}`,
          `Imyenda ya matera ${band}`,
          'covers',
          `Zip-on protective cover sized ${SIZE_META[band].dims[0]} cm, in every thickness we stock.`,
          `Machine-washable jacquard cover that protects the mattress from sweat, dust and stains. Because mattresses come in seven thicknesses between 8 cm and 30 cm, every cover is cut and stitched to the exact depth you order — choose your thickness below.`,
          JSON.stringify(['Elasticated Corners', 'Machine Washable', 'Breathable Fabric', 'Protects from Stains']),
          null,
          COVER_IMAGE[band] || 'media/imyendayamatera/Slide-1.avif',
          JSON.stringify([COVER_IMAGE[band] || 'media/imyendayamatera/Slide-1.avif']),
          null, null, 'Cotton jacquard',
          NOW, NOW,
        ]
      );
      const pid = Number(res.lastInsertRowid);
      productIds.push(pid);
      let sort = 0;
      for (const dims of cover.dims) {
        sort += 1;
        const r = rng(`CV-${dims}`);
        await run(
          `INSERT INTO variants (product_id, sku, label, size, size_label, dimensions, price, cost, stock,
             low_stock_threshold, weight_kg, is_active, sort_order)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?)`,
          [
            pid,
            `MTR-CV-${SIZE_META[band].size.toUpperCase().slice(0, 2)}-${dims.replace(/[^0-9]/g, '')}-${sort}`,
            `${band} · ${dims} cm`,
            SIZE_META[band].size, band, `${dims} cm`,
            cover.price, Math.round((cover.price * 0.5) / 500) * 500, Math.floor(r() * 60),
            10, 1, sort,
          ]
        );
      }
    }
  });

  // ---------- pillows ----------
  await tx(async () => {
    for (const [idx, p] of PILLOWS.entries()) {
      const slug = slugify(p.name);
      const res = await run(
        `INSERT INTO products (sku, slug, name, name_rw, category_slug, short_desc, description, features, badge,
           image, gallery, firmness, comfort, material, is_featured, is_active, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)`,
        [
          `MTR-PL-${String(idx + 1).padStart(2, '0')}`,
          slug,
          p.name,
          `Imisego — ${p.name}`,
          'pillows',
          p.specs.slice(0, 3).join(' · '),
          `${p.name} in the MTR pillow range. ${p.specs.join(', ')}. Made to pair with any mattress in our catalogue.`,
          JSON.stringify(p.specs),
          idx < 3 ? 'Popular' : null,
          p.image,
          JSON.stringify([p.image]),
          p.name.toLowerCase().includes('ortho') ? 'Firm' : 'Medium',
          'Medium', 'Foam / microfibre / latex',
          idx < 6 ? 1 : 0,
          NOW, NOW,
        ]
      );
      const pid = Number(res.lastInsertRowid);
      productIds.push(pid);
      const r = rng(`PL-${p.name}`);
      await run(
        `INSERT INTO variants (product_id, sku, label, size, size_label, dimensions, price, cost, stock,
           low_stock_threshold, weight_kg, is_active, sort_order)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,1,1)`,
        [
          pid, `MTR-PL-${String(idx + 1).padStart(2, '0')}-STD`, 'Standard', 'one-size', 'Standard',
          p.specs[0] || 'One size', p.price, costFromPrice(p.price, 0.55), Math.floor(r() * 70), 8, 1,
        ]
      );
    }
  });

  // ---------- accessories ----------
  await tx(async () => {
    for (const [idx, a] of ACCESSORIES.entries()) {
      const slug = slugify(a.name);
      const res = await run(
        `INSERT INTO products (sku, slug, name, name_rw, category_slug, short_desc, description, features, badge,
           image, gallery, firmness, comfort, material, is_featured, is_active, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)`,
        [
          `MTR-AC-${String(idx + 1).padStart(2, '0')}`, slug, a.name, a.name, 'accessories',
          a.specs.slice(0, 3).join(' · '), a.desc, JSON.stringify(a.specs),
          idx === 0 ? 'Best Seller' : null, a.image, JSON.stringify([a.image]),
          null, null, 'Mixed', idx === 0 ? 1 : 0, NOW, NOW,
        ]
      );
      const pid = Number(res.lastInsertRowid);
      productIds.push(pid);
      const r = rng(`AC-${a.name}`);
      await run(
        `INSERT INTO variants (product_id, sku, label, size, size_label, dimensions, price, cost, stock,
           low_stock_threshold, weight_kg, is_active, sort_order)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,1,1)`,
        [pid, `MTR-AC-${String(idx + 1).padStart(2, '0')}-STD`, 'Standard', 'one-size', 'Standard',
          a.specs[0], a.price, costFromPrice(a.price, 0.6), Math.floor(r() * 40), 5, 3]
      );
    }
  });

  // ---------- coupons ----------
  await tx(async () => {
    await run(`INSERT INTO coupons (code,type,value,min_subtotal,max_uses,used_count,starts_at,expires_at,is_active,created_at)
         VALUES ('WELCOME10','percent',10,50000,100,0,?,?,1,?)`, [NOW, addDaysIso(NOW, 365), NOW]);
    await run(`INSERT INTO coupons (code,type,value,min_subtotal,max_uses,used_count,starts_at,expires_at,is_active,created_at)
         VALUES ('KIGALI5K','fixed',5000,80000,50,0,?,?,1,?)`, [NOW, addDaysIso(NOW, 180), NOW]);
  });

  // ---------- reviews (approved only) ----------
  await tx(async () => {
    const reviews = [
      ['plain-foam', 'Aline M.', 5, 'Very solid for the price. Gave it to my son for university.'],
      ['lala-salama', 'Patrick H.', 5, 'The removable cover is why I bought it. Washes easily.'],
      ['lala-salama', 'Josiane K.', 4, 'Good mattress, delivery was one day late.'],
      ['sweet-dreams', 'Emmanuel R.', 5, 'My lower-back pain is gone after three weeks.'],
      ['prestige-quilted', 'Grace U.', 5, 'Feels like a hotel bed. Worth every franc.'],
      ['five-star-spring', 'Diane N.', 5, 'We do not feel each other moving at night. Excellent.'],
      ['ortho-medic', 'Dr. Mugisha', 5, 'I recommend it to patients with disc problems.'],
      ['standard-pillow', 'Eric T.', 4, 'Nice pillow. Wish it came in a two-pack.'],
      ['memory-foam-pillow', 'Clarisse B.', 5, 'Best pillow I have owned.'],
      ['memory-foam-topper', 'Yves G.', 5, 'Turned my firm mattress into a cloud.'],
    ];
    for (const [slug, name, rating, comment] of reviews) {
      const p = await get('SELECT id FROM products WHERE slug = ?', [slug]);
      if (!p) continue;
      await run(`INSERT INTO reviews (product_id, customer_name, rating, comment, is_approved, created_at)
           VALUES (?,?,?,?,1,?)`, [p.id, name, rating, comment, addDaysIso(NOW, -Math.floor(Math.random() * 60) - 1)]);
    }
    // recompute aggregates
    await run(`
      UPDATE products SET
        rating = COALESCE((SELECT ROUND(AVG(rating),1) FROM reviews r WHERE r.product_id = products.id AND r.is_approved = 1), 0),
        review_count = COALESCE((SELECT COUNT(*) FROM reviews r WHERE r.product_id = products.id AND r.is_approved = 1), 0)
    `);
  });

  if (demo) await generateDemoSales();

  const variantCount = await get('SELECT COUNT(*) AS c FROM variants');
  console.log(`✅ Seeded ${productIds.length} products, ${variantCount.c} variants, ${staff.length} users.`);
  return { skipped: false, products: productIds.length };
}

/** 90 days of believable orders so the dashboards have something to show. */
async function generateDemoSales() {
  const customersSeed = [
    ['Aline Mukamana', 'aline.m@example.rw', '0788111222', 'Kigali', 'Kimironko, KG 11 Ave'],
    ['Patrick Habimana', 'patrick.h@example.rw', '0788222333', 'Kigali', 'Nyamirambo, Rue 12'],
    ['Josiane Kayitesi', 'josiane.k@example.rw', '0722333444', 'Kigali', 'Kacyiru, KG 7 Ave'],
    ['Emmanuel Rwema', 'emmanuel.r@example.rw', '0733444555', 'Musanze', 'Musanze town centre'],
    ['Grace Uwera', 'grace.u@example.rw', '0788555666', 'Kigali', 'Gisozi, KG 3 Ave'],
    ['Diane Nkurunziza', 'diane.n@example.rw', '0722666777', 'Huye', 'Huye, near the university'],
    ['Eric Tumusiime', 'eric.t@example.rw', '0788777888', 'Kigali', 'Remera, Giporoso'],
    ['Clarisse Bazubagira', 'clarisse.b@example.rw', '0733888999', 'Kigali', 'Kicukiro, KK 15 Rd'],
    ['Yves Gakwaya', 'yves.g@example.rw', '0722999000', 'Rubavu', 'Gisenyi, near the lake'],
    ['Sandrine Iradukunda', 'sandrine.i@example.rw', '0788000111', 'Kigali', 'Nyarutarama'],
  ];
  const salesRows = await all("SELECT id FROM users WHERE role = 'sales'");
  const salesIds = salesRows.map((r) => r.id);
  const variants = await all(`
    SELECT v.id, v.price, v.cost, v.product_id, p.name AS pname, p.image, v.label, v.sku
    FROM variants v JOIN products p ON p.id = v.product_id`);

  let seedCounter = 1;
  const mkRng = () => rng(`order-${seedCounter++}`);

  await tx(async () => {
    const custIds = [];
    const now = nowIso();
    for (const [name, email, phone, city, address] of customersSeed) {
      const r = await run(
        `INSERT INTO customers (name,email,phone,city,address,created_at,updated_at) VALUES (?,?,?,?,?,?,?)`,
        [name, email, phone, city, address, now, now]
      );
      custIds.push({ id: Number(r.lastInsertRowid), name, email, phone, city, address });
    }

    const statusPlan = [
      ...Array(26).fill('delivered'),
      ...Array(4).fill('out_for_delivery'),
      ...Array(4).fill('processing'),
      ...Array(3).fill('confirmed'),
      ...Array(5).fill('pending'),
      ...Array(2).fill('cancelled'),
      'returned',
    ];

    for (const status of statusPlan) {
      const r = mkRng();
      const daysAgo = Math.floor(r() * 90);
      const created = addDaysIso(now, -daysAgo);
      const cust = custIds[Math.floor(r() * custIds.length)];
      const channel = ['web', 'whatsapp', 'phone', 'walk-in'][Math.floor(r() * 4)];
      const itemCount = r() < 0.25 ? 2 : 1;
      const picked = [];
      for (let i = 0; i < itemCount; i += 1) {
        picked.push(variants[Math.floor(r() * variants.length)]);
      }
      let subtotal = 0;
      let cost = 0;
      const items = picked.map((v) => {
        const qty = 1 + (r() < 0.15 ? 1 : 0);
        const line = v.price * qty;
        subtotal += line;
        cost += v.cost * qty;
        return { v, qty, line };
      });
      const fee = cust.city === 'Kigali' ? 10000 : 25000;
      const deliveryFee = subtotal >= 100000 ? 0 : fee;
      const total = subtotal + deliveryFee;
      const deposit = Math.min(5000, total);
      let amountPaid = 0;
      let paymentStatus = 'unpaid';
      if (['delivered', 'returned'].includes(status)) { amountPaid = total; paymentStatus = 'paid'; }
      else if (['out_for_delivery', 'processing'].includes(status)) { amountPaid = deposit; paymentStatus = 'deposit'; }
      else if (status === 'confirmed') { amountPaid = deposit; paymentStatus = 'partial'; }
      const method = ['momo', 'airtel', 'cash'][Math.floor(r() * 3)];
      const assigned = salesIds.length ? salesIds[Math.floor(r() * salesIds.length)] : null;

      const res = await run(
        `INSERT INTO orders (order_no, customer_id, customer_name, customer_email, customer_phone, city, address, note,
           channel, status, payment_status, payment_method, subtotal, discount, coupon_code, delivery_fee, deposit_paid,
           total, amount_paid, assigned_to, delivery_date, delivered_at, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,NULL,?,?,?,?,?,?,?,?,?)`,
        [
          makeOrderNo(), cust.id, cust.name, cust.email, cust.phone, cust.city, cust.address,
          r() < 0.2 ? 'Please call before delivery.' : null,
          channel, status, paymentStatus, method, subtotal, deliveryFee, deposit, total, amountPaid,
          assigned, status === 'delivered' ? addDaysIso(created, 2) : null,
          status === 'delivered' ? addDaysIso(created, 2) : null,
          created, created,
        ]
      );
      const oid = Number(res.lastInsertRowid);
      for (const it of items) {
        await run(
          `INSERT INTO order_items (order_id, variant_id, product_id, name, sku, image, unit_price, qty, line_total, cost)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
          [oid, it.v.id, it.v.product_id, `${it.v.pname} — ${it.v.label}`, it.v.sku, it.v.image, it.v.price, it.qty, it.line, it.v.cost]
        );
      }
      if (amountPaid > 0) {
        await run(`INSERT INTO payments (order_id, amount, method, reference, received_by, note, created_at)
             VALUES (?,?,?,?,?,?,?)`,
          [oid, amountPaid, method, `DEMO-${oid}`, assigned, 'Demo payment', created]);
      }
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await seed();
}
