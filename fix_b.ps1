$p = "C:\Users\SANGANO Jean Claude\Downloads\MATTRESS3\app\server\routes\admin.js"
$c = [System.IO.File]::ReadAllText($p)
$n = [char]10
$repl = @{}
function Add($old, $new) { $repl[$old] = $new }
Add("    c.id," + $n + "  ]);" + $n + "  res.json({ ok: true });" + $n + "});", "    c.id," + $n + "  ]);" + $n + "  res.json({ ok: true });" + $n + "}));")
Add("  res.json({ items });" + $n + "});", "  res.json({ items });" + $n + "}));")
Add("  res.status(201).json({ id: Number(info.lastInsertRowid) });" + $n + "});", "  res.status(201).json({ id: Number(info.lastInsertRowid) });" + $n + "}));")
Add("  await logActivity(req, 'user.update', 'user', u.id, { role: b.role, active: b.is_active });" + $n + "  res.json({ ok: true });" + $n + "});", "  await logActivity(req, 'user.update', 'user', u.id, { role: b.role, active: b.is_active });" + $n + "  res.json({ ok: true });" + $n + "}));")
Add("    roles: await getSetting('roles', {})," + $n + "  };" + $n + "});", "    roles: await getSetting('roles', {})," + $n + "  };" + $n + "}));")
Add("  res.json({ ok: true, store: await getSetting('store', {}), commerce: await getSetting('commerce', {}) });" + $n + "});", "  res.json({ ok: true, store: await getSetting('store', {}), commerce: await getSetting('commerce', {}) });" + $n + "}));")
Add("        ORDER BY r.is_approved ASC, r.created_at DESC LIMIT 200`" + $n + "    )," + $n + "  };" + $n + "});", "        ORDER BY r.is_approved ASC, r.created_at DESC LIMIT 200`" + $n + "    )," + $n + "  };" + $n + "}));")
Add("  await logActivity(req, 'review.moderate', 'review', r.id, { approved: !!approve });" + $n + "  res.json({ ok: true });" + $n + "});", "  await logActivity(req, 'review.moderate', 'review', r.id, { approved: !!approve });" + $n + "  res.json({ ok: true });" + $n + "}));")
Add("  await run('DELETE FROM reviews WHERE id = ?', [Number(req.params.id)]);" + $n + "  res.json({ ok: true });" + $n + "});", "  await run('DELETE FROM reviews WHERE id = ?', [Number(req.params.id)]);" + $n + "  res.json({ ok: true });" + $n + "}));")
Add("  res.json({ items: await all('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 200') });" + $n + "});", "  res.json({ items: await all('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 200') });" + $n + "}));")
Add("  await run('UPDATE contact_messages SET is_read = 1 WHERE id = ?', [Number(req.params.id)]);" + $n + "  res.json({ ok: true });" + $n + "});", "  await run('UPDATE contact_messages SET is_read = 1 WHERE id = ?', [Number(req.params.id)]);" + $n + "  res.json({ ok: true });" + $n + "}));")
Add("  res.json({ items: await all('SELECT * FROM activity_log ORDER BY id DESC LIMIT 200') });" + $n + "});", "  res.json({ items: await all('SELECT * FROM activity_log ORDER BY id DESC LIMIT 200') });" + $n + "}));")
Add("  res.send(`\uFEFF${csv}`);" + $n + "});", "  res.send(`\uFEFF${csv}`);" + $n + "}));")
$missing = 0
foreach ($k in $repl.Keys) { if (-not $c.Contains($k)) { Write-Host "MISSING: $($k.Substring(0, 60))"; $missing++ } else { $c = $c.Replace($k, $repl[$k]) } }
if ($missing -eq 0) { [System.IO.File]::WriteAllText($p, $c); Write-Host "B APPLIED" } else { Write-Host "B ABORTED $missing" }
