// server/index.js — MTR store server
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'node:path';

import { fileURLToPath } from 'node:url';
import { migrate, get, dbFile } from './db.js';
import { attachUser } from './lib/auth.js';
import { catalogRouter } from './routes/catalog.js';
import { authRouter } from './routes/auth.js';
import { shopRouter } from './routes/shop.js';
import { adminRouter } from './routes/admin.js';
import { salesRouter } from './routes/sales.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const APP_ROOT = path.resolve(__dirname, '..');
export const PUBLIC_DIR = path.join(APP_ROOT, 'public');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: false, // the storefront embeds Google Fonts + FontAwesome
    crossOriginEmbedderPolicy: false,
  }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(attachUser);

  app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false }));

  app.use('/api/catalog', catalogRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/shop', shopRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/sales', salesRouter);

  app.get('/api/health', (_req, res) => res.json({
    ok: true,
    db: process.env.TURSO_DATABASE_URL ? 'turso' : dbFile,
    time: new Date().toISOString(),
  }));

  // static media
  app.use(express.static(PUBLIC_DIR, {
    setHeaders(res, filePath) {
      if (/\.avif$/i.test(filePath)) res.setHeader('Content-Type', 'image/avif');
      if (/\.(webp|avif|jpg|jpeg|png|gif|svg|woff2?)$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=604800');
      } else {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  }));

  // SPA fallback for the storefront + dashboards (never for /api)
  app.get(/^\/(?!api).*/, (req, res, next) => {
    if (path.extname(req.path)) return next();
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  // JSON 404 for unknown API routes
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found' }));

  // error handler
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
    if (status >= 500) console.error('[error]', err);
    res.status(status).json({
      error: err.message || 'Something went wrong',
      code: err.code,
      variantId: err.variantId,
    });
  });

  return app;
}

export async function bootstrapData() {
  await migrate();
  const row = await get('SELECT COUNT(*) c FROM products');
  if (!Number(row?.c)) {
    console.log('⚠️  Database is empty — run `npm run seed:demo` to load the catalogue.');
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  await bootstrapData();
  const PORT = Number(process.env.PORT) || 4000;
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`\n  🛏  MTR store running on http://localhost:${PORT}`);
    console.log(`      storefront   http://localhost:${PORT}/`);
    console.log(`      sales desk   http://localhost:${PORT}/sales`);
    console.log(`      admin        http://localhost:${PORT}/admin\n`);
  });
}
