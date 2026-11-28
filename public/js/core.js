// public/js/core.js — tiny DOM/API/state toolkit shared by every front end
/* eslint-disable no-unused-vars */

// ---------------------------------------------------------------- money & format
export const money = (n) => `${Number(n || 0).toLocaleString('en-US')} Rwf`;
export const num = (n) => Number(n || 0).toLocaleString('en-US');
export const pct = (n) => `${Math.round(Number(n || 0))}%`;

export function fmtDate(iso, opts = {}) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', ...opts });
}
export function fmtDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}
export function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return fmtDate(iso);
}

export function labelize(str) {
  return String(str || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

// ---------------------------------------------------------------- DOM
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** Build an element: h('div', { class: 'x', onclick: fn }, 'text' | [children]) */
export function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  const kids = Array.isArray(children) ? children : [children];
  for (const c of kids) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** Escape untrusted text before putting it in an HTML template string. */
export function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// ---------------------------------------------------------------- icons (inline SVG)
const svg = (path, extra = '') => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${extra}>${path}</svg>`;
export const icons = {
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  cart: svg('<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.55L21 8H6"/><circle cx="10" cy="20" r="1.2"/><circle cx="18" cy="20" r="1.2"/>'),
  user: svg('<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>'),
  heart: svg('<path d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.6 12 20 12 20Z"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  minus: svg('<path d="M5 12h14"/>'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  arrowLeft: svg('<path d="M19 12H5M11 18l-6-6 6-6"/>'),
  chevron: svg('<path d="m6 9 6 6 6-6"/>'),
  truck: svg('<path d="M3 7h11v10H3zM14 10h4l3 3v4h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>'),
  shield: svg('<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="m9 12 2 2 4-4"/>'),
  star: svg('<path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 17l-5.2 2.7 1-5.8L3.5 9.8l5.9-.9z" fill="currentColor" stroke="none"/>'),
  check: svg('<path d="m5 13 4 4L19 7"/>'),
  wallet: svg('<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><circle cx="17" cy="14.5" r="1.2" fill="currentColor"/>'),
  bed: svg('<path d="M3 18V8M21 18v-6a2 2 0 0 0-2-2H9v8M3 14h18M3 18h18"/>'),
  phone: svg('<path d="M6 3h3l2 5-2.2 1.4a12 12 0 0 0 5.8 5.8L16 13l5 2v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4 5.2 2 2 0 0 1 6 3Z"/>'),
  mail: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
  pin: svg('<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.4"/>'),
  clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  box: svg('<path d="m12 3 8 4.3v9.4L12 21l-8-4.3V7.3z"/><path d="m4 7.3 8 4.4 8-4.4M12 21v-9.3"/>'),
  tag: svg('<path d="M4 10.5V4h6.5L21 14.5 14.5 21z"/><circle cx="8" cy="8" r="1.3"/>'),
  layers: svg('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>'),
  chart: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  users: svg('<circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.5a3.2 3.2 0 0 1 0 6M17.5 20a6.4 6.4 0 0 0-2-4.6"/>'),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.4-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.4l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4Z"/>'),
  logout: svg('<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 16l-4-4 4-4M5 12h11"/>'),
  bell: svg('<path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 6 1.5 6h-15S6 13 6 9Z"/><path d="M10 19a2 2 0 0 0 4 0"/>'),
  edit: svg('<path d="M4 20h4l10-10-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  refresh: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>'),
  download: svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'),
  filter: svg('<path d="M4 6h16M7 12h10M10 18h4"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  whatsapp: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12.04 2C6.6 2 2.2 6.4 2.2 11.84c0 1.94.55 3.75 1.5 5.29L2 22l5.02-1.65a9.8 9.8 0 0 0 5.02 1.37c5.44 0 9.84-4.4 9.84-9.84S17.48 2 12.04 2Zm5.7 13.9c-.24.68-1.4 1.3-1.93 1.35-.53.05-1.02.24-3.43-.75-2.9-1.2-4.7-4.24-4.84-4.43-.14-.19-1.14-1.55-1.1-2.94.05-1.38.77-2.05 1.04-2.33.27-.29.58-.36.78-.36l.56.01c.18 0 .42-.07.65.5.24.58.8 2 .87 2.14.07.15.11.32.01.5-.1.2-.15.32-.3.49l-.44.5c-.14.14-.29.3-.13.59.16.29.72 1.2 1.55 1.94 1.06.95 1.95 1.24 2.23 1.38.29.15.46.13.63-.07.17-.2.72-.84.91-1.13.2-.29.39-.24.66-.14.27.1 1.7.8 1.99.95.29.15.48.22.55.34.07.13.07.75-.17 1.43Z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2.2c3.2 0 3.6 0 4.9.07 1.17.05 1.97.24 2.43.4a4 4 0 0 1 1.5.98c.44.44.75.92.97 1.5.17.46.36 1.26.41 2.43.06 1.3.07 1.7.07 4.9s0 3.6-.07 4.9c-.05 1.17-.24 1.97-.4 2.43a4.3 4.3 0 0 1-.98 1.5 4.3 4.3 0 0 1-1.5.97c-.46.17-1.26.36-2.43.41-1.3.06-1.7.07-4.9.07s-3.6 0-4.9-.07c-1.17-.05-1.97-.24-2.43-.4a4.3 4.3 0 0 1-1.5-.98 4.3 4.3 0 0 1-.98-1.5c-.16-.46-.35-1.26-.4-2.43C2.2 15.6 2.2 15.2 2.2 12s0-3.6.07-4.9c.05-1.17.24-1.97.4-2.43A4.3 4.3 0 0 1 4.17 3.2 4.3 4.3 0 0 1 5.67 2.2c.46-.16 1.26-.35 2.43-.4C9.4 2.2 9.8 2.2 12 2.2Zm0 4.9a4.9 4.9 0 1 0 0 9.8 4.9 4.9 0 0 0 0-9.8Zm0 8.08a3.18 3.18 0 1 1 0-6.36 3.18 3.18 0 0 1 0 6.36Zm6.24-8.28a1.14 1.14 0 1 1-2.29 0 1.14 1.14 0 0 1 2.29 0Z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.25-1.5 1.55-1.5h1.65V4.6c-.28-.04-1.27-.12-2.42-.12-2.4 0-4.03 1.46-4.03 4.14v2.28H7.5V14h2.75v8z"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M17.5 3h3.2l-7 8 8.2 10h-6.4l-5-6.1-5.7 6.1H1.6l7.5-8.5L1.2 3h6.6l4.5 5.6zm-1.1 16.1h1.8L7.7 4.8H5.8z"/></svg>',
};

export function starRow(rating, count) {
  const full = Math.round(Number(rating) || 0);
  return `<span class="stars" aria-label="${rating || 0} out of 5">${Array.from({ length: 5 }, (_, i) => `<span class="${i < full ? '' : 'off'}">★</span>`).join('')}</span>${count != null ? `<span style="font-size:.74rem;color:var(--ink-3);margin-left:6px">(${count})</span>` : ''}`;
}

// ---------------------------------------------------------------- API
export const api = {
  async request(path, { method = 'GET', body, headers = {}, raw = false } = {}) {
    const opts = {
      method,
      credentials: 'same-origin',
      headers: { ...headers },
    };
    if (body instanceof FormData) opts.body = body;
    else if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(`/api${path}`, opts);
    if (raw) return res;
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { error: text }; }
    if (!res.ok) {
      const err = new Error(data?.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  },
  get: (p) => api.request(p),
  post: (p, body) => api.request(p, { method: 'POST', body }),
  patch: (p, body) => api.request(p, { method: 'PATCH', body }),
  del: (p) => api.request(p, { method: 'DELETE' }),
  upload: (p, formData) => api.request(p, { method: 'POST', body: formData }),
};

// ---------------------------------------------------------------- toast
let toastStack;
export function toast(message, type = 'default') {
  if (!toastStack) {
    toastStack = h('div', { class: 'toast-stack', role: 'status', 'aria-live': 'polite' });
    document.body.append(toastStack);
  }
  const icon = type === 'success' ? icons.check : type === 'error' ? icons.x : null;
  const el = h('div', { class: `toast ${type === 'default' ? '' : type}`, html: `${icon || ''}<span>${esc(message)}</span>` });
  toastStack.append(el);
  setTimeout(() => {
    el.style.transition = 'opacity .25s, transform .25s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

// ---------------------------------------------------------------- cart store
const CART_KEY = 'mtr.cart.v1';
const FAV_KEY = 'mtr.favs.v1';

function readJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

class Store {
  constructor() {
    this.listeners = new Set();
    this.cart = readJSON(CART_KEY, []); // [{ variantId, productSlug, qty }]
    this.favs = readJSON(FAV_KEY, []);
    window.addEventListener('storage', (e) => {
      if (e.key === CART_KEY) { this.cart = readJSON(CART_KEY, []); this.emit(); }
    });
  }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.listeners.forEach((fn) => fn(this)); }

  get count() { return this.cart.reduce((s, i) => s + i.qty, 0); }
  get lines() { return this.cart; }

  add(item, qty = 1) {
    const found = this.cart.find((i) => i.variantId === item.variantId);
    if (found) found.qty = Math.min(20, found.qty + qty);
    else this.cart.push({ variantId: item.variantId, productSlug: item.productSlug, qty: Math.min(20, qty) });
    this.persist();
    return found ? 'updated' : 'added';
  }
  setQty(variantId, qty) {
    const line = this.cart.find((i) => i.variantId === Number(variantId));
    if (!line) return;
    if (qty <= 0) this.remove(variantId);
    else { line.qty = Math.min(20, qty); this.persist(); }
  }
  remove(variantId) {
    this.cart = this.cart.filter((i) => i.variantId !== Number(variantId));
    this.persist();
  }
  clear() { this.cart = []; this.persist(); }
  persist() { localStorage.setItem(CART_KEY, JSON.stringify(this.cart)); this.emit(); }

  isFav(id) { return this.favs.includes(id); }
  toggleFav(id) {
    this.favs = this.isFav(id) ? this.favs.filter((f) => f !== id) : [...this.favs, id];
    localStorage.setItem(FAV_KEY, JSON.stringify(this.favs));
    this.emit();
    return this.isFav(id);
  }
}
export const store = new Store();

// ---------------------------------------------------------------- auth store
export const auth = {
  user: null,
  async load() {
    try { this.user = (await api.get('/auth/me')).user; } catch { this.user = null; }
    return this.user;
  },
  get isStaff() { return !!this.user && this.user.role !== 'client'; },
  get isAdmin() { return this.user?.role === 'admin'; },
  async login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    this.user = res.user;
    return res.user;
  },
  async register(payload) {
    const res = await api.post('/auth/register', payload);
    this.user = res.user;
    return res.user;
  },
  async logout() {
    await api.post('/auth/logout', {}).catch(() => {});
    this.user = null;
  },
};

// ---------------------------------------------------------------- router
export class Router {
  constructor(routes) {
    this.routes = routes; // [{ pattern: '/shop/:slug?', render: fn }]
    window.addEventListener('popstate', () => this.resolve());
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-link]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('http') || href.startsWith('/api')) return;
      e.preventDefault();
      this.go(href);
    });
  }
  go(path, { replace = false } = {}) {
    if (replace) window.history.replaceState({}, '', path);
    else window.history.pushState({}, '', path);
    // Dashboard pages hide the storefront chrome; leaving them restores it.
    const inDash = path.startsWith('/admin') || path.startsWith('/sales');
    document.body.classList.toggle('dash-mode', inDash);
    this.resolve();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  match(path) {
    const clean = path.split('?')[0].replace(/\/+$/, '') || '/';
    for (const r of this.routes) {
      const parts = r.pattern.split('/').filter(Boolean);
      const segs = clean.split('/').filter(Boolean);
      const params = {};
      let ok = parts.length === segs.length;
      if (ok) {
        for (let i = 0; i < parts.length; i += 1) {
          if (parts[i].startsWith(':')) params[parts[i].slice(1)] = decodeURIComponent(segs[i]);
          else if (parts[i] !== segs[i]) { ok = false; break; }
        }
      }
      if (ok) return { route: r, params };
    }
    return null;
  }
  async resolve() {
    const url = new URL(window.location.href);
    const found = this.match(url.pathname);
    const query = Object.fromEntries(url.searchParams.entries());
    if (!found) {
      document.getElementById('app')?.replaceChildren(h('div', { class: 'page-narrow empty-state' }, [
        h('h1', {}, 'Page not found'),
        h('p', {}, 'The page you are looking for does not exist.'),
        h('a', { href: '/', 'data-link': '', class: 'btn btn-primary', style: 'margin-top:16px' }, 'Back to the store'),
      ]));
      return;
    }
    try {
      await found.route.render({ params: found.params, query, path: url.pathname });
    } catch (err) {
      console.error(err);
      toast(err.message || 'Something went wrong', 'error');
    }
  }
}

// ---------------------------------------------------------------- misc
export function debounce(fn, ms = 260) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

export function qs(name) {
  return new URLSearchParams(window.location.search).get(name);
}

export function statusPill(status) {
  return `<span class="pill ${esc(status)}">${esc(labelize(status))}</span>`;
}

/** Deterministic avatar initials. */
export function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('');
}
