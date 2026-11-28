// server/lib/util.js — shared helpers
export const nowIso = () => new Date().toISOString();

export function makeOrderNo(prefix = 'MTR') {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `${prefix}-${stamp}-${rand}`;
}

export function slugify(str) {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Reduce a Rwandan phone number to its national significant digits so that
 * "+250 788 777 666", "250788777666" and "0788777666" all compare equal.
 * Customers type their number in whatever shape they prefer; matching on the
 * raw string would lock them out of order tracking.
 */
export function normalizePhone(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  // Strip the country code, then the trunk zero — leaves 9 significant digits.
  return digits.replace(/^250(?=\d{9}$)/, '').replace(/^0(?=\d{9}$)/, '');
}

export function formatRwf(n) {
  return `${Number(n || 0).toLocaleString('en-US')} Rwf`;
}

/** Business day window used on the sales dashboards (Africa/Kigali = UTC+2). */
export function dayBounds(date = new Date(), tzOffsetHours = 2) {
  const shift = tzOffsetHours * 60 * 60 * 1000;
  const local = new Date(date.getTime() + shift);
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth();
  const d = local.getUTCDate();
  const startUtc = new Date(Date.UTC(y, m, d)).getTime() - shift;
  return {
    start: new Date(startUtc).toISOString(),
    end: new Date(startUtc + 24 * 3600 * 1000).toISOString(),
  };
}

export function addDaysIso(iso, days) {
  const t = new Date(iso).getTime() + days * 24 * 3600 * 1000;
  return new Date(t).toISOString();
}

/** First instant of the current month in Africa/Kigali (UTC+2). */
export function monthStartIso(date = new Date(), tzOffsetHours = 2) {
  const shift = tzOffsetHours * 60 * 60 * 1000;
  const local = new Date(date.getTime() + shift);
  const startUtc = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - shift;
  return new Date(startUtc).toISOString();
}

export function round(n, dp = 2) {
  const f = Math.pow(10, dp);
  return Math.round(n * f) / f;
}

/** Server-side price formatting for exported / printable docs. */
export const money = formatRwf;
