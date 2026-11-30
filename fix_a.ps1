$p = "C:\Users\SANGANO Jean Claude\Downloads\MATTRESS3\app\server\routes\admin.js"
$c = [System.IO.File]::ReadAllText($p)
$n = [char]10
$repl = @{}
function Add($old, $new) { $repl[$old] = $new }
Add("  await logActivity(req, 'product.update', 'product', p.id, { name: d.name });" + $n + "  res.json({ ok: true });" + $n + "});", "  await logActivity(req, 'product.update', 'product', p.id, { name: d.name });" + $n + "  res.json({ ok: true });" + $n + "}));")
Add("  await logActivity(req, 'product.delete', 'product', p.id, { name: p.name });" + $n + "  res.json({ ok: true });" + $n + "});", "  await logActivity(req, 'product.delete', 'product', p.id, { name: p.name });" + $n + "  res.json({ ok: true });" + $n + "}));")
Add("  res.json({ url: `uploads/${req.file.filename}` );" + $n + "});", "  res.json({ url: `uploads/${req.file.filename}` );" + $n + "}));")
Add("  res.json({ ok: true, stock: next });" + $n + "});", "  res.json({ ok: true, stock: next });" + $n + "}));")
Add("    ORDER BY m.id DESC LIMIT 100`" + $n + "  );" + $n + "  res.json({ items: rows });" + $n + "});", "    ORDER BY m.id DESC LIMIT 100`" + $n + "  );" + $n + "  res.json({ items: rows });" + $n + "}));")
Add("  res.status(201).json({ id: Number(info.lastInsertRowid) });" + $n + "});", "  res.status(201).json({ id: Number(info.lastInsertRowid) });" + $n + "}));")
Add("  await logActivity(req, 'variant.update', 'variant', v.id, { sku: v.sku });" + $n + "  res.json({ ok: true });" + $n + "});", "  await logActivity(req, 'variant.update', 'variant', v.id, { sku: v.sku });" + $n + "  res.json({ ok: true });" + $n + "}));")
Add("  await logActivity(req, 'variant.archive', 'variant', v.id, { sku: v.sku });" + $n + "  res.json({ ok: true });" + $n + "});", "  await logActivity(req, 'variant.archive', 'variant', v.id, { sku: v.sku });" + $n + "  res.json({ ok: true });" + $n + "}));")
Add("  res.json({ items: await all('SELECT * FROM categories ORDER BY sort_order') });" + $n + "});", "  res.json({ items: await all('SELECT * FROM categories ORDER BY sort_order') });" + $n + "}));")
Add("      b.is_active === false ? 0 : 1]" + $n + "  );" + $n + "  res.status(201).json({ ok: true });" + $n + "});", "      b.is_active === false ? 0 : 1]" + $n + "  );" + $n + "  res.status(201).json({ ok: true });" + $n + "}));")
Add("    c.slug]" + $n + "  );" + $n + "  res.json({ ok: true });" + $n + "});", "    c.slug]" + $n + "  );" + $n + "  res.json({ ok: true });" + $n + "}));")
Add("  res.json({ items: await all('SELECT * FROM coupons ORDER BY id DESC') });" + $n + "});", "  res.json({ items: await all('SELECT * FROM coupons ORDER BY id DESC') });" + $n + "}));")
Add("  await logActivity(req, 'coupon.create', 'coupon', b.code);" + $n + "  res.status(201).json({ ok: true });" + $n + "});", "  await logActivity(req, 'coupon.create', 'coupon', b.code);" + $n + "  res.status(201).json({ ok: true });" + $n + "}));")
$missing = 0
foreach ($k in $repl.Keys) { if (-not $c.Contains($k)) { Write-Host "MISSING: $($k.Substring(0, 60))"; $missing++ } else { $c = $c.Replace($k, $repl[$k]) } }
if ($missing -eq 0) { [System.IO.File]::WriteAllText($p, $c); Write-Host "A APPLIED" } else { Write-Host "A ABORTED $missing" }
