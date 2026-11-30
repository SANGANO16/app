// server/lib/auth.js — JWT sessions, password hashing, role based access control
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { get } from '../db.js';
import { getSetting } from '../db.js';

export const ROLES = ['client', 'sales', 'admin'];
export const STAFF_ROLES = ['sales', 'admin'];

export const PERMISSIONS = {
  client: ['order:own', 'profile:own', 'review:create'],
  sales: [
    'order:read', 'order:write', 'order:assign', 'delivery:manage',
    'customer:read', 'customer:write', 'product:read', 'stock:read',
    'report:sales', 'coupon:read',
  ],
  admin: ['*'],
};

/** Route guard: require any of the given roles. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action' });
    }
    next();
  };
}

export function can(user, permission) {
  if (!user) return false;
  const list = PERMISSIONS[user.role] || [];
  return list.includes('*') || list.includes(permission);
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (!can(req.user, permission)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action' });
    }
    next();
  };
}

export const hashPassword = (plain) => bcrypt.hashSync(plain, 10);
export const verifyPassword = (plain, hash) => bcrypt.compareSync(plain, hash);

async function secret() {
  return process.env.JWT_SECRET || await getSetting('jwt_secret', 'mtr-dev-secret-change-me');
}

export async function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    await secret(),
    { expiresIn: '7d' }
  );
}

export async function verifyToken(token) {
  try {
    return jwt.verify(token, await secret());
  } catch {
    return null;
  }
}

export function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    isActive: !!u.is_active,
    createdAt: u.created_at,
  };
}

export const COOKIE_NAME = 'mtr_session';

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

/** Populates req.user from the session cookie (or Bearer token for API clients). */
export async function attachUser(req, _res, next) {
  try {
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : null;
    const token = bearer || req.cookies?.[COOKIE_NAME];
    if (token) {
      const payload = await verifyToken(token);
      if (payload?.sub) {
        const row = await get('SELECT * FROM users WHERE id = ? AND is_active = 1', [payload.sub]);
        if (row) req.user = publicUser(row);
      }
    }
  } catch (err) {
    return next(err);
  }
  next();
}
