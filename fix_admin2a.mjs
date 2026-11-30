import { readFileSync, writeFileSync } from 'node:fs';
const p = 'server/routes/admin.js';
let c = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const esc = (s) => s.replace(/[.+*?^${}()|[\]\\]/g, '\\$&');
const apply = (old, newer) => {
  const rx = new RegExp(esc(old), 'g');
  const n = (c.match(rx) || []).length;
  if (n !== 1) { console.log('MISMATCH (' + n + '): ' + JSON.stringify(old.slice(0, 60))); throw new Error('abort'); }
  c = c.replace(old, newer);
};
const OPEN_SUFFIX_REPL = (s) => s.replace('async (', 'asyncHandler(async (').replace('(req, res) => {', 'asyncHandler(async (req, res) => {');
const asyncOpenCount = (c.match(/async \(/g) || []).length;
console.log('async ( occurrences:', asyncOpenCount);
if (asyncOpenCount !== 30) throw new Error('expected 30 async route openings, got ' + asyncOpenCount);
c = c.split('async (').join('asyncHandler(async (');
const uploadOld = `adminRouter.post('/upload', upload.single('image'), (req, res) => {`;
apply(uploadOld, uploadOld.replace('(req, res) => {', 'asyncHandler(async (req, res) => {'));
const closes = [
  `    recentActivity: await all('SELECT * FROM activity_log ORDER BY id DESC LIMIT 10'),
  });
});`,
  `  res.json({ items: rows.map((p) => ({ ...p, features: parseJSON(p.features), gallery: parseJSON(p.gallery) })) });
});`,
  `  res.json({ product: { ...p, features: parseJSON(p.features), gallery: parseJSON(p.gallery) }, variants });
});`,
  `  res.status(201).json({ id, slug });
});`,
  `  await logActivity(req, 'product.update', 'product', p.id, { name: d.name });
  res.json({ ok: true });
});`,
  `  await logActivity(req, 'product.delete', 'product', p.id, { name: p.name });
  res.json({ ok: true });
});`,
  `  res.json({ url: \`uploads/\${req.file.filename}\` });
});`,
  `  res.json({ items: rows });
});`,
  `  res.json({ ok: true, stock: next });
});`,
  `    ORDER BY m.id DESC LIMIT 100\`
  );
  res.json({ items: rows });
});`,
  `  res.status(201).json({ id: Number(info.lastInsertRowid) });
});`,
  `  await logActivity(req, 'variant.update', 'variant', v.id, { sku: v.sku });
  res.json({ ok: true });
});`,
  `  await logActivity(req, 'variant.archive', 'variant', v.id, { sku: v.sku });
  res.json({ ok: true });
});`,
  `  res.json({ items: await all('SELECT * FROM categories ORDER BY sort_order') });
});`,
  `      b.is_active === false ? 0 : 1]
  );
  res.status(201).json({ ok: true });
});`,
];
for (const old of closes) apply(old, old.replace(/\);$/, '));'));
writeFileSync(p, c);
console.log('PART A APPLIED OK');
