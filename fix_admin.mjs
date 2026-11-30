import { readFileSync, writeFileSync } from 'node:fs';
const p = 'server/routes/admin.js';
let c = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const reps = [
  // 1 product.update PATCH
  [
`  await logActivity(req, 'product.update', 'product', p.id, { name: d.name });
  res.json({ ok: true });
});`,
`  await logActivity(req, 'product.update', 'product', p.id, { name: d.name });
  res.json({ ok: true });
});`
  ],
  // 2 product.delete DELETE
  [
`  await logActivity(req, 'product.delete', 'product', p.id, { name: p.name });
  res.json({ ok: true });
});`,
`  await logActivity(req, 'product.delete', 'product', p.id, { name: p.name });
  res.json({ ok: true });
});`
  ],
  // 3 upload POST
  [
`  res.json({ url: \`uploads/\${req.file.filename}\` });
});`,
`  res.json({ url: \`uploads/\${req.file.filename}\` });
});`
  ],
  // 4 stock adjust POST
  [
`  res.json({ ok: true, stock: next });
});`,
`  res.json({ ok: true, stock: next });
});`
  ],
  // 5 stock movements GET
  [
`    ORDER BY m.id DESC LIMIT 100\`
  );
  res.json({ items: rows });
});`,
`    ORDER BY m.id DESC LIMIT 100\`
  );
  res.json({ items: rows });
});`
  ],
  // 6 variants POST
  [
`  res.status(201).json({ id: Number(info.lastInsertRowid) });
});`,
`  res.status(201).json({ id: Number(info.lastInsertRowid) });
});`
  ],
  // 7 variant.update PATCH
  [
`  await logActivity(req, 'variant.update', 'variant', v.id, { sku: v.sku });
  res.json({ ok: true });
});`,
`  await logActivity(req, 'variant.update', 'variant', v.id, { sku: v.sku });
  res.json({ ok: true });
});`
  ],
  // 8 variant.archive DELETE
  [
`  await logActivity(req, 'variant.archive', 'variant', v.id, { sku: v.sku });
  res.json({ ok: true });
});`,
`  await logActivity(req, 'variant.archive', 'variant', v.id, { sku: v.sku });
  res.json({ ok: true });
});`
  ],
  // 9 categories GET
  [
`  res.json({ items: await all('SELECT * FROM categories ORDER BY sort_order') });
});`,
`  res.json({ items: await all('SELECT * FROM categories ORDER BY sort_order') });
});`
  ],
  // 10 categories POST
  [
`sort_order || 99), b.is_active === false ? 0 : 1]
  );
  res.status(201).json({ ok: true });
});`,
`sort_order || 99), b.is_active === false ? 0 : 1]
  );
  res.status(201).json({ ok: true });
});`
  ],
  // 11 categories PATCH
  [
`c.is_active, c.slug]
  );
  res.json({ ok: true });
});`,
`c.is_active, c.slug]
  );
  res.json({ ok: true });
});`
  ],
  // 12 coupons GET
  [
`  res.json({ items: await all('SELECT * FROM coupons ORDER BY id DESC') });
});`,
`  res.json({ items: await all('SELECT * FROM coupons ORDER BY id DESC') });
});`
  ],
  // 13 coupons POST
  [
`  await logActivity(req, 'coupon.create', 'coupon', b.code);
  res.status(201).json({ ok: true });
});`,
`  await logActivity(req, 'coupon.create', 'coupon', b.code);
  res.status(201).json({ ok: true });
});`
  ],
  // 14 coupons PATCH
  [
`    c.id,
  ]);
  res.json({ ok: true });
});`,
`    c.id,
  ]);
  res.json({ ok: true });
});`
  ],
  // 15 users GET
  [
`  res.json({ items });
});`,
`  res.json({ items });
});`
  ],
  // 16 users POST
  [
`  res.status(201).json({ id: Number(info.lastInsertRowid) });
});`,
`  res.status(201).json({ id: Number(info.lastInsertRowid) });
});`
  ],
  // 17 users PATCH
  [
`  await logActivity(req, 'user.update', 'user', u.id, { role: b.role, active: b.is_active });
  res.json({ ok: true });
});`,
`  await logActivity(req, 'user.update', 'user', u.id, { role: b.role, active: b.is_active });
  res.json({ ok: true });
});`
  ],
  // 18 settings GET
  [
`    roles: await getSetting('roles', {}),
  });
});`,
`    roles: await getSetting('roles', {}),
  });
});`
  ],
  // 19 settings PATCH
  [
`  res.json({ ok: true, store: await getSetting('store', {}), commerce: await getSetting('commerce', {}) });
});`,
`  res.json({ ok: true, store: await getSetting('store', {}), commerce: await getSetting('commerce', {}) });
});`
  ],
  // 20 reviews GET
  [
`       ORDER BY r.is_approved ASC, r.created_at DESC LIMIT 200\`
    ),
  });
});`,
`       ORDER BY r.is_approved ASC, r.created_at DESC LIMIT 200\`
    ),
  });
});`
  ],
  // 21 reviews PATCH
  [
`  await logActivity(req, 'review.moderate', 'review', r.id, { approved: !!approve });
  res.json({ ok: true });
});`,
`  await logActivity(req, 'review.moderate', 'review', r.id, { approved: !!approve });
  res.json({ ok: true });
});`
  ],
  // 22 reviews DELETE
  [
`  await run('DELETE FROM reviews WHERE id = ?', [Number(req.params.id)]);
  res.json({ ok: true });
});`,
`  await run('DELETE FROM reviews WHERE id = ?', [Number(req.params.id)]);
  res.json({ ok: true });
});`
  ],
  // 23 messages GET
  [
`  res.json({ items: await all('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 200') });
});`,
`  res.json({ items: await all('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 200') });
});`
  ],
  // 24 messages PATCH
  [
`  await run('UPDATE contact_messages SET is_read = 1 WHERE id = ?', [Number(req.params.id)]);
  res.json({ ok: true });
});`,
`  await run('UPDATE contact_messages SET is_read = 1 WHERE id = ?', [Number(req.params.id)]);
  res.json({ ok: true });
});`
  ],
  // 25 activity GET
  [
`  res.json({ items: await all('SELECT * FROM activity_log ORDER BY id DESC LIMIT 200') });
});`,
`  res.json({ items: await all('SELECT * FROM activity_log ORDER BY id DESC LIMIT 200') });
});`
  ],
  // 26 export GET (EOF)
  [
`  res.send(\`\\uFEFF\${csv}\`);
});`,
`  res.send(\`\\uFEFF\${csv}\`);
});`
  ],
];
let missing = 0;
for (const [old] of reps) {
  const neu = old.replace(/\);$/, '));');
  if (!c.includes(old)) {
    console.log('MISSING:', JSON.stringify(old.slice(0, 70)));
    missing += 1;
  } else {
    c = c.replace(old, neu);
  }
}
if (missing === 0) {
  writeFileSync(p, c);
  console.log('ALL 26 CLOSINGS APPLIED');
} else {
  console.log('ABORTED: ' + missing + ' missing pattern(s), file NOT written');
  process.exit(1);
}
