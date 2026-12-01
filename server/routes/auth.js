// server/routes/auth.js — register / login / session / profile
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { get, run } from '../db.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import {
  hashPassword, verifyPassword, signToken, publicUser, COOKIE_NAME, sessionCookieOptions, requireRole,
} from '../lib/auth.js';
import { nowIso } from '../lib/util.js';
import { logActivity } from '../lib/log.js';

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait a few minutes.' },
});

authRouter.post('/register', asyncHandler(async (req, res) => {
  const { name, email, phone, password } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!name || !normalizedEmail || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return res.status(400).json({ error: 'Invalid email address' });
  if (await get('SELECT id FROM users WHERE email = ?', [normalizedEmail])) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }
  const now = nowIso();
  const info = await run(
    `INSERT INTO users (name,email,phone,password_hash,role,is_active,created_at,updated_at)
     VALUES (?,?,?,?,'client',1,?,?)`,
    [name, normalizedEmail, phone || null, hashPassword(password), now, now]
  );
  const user = await get('SELECT * FROM users WHERE id = ?', [Number(info.lastInsertRowid)]);
  const token = await signToken(user);
  res.cookie(COOKIE_NAME, token, sessionCookieOptions());
  await logActivity({ user: publicUser(user) }, 'register', 'user', user.id);
  res.status(201).json({ user: publicUser(user), token });
}));

authRouter.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await get('SELECT * FROM users WHERE email = ?', [normalizedEmail]);
  if (!user || !user.is_active || !verifyPassword(String(password || ''), user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const token = await signToken(user);
  res.cookie(COOKIE_NAME, token, sessionCookieOptions());
  await logActivity({ user: publicUser(user) }, 'login', 'user', user.id);
  res.json({ user: publicUser(user), token });
}));

authRouter.post('/logout', asyncHandler(async (req, res) => {
  res.clearCookie(COOKIE_NAME, { path: '/' });
  res.json({ ok: true });
}));

authRouter.get('/me', asyncHandler(async (req, res) => {
  res.json({ user: req.user || null });
}));

authRouter.patch('/me', asyncHandler(async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  const { name, phone, password, currentPassword } = req.body || {};
  const row = await get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (password) {
    if (!verifyPassword(String(currentPassword || ''), row.password_hash)) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }
    if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  await run(
    `UPDATE users SET name = ?, phone = ?, password_hash = ?, updated_at = ? WHERE id = ?`,
    [name ?? row.name, phone ?? row.phone, password ? hashPassword(password) : row.password_hash, nowIso(), row.id]
  );
  res.json({ user: publicUser(await get('SELECT * FROM users WHERE id = ?', [row.id])) });
}));

/** Staff bootstrap — the very first staff account can be created with the setup token. */
authRouter.get('/staff', requireRole('admin'), asyncHandler(async (_req, res) => {
  const row = await get('SELECT COUNT(*) AS c FROM users WHERE role IN (\'sales\',\'admin\')');
  res.json({ staffCount: row.c });
}));
