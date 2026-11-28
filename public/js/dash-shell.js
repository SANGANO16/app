// public/js/dash-shell.js — shared chrome, widgets and helpers for both dashboards
import { h, $, $$, esc, icons, money, num, pct, api, auth, toast, fmtDate, fmtDateTime, timeAgo, labelize, statusPill, initials } from './core.js';

let cssLoaded = false;
function loadCss() {
  if (cssLoaded) return;
  cssLoaded = true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/styles/dash.css';
  document.head.append(link);
}

const NAV = {
  admin: [
    { group: 'Overview' },
    { label: 'Dashboard', href: '/admin', icon: 'grid', exact: true },
    { label: 'Orders', href: '/admin/orders', icon: 'box' },
    { group: 'Catalogue' },
    { label: 'Products', href: '/admin/products', icon: 'tag' },
    { label: 'Stock', href: '/admin/stock', icon: 'layers' },
    { label: 'Categories', href: '/admin/categories', icon: 'grid' },
    { label: 'Coupons', href: '/admin/coupons', icon: 'percent' },
    { group: 'People' },
    { label: 'Customers', href: '/admin/customers', icon: 'users' },
    { label: 'Staff & users', href: '/admin/users', icon: 'shield' },
    { group: 'Content' },
    { label: 'Reviews', href: '/admin/reviews', icon: 'star' },
    { label: 'Messages', href: '/admin/messages', icon: 'mail' },
    { label: 'Settings', href: '/admin/settings', icon: 'settings' },
    { label: 'Activity log', href: '/admin/activity', icon: 'clock' },
  ],
  sales: [
    { group: 'Workspace' },
    { label: 'Dashboard', href: '/sales', icon: 'grid', exact: true },
    { label: 'Orders', href: '/sales/orders', icon: 'box' },
    { label: 'Customers', href: '/sales/customers', icon: 'users' },
    { label: 'Reports', href: '/sales/reports', icon: 'chart' },
    { group: 'Jump to' },
    { label: 'Storefront', href: '/', icon: 'arrow', external: true },
    { label: 'Admin catalogs', href: '/admin/products', icon: 'tag', adminOnly: true },
  ],
};

/** Extra small icons the shop set does not carry. */
const extraIcons = {
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/></svg>',
  percent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M19 5 5 19"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M12 3 5 6v6c0 4.2 3 7.6 7 9 4-1.4 7-4.8 7-9V6l-7-3Z"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.6V4a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11h.1a2 2 0 1 1 0 4H21a1.7 1.7 0 0 0-1.6 1Z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M20.6 13.4 12 22l-9-9V4h9l8.6 8.6a1.4 1.4 0 0 1 0 2Z"/><circle cx="7.5" cy="7.5" r="1.4"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 20v-2a4 4 0 0 0-3-3.9M16.5 3.1A4 4 0 0 1 16.5 11"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 7L22 7"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><rect x="2" y="6" width="20" height="14" rx="2.5"/><path d="M2 10h20M17 15h1.5"/></svg>',
  truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M1 4h11v11H1zM12 8h5l4 4v3h-9"/><circle cx="5.5" cy="18" r="1.8"/><circle cx="17.5" cy="18" r="1.8"/></svg>',
  logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="16" height="16"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="20" height="20"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M12 5v14M5 12h14"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="14" height="14"><path d="M12 3v12M7 11l5 5 5-5M4 21h16"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="14" height="14"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="14" height="14"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="14" height="14"><path d="m4 12 5 5L20 6"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="14" height="14"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="16" height="16"><path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v5M12 17h.01"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="14" height="14"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/></svg>',
};

export const icon = (name, size = 18) => {
  const svg = extraIcons[name] || icons[name] || '';
  if (!size) return svg;
  return svg.includes('width="')
    ? svg.replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`)
    : svg.replace('<svg ', `<svg width="${size}" height="${size}" `);
};

export const ordersIcon = extraIcons.box;

/** Split `value` into its words and highlight the part matching `q`. */
export function hl(value, q) {
  const text = String(value ?? '');
  if (!q) return esc(text);
  const i = text.toLowerCase().indexOf(String(q).toLowerCase());
  if (i < 0) return esc(text);
  return `${esc(text.slice(0, i))}<mark style="background:#fff3bf;padding:0 1px;border-radius:2px">${esc(text.slice(i, i + String(q).length))}</mark>${esc(text.slice(i + String(q).length))}`;
}

/** Query-string builder that drops empty values. */
export function qstr(obj) {
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => {
    if (v === '' || v == null || v === false) return;
    p.set(k, String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : '';
}

/* ---------------------------------------------------------------- shell */

/**
 * Renders the dashboard frame: sidebar, top bar, and a body container.
 * Returns { body, topActions } so the view can fill them in.
 */
export function dashShell({ area, active }) {
  loadCss();
  document.body.classList.add('dash-mode');
  const nav = NAV[area] || NAV.sales;
  const root = $('#app');
  root.innerHTML = '';
  root.append(
    h('div', { class: 'dash', id: 'dashRoot' }, [
      h('aside', { class: 'dash-side', id: 'dashSide' }),
      h('div', { class: 'dash-main' }, [
        h('div', { class: 'dash-top', id: 'dashTop' }),
        h('div', { class: 'dash-body', id: 'dashBody' }, [h('div', { class: 'dash-loading' }, [h('span', { class: 'spinner' })])]),
      ]),
    ])
  );

  const side = $('#dashSide');
  side.innerHTML = `
    <div class="dash-brand">
      <img src="/media/logo/MTR LOGO.png" alt="MTR">
      <div>
        <strong>MTR TRADING</strong>
        <span>${area === 'admin' ? 'Admin console' : 'Sales workspace'}</span>
      </div>
    </div>
    <nav class="dash-nav">
      ${nav
        .map((item) => {
          if (item.group) return `<h5>${esc(item.group)}</h5>`;
          if (item.adminOnly && auth.user?.role !== 'admin') return '';
          const isActive = item.exact ? active === item.href : active.startsWith(item.href);
          return `<a href="${item.href}" ${item.external ? '' : 'data-link'} class="${isActive ? 'active' : ''}">
            ${icon(item.icon)}<span>${esc(item.label)}</span>
            ${item.count ? `<span class="badge-count">${item.count}</span>` : ''}
          </a>`;
        })
        .join('')}
    </nav>
    <div class="dash-user">
      <div class="avatar">${esc(initials(auth.user?.name || 'MTR'))}</div>
      <div class="meta"><strong>${esc(auth.user?.name || '')}</strong><span>${esc(auth.user?.role || '')}</span></div>
      <button id="dashLogout" title="Sign out" aria-label="Sign out">${extraIcons.logout}</button>
    </div>`;

  $('#dashLogout').addEventListener('click', async () => {
    await auth.logout();
    window.location.href = '/login';
  });

  // mobile drawer
  const top = $('#dashTop');
  top.innerHTML = `
    <button class="x-btn dash-burger" id="dashBurger" aria-label="Open menu">${extraIcons.menu}</button>
    <div><h1 id="dashTitle">Dashboard</h1><div class="sub" id="dashSub"></div></div>
    <div class="spacer"></div>
    <div class="dash-actions" id="dashActions"></div>`;
  $('#dashBurger').addEventListener('click', () => {
    $('#dashRoot').classList.add('side-open');
    const scrim = h('div', { class: 'dash-scrim' });
    scrim.addEventListener('click', () => { scrim.remove(); $('#dashRoot').classList.remove('side-open'); });
    document.body.append(scrim);
  });

  return {
    body: $('#dashBody'),
    actions: $('#dashActions'),
    setTitle(title, sub = '') {
      document.title = `${title} · MTR ${area === 'admin' ? 'Admin' : 'Sales'}`;
      $('#dashTitle').textContent = title;
      $('#dashSub').textContent = sub;
    },
  };
}

/* ---------------------------------------------------------------- widgets */

export function kpiCard({ label, value, foot, tone = '', iconName = 'chart' }) {
  return `
    <div class="kpi ${tone ? `k-${tone}` : ''}">
      <div class="kpi-icon">${icon(iconName, 16)}</div>
      <span class="kpi-label">${esc(label)}</span>
      <span class="kpi-value">${value}</span>
      ${foot ? `<span class="kpi-foot">${foot}</span>` : ''}
    </div>`;
}

/** Simple inline area/line chart from [{date, revenue, orders}]. */
export function lineChart(points, { height = 180, valueKey = 'revenue', labelKey = 'date' } = {}) {
  if (!points.length) return '<div class="dash-empty">No data in this range.</div>';
  const w = 640;
  const h2 = height;
  const pad = { l: 44, r: 10, t: 12, b: 22 };
  const max = Math.max(1, ...points.map((p) => Number(p[valueKey]) || 0));
  const stepX = (w - pad.l - pad.r) / Math.max(1, points.length - 1);
  const y = (v) => pad.t + (h2 - pad.t - pad.b) * (1 - (Number(v) || 0) / max);
  const coords = points.map((p, i) => [pad.l + i * stepX, y(p[valueKey])]);
  const line = coords.map(([x, yy], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${yy.toFixed(1)}`).join(' ');
  const area = `${line} L${coords.at(-1)[0].toFixed(1)},${h2 - pad.b} L${pad.l},${h2 - pad.b} Z`;
  const ticks = [0, 0.5, 1].map((f) => max * f);
  const xLabels = [0, Math.floor(points.length / 2), points.length - 1]
    .filter((v, i, a) => a.indexOf(v) === i)
    .map((i) => `<text class="axis-label" x="${coords[i][0]}" y="${h2 - 6}" text-anchor="middle">${esc(fmtDayShort(points[i][labelKey]))}</text>`)
    .join('');
  return `
    <svg class="linechart" viewBox="0 0 ${w} ${h2}" preserveAspectRatio="none" role="img" aria-label="Trend chart">
      <defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2e318e" stop-opacity=".2"/>
        <stop offset="100%" stop-color="#2e318e" stop-opacity="0"/>
      </linearGradient></defs>
      ${ticks.map((t) => `<line class="grid-line" x1="${pad.l}" x2="${w - pad.r}" y1="${y(t)}" y2="${y(t)}"/>
        <text class="axis-label" x="${pad.l - 8}" y="${y(t) + 3}" text-anchor="end">${shortNum(t)}</text>`).join('')}
      <path class="area" d="${area}"/>
      <path class="line" d="${line}"/>
      ${coords.map(([x, yy], i) => `<circle class="dot" cx="${x}" cy="${yy}" r="2.4"><title>${esc(points[i][labelKey])}: ${money(points[i][valueKey])}</title></circle>`).join('')}
      ${xLabels}
    </svg>`;
}

export function barList(rows, { labelKey = 'label', valueKey = 'value', fmt = money, tone = '' } = {}) {
  if (!rows.length) return '<div class="dash-empty">Nothing to show yet.</div>';
  const max = Math.max(1, ...rows.map((r) => Number(r[valueKey]) || 0));
  return `<div class="chart-bars">${rows
    .map((r) => {
      const v = Number(r[valueKey]) || 0;
      return `<div class="chart-bar">
        <span class="label" title="${esc(r[labelKey] || '—')}">${esc(r[labelKey] || '—')}</span>
        <span class="track"><span class="fill" style="width:${Math.max(2, (v / max) * 100).toFixed(1)}%${tone ? `;background:${tone}` : ''}"></span></span>
        <span class="val">${fmt(v)}</span>
      </div>`;
    })
    .join('')}</div>`;
}

export function sparkline(points, valueKey = 'revenue') {
  const max = Math.max(1, ...points.map((p) => Number(p[valueKey]) || 0));
  return `<div class="spark">${points
    .map((p) => `<span style="height:${Math.max(3, ((Number(p[valueKey]) || 0) / max) * 100)}%" title="${esc(p.date)}: ${money(p[valueKey])}"></span>`)
    .join('')}</div>`;
}

/** Standard table: columns [{ key, label, cls, render(row) }] */
export function dataTable({ columns, rows, empty = 'Nothing here yet.', rowHref }) {
  if (!rows.length) return `<div class="dash-empty">${empty}</div>`;
  return `<div class="table-scroll"><table class="dtable">
    <thead><tr>${columns.map((c) => `<th class="${c.cls || ''}">${esc(c.label)}</th>`).join('')}</tr></thead>
    <tbody>${rows
      .map(
        (r) => `<tr ${rowHref ? `data-href="${esc(rowHref(r))}" style="cursor:pointer"` : ''}>
          ${columns.map((c) => `<td class="${c.cls || ''}">${c.render ? c.render(r) : esc(r[c.key] ?? '—')}</td>`).join('')}
        </tr>`
      )
      .join('')}</tbody>
  </table></div>`;
}

export function modal({ title, body, footer, wide = false, onMount }) {
  const scrim = h('div', { class: 'modal-scrim' });
  scrim.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
      <div class="modal-head"><h3>${esc(title)}</h3><div class="spacer"></div>
        <button class="x-btn" data-close aria-label="Close">${extraIcons.close}</button></div>
      <div class="modal-body"></div>
      ${footer ? '<div class="modal-foot"></div>' : ''}
    </div>`;
  const box = scrim.querySelector('.modal-body');
  if (typeof body === 'string') box.innerHTML = body;
  else if (body) box.append(body);
  if (footer) {
    const foot = scrim.querySelector('.modal-foot');
    if (typeof footer === 'string') foot.innerHTML = footer;
    else foot.append(footer);
  }
  const close = () => scrim.remove();
  scrim.addEventListener('click', (e) => { if (e.target === scrim) close(); });
  scrim.querySelector('[data-close]').addEventListener('click', close);
  document.addEventListener('keydown', function esc2(e) {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc2); }
  });
  document.body.append(scrim);
  onMount?.(scrim, close);
  return { el: scrim, close, body: box };
}

export function confirmDialog(message, { title = 'Please confirm', danger = true, confirmLabel = 'Confirm' } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const m = modal({
      title,
      body: `<p style="font-size:.86rem;line-height:1.6;margin:0">${esc(message)}</p>`,
      footer: `<button class="dbtn ghost" data-no>Cancel</button>
               <button class="dbtn ${danger ? 'danger' : ''}" data-yes>${esc(confirmLabel)}</button>`,
      onMount(el, close) {
        el.querySelector('[data-no]').onclick = () => { settled = true; close(); resolve(false); };
        el.querySelector('[data-yes]').onclick = () => { settled = true; close(); resolve(true); };
      },
    });
    // if closed via scrim/X, treat as cancel
    const obs = new MutationObserver(() => {
      if (!m.el.isConnected && !settled) { resolve(false); obs.disconnect(); }
    });
    obs.observe(document.body, { childList: true });
  });
}

export function tabs(items, active, onChange) {
  const el = h('div', { class: 'tabs-dash' });
  el.innerHTML = items.map((i) => `<button data-tab="${esc(i.value)}" class="${i.value === active ? 'active' : ''}">${esc(i.label)}${i.count != null ? ` <span style="opacity:.55">(${i.count})</span>` : ''}</button>`).join('');
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    $$('[data-tab]', el).forEach((x) => x.classList.toggle('active', x === b));
    onChange(b.dataset.tab);
  });
  return el;
}

/* ---------------------------------------------------------------- helpers */

export function shortNum(n) {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(v % 1e6 === 0 ? 0 : 1)}M`;
  if (Math.abs(v) >= 1e3) return `${Math.round(v / 1e3)}k`;
  return String(v);
}

export function fmtDayShort(iso) {
  if (!iso) return '';
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00Z`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function statusOptions(statuses, current) {
  return statuses.map((s) => `<option value="${esc(s)}" ${s === current ? 'selected' : ''}>${esc(labelize(s))}</option>`).join('');
}

export function csvDownload(path) {
  window.open(path.startsWith('/api') ? path : `/api${path}`, '_blank');
}

export { money, num, pct, api, auth, toast, fmtDate, fmtDateTime, timeAgo, labelize, statusPill, initials, esc, h, $, $$ };
