// public/js/sales.js — sales manager workspace
import {
  money, num, pct, api, auth, toast, fmtDate, fmtDateTime, timeAgo, labelize, statusPill, initials, esc, h, $, $$,
} from './dash-shell.js';
import {
  dashShell, kpiCard, lineChart, barList, dataTable, modal, confirmDialog, icon, hl, qstr, shortNum, fmtDayShort,
} from './dash-shell.js';

const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'out_for_delivery', 'delivered', 'cancelled', 'returned'];
const PAYMENT_METHODS = ['cash', 'momo', 'airtel', 'bank', 'card'];
/** Mirrors server/lib/orders.js TRANSITIONS — the server re-validates every change. */
const TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled', 'returned'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

const nextTarget = (next, fallback) => {
  if (next) window.history.pushState({}, '', next);
  window.__router?.resolve();
};

/* ==================================================================== dashboard */
export async function SalesDashboard() {
  const ui = dashShell({ area: 'sales', active: '/sales' });
  ui.setTitle('Sales dashboard', 'Your pipeline at a glance');
  ui.actions.innerHTML = `
    <button class="dbtn ghost" id="newOrder">${icon('plus', 14)} New order</button>
    <a class="dbtn" href="/sales/reports" data-link>${icon('chart', 14)} Reports</a>`;

  const data = await api.get('/sales/dashboard');
  const { kpis, pipelineByStatus, trend, needsAction, topProducts, leaderboard } = data;
  const byStatus = Object.fromEntries(pipelineByStatus.map((p) => [p.status, p]));
  const money2 = (n) => money(n);

  ui.body.innerHTML = `
    <div class="kpi-grid">
      ${kpiCard({ label: 'Revenue today', value: money(kpis.today.revenue), tone: 'green', iconName: 'wallet',
        foot: `${kpis.today.orders} order${kpis.today.orders === 1 ? '' : 's'} · ${money(kpis.today.collected)} collected` })}
      ${kpiCard({ label: 'This week', value: money(kpis.week.revenue), iconName: 'chart',
        foot: `${kpis.week.orders} orders · AOV ${money(kpis.week.revenue / Math.max(1, kpis.week.orders))}` })}
      ${kpiCard({ label: 'This month', value: money(kpis.month.revenue), iconName: 'chart',
        foot: `${kpis.month.orders} orders · ${kpis.conversion}% conversion` })}
      ${kpiCard({ label: 'Open pipeline', value: money(kpis.pipeline.outstanding), tone: 'orange', iconName: 'box',
        foot: `${kpis.pipeline.orders} orders awaiting action` })}
      ${kpiCard({ label: 'Delivered this month', value: num(kpis.deliveredThisMonth), tone: 'green', iconName: 'truck',
        foot: `Avg order ${money(kpis.avgOrderValue)}` })}
    </div>

    <div class="dash-grid two">
      <div class="card">
        <div class="card-head"><div><h3>Revenue trend</h3><div class="sub">Last 14 days, cancelled orders excluded</div></div>
          <div class="spacer"></div><span class="pill on">${money(trend.reduce((a, b) => a + b.revenue, 0))}</span></div>
        <div class="card-body">${lineChart(trend)}</div>
      </div>
      <div class="card">
        <div class="card-head"><div><h3>Needs your attention</h3><div class="sub">Pending, out for delivery or unpaid</div></div></div>
        <div class="card-body flush">
          ${needsAction.length ? `<div class="row-list">${needsAction.map((o) => `
            <a class="row-item" href="/sales/orders/${o.id}" data-link style="text-decoration:none;color:inherit">
              <div class="grow">
                <strong>${esc(o.order_no)} · ${esc(o.customer_name)}</strong>
                <span>${esc(o.customer_phone)} · ${timeAgo(o.created_at)}</span>
              </div>
              <div class="end">
                <div>${money(o.total)}</div>
                <div style="margin-top:3px">${statusPill(o.status)}</div>
              </div>
            </a>`).join('')}</div>`
            : '<div class="dash-empty">All clear — nothing needs follow-up.</div>'}
        </div>
        <div class="card-foot"><a href="/sales/orders?status=pending" data-link>Open the full pipeline →</a></div>
      </div>
    </div>

    <div class="dash-grid even">
      <div class="card">
        <div class="card-head"><h3>Pipeline by status</h3><div class="spacer"></div>
          <a href="/sales/orders" data-link class="dbtn ghost sm">View orders</a></div>
        <div class="card-body">
          <div class="pipe">
            ${ORDER_STATUSES.slice(0, 5).map((s) => `
              <div class="pipe-col">
                <h6>${labelize(s)}</h6>
                <div class="big">${num(byStatus[s]?.count || 0)}</div>
                <div class="sm">${money(byStatus[s]?.value || 0)}</div>
              </div>`).join('')}
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Top products this month</h3><div class="spacer"></div><span class="sub">by revenue</span></div>
        <div class="card-body">
          ${barList(topProducts.map((p) => ({ label: p.name, value: p.revenue })), { fmt: (v) => money(v) })}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head"><h3>Team leaderboard</h3><div class="spacer"></div><span class="sub">This month</span></div>
      <div class="card-body flush">
        ${leaderboard.length ? `<table class="dtable">
          <thead><tr><th>Agent</th><th class="num">Orders</th><th class="num">Revenue</th><th class="num">Share</th></tr></thead>
          <tbody>${leaderboard.map((l) => {
            const total = leaderboard.reduce((a, b) => a + b.revenue, 0) || 1;
            return `<tr>
              <td><div style="display:flex;align-items:center;gap:9px"><div class="avatar">${esc(initials(l.name))}</div>
                <span class="strong">${esc(l.name)}</span></div></td>
              <td class="num">${num(l.orders)}</td>
              <td class="num strong">${money(l.revenue)}</td>
              <td class="num muted">${Math.round((l.revenue / total) * 100)}%</td>
            </tr>`;
          }).join('')}</tbody>
        </table>` : '<div class="dash-empty">No sales recorded yet.</div>'}
      </div>
    </div>`;

  $('#newOrder', ui.actions).addEventListener('click', () => openManualOrder(() => SalesDashboard()));
}

/* ==================================================================== orders list */
export async function SalesOrders({ query = {} }) {
  const ui = dashShell({ area: 'sales', active: '/sales/orders' });
  ui.setTitle('Orders', 'Every order in your pipeline');
  ui.actions.innerHTML = `<button class="dbtn" id="newOrderBtn">${icon('plus', 14)} New order</button>`;

  const state = {
    status: query.status || 'all',
    q: query.q || '',
    payment: query.payment || 'all',
    page: Number(query.page) || 1,
  };

  ui.body.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <input type="search" id="oq" placeholder="Search order no, name or phone…" value="${esc(state.q)}">
        <select id="ostatus">
          <option value="all">All statuses</option>
          ${ORDER_STATUSES.map((s) => `<option value="${s}" ${state.status === s ? 'selected' : ''}>${labelize(s)}</option>`).join('')}
          <option value="open" ${state.status === 'open' ? 'selected' : ''}>Open (not delivered)</option>
        </select>
        <select id="opay">
          <option value="all">Any payment</option>
          ${['unpaid', 'deposit', 'paid', 'refunded'].map((p) => `<option value="${p}" ${state.payment === p ? 'selected' : ''}>${labelize(p)}</option>`).join('')}
        </select>
        <div class="spacer"></div>
        <span id="osum" class="sub" style="font-size:.76rem;color:#7b8195"></span>
      </div>
      <div id="otable"><div class="dash-loading"><span class="spinner"></span></div></div>
      <div class="card-foot" id="opager"></div>
    </div>`;

  const load = async () => {
    const params = qstr({
      status: state.status === 'all' ? '' : state.status === 'open' ? 'pending,confirmed,processing,out_for_delivery' : state.status,
      q: state.q,
      payment: state.payment === 'all' ? '' : state.payment,
      page: state.page,
      limit: 20,
    });
    window.history.replaceState({}, '', `/sales/orders${params}`);
    const res = await api.get(`/sales/orders${params}`);
    const sum = res.items.reduce((a, o) => a + o.total, 0);
    $('#osum').textContent = `${num(res.total)} orders · ${money(sum)} on this page`;
    $('#otable').innerHTML = dataTable({
      rows: res.items,
      rowHref: (o) => `/sales/orders/${o.id}`,
      empty: 'No orders match these filters.',
      columns: [
        { label: 'Order', render: (o) => `<a href="/sales/orders/${o.id}" data-link class="row-link">${hl(o.order_no, state.q)}</a>
            <div class="muted" style="font-size:.72rem">${fmtDateTime(o.created_at)}</div>` },
        { label: 'Customer', render: (o) => `<span class="strong">${hl(o.customer_name, state.q)}</span>
            <div class="muted" style="font-size:.72rem">${hl(o.customer_phone, state.q)} · ${esc(o.city || '—')}</div>` },
        { label: 'Items', cls: 'num', render: (o) => num(o.item_count) },
        { label: 'Total', cls: 'num strong', render: (o) => money(o.total) },
        { label: 'Paid', cls: 'num', render: (o) => `<span class="${o.amount_paid >= o.total ? '' : 'muted'}">${money(o.amount_paid)}</span>` },
        { label: 'Payment', render: (o) => statusPill(o.payment_status) },
        { label: 'Status', render: (o) => statusPill(o.status) },
        { label: 'Agent', render: (o) => esc(o.agent_name || '—') },
      ],
    });
    $$('#otable tbody tr[data-href]').forEach((tr) => tr.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      nextTarget(tr.dataset.href);
    }));
    $('#opager').innerHTML = res.pages > 1
      ? `<div style="display:flex;gap:6px;justify-content:flex-end">
          ${Array.from({ length: res.pages }, (_, i) => `<button class="dbtn ${i + 1 === res.page ? '' : 'ghost'} sm" data-p="${i + 1}">${i + 1}</button>`).join('')}
        </div>`
      : `Showing ${num(res.total)} order${res.total === 1 ? '' : 's'}`;
    $$('#opager [data-p]').forEach((b) => b.addEventListener('click', () => { state.page = Number(b.dataset.p); load(); }));
  };

  const debounced = (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => { state.page = 1; load(); }, 280); }; })();
  $('#oq').addEventListener('input', (e) => { state.q = e.target.value; debounced(); });
  $('#ostatus').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  $('#opay').addEventListener('change', (e) => { state.payment = e.target.value; state.page = 1; load(); });
  $('#newOrderBtn').addEventListener('click', () => openManualOrder(load));

  await load();
}

/* ==================================================================== single order */
export async function SalesOrder({ params }) {
  const ui = dashShell({ area: 'sales', active: '/sales/orders' });
  ui.setTitle('Order detail', `#${params.id}`);
  ui.actions.innerHTML = `<a class="dbtn ghost" href="/sales/orders" data-link>← Back to orders</a>`;

  const data = await api.get(`/sales/orders/${params.id}`);
  const { order, items, payments = [], customer } = data;
  ui.setTitle(order.order_no, `${order.customer_name} · ${fmtDate(order.created_at)}`);
  ui.actions.innerHTML = `
    <a class="dbtn ghost" href="/sales/orders" data-link>← Back</a>
    <a class="dbtn ghost" target="_blank" href="/order/${esc(order.order_no)}">Customer view</a>
    <button class="dbtn" id="copyNo">${icon('edit', 14)} Copy no.</button>`;

  const nextStates = TRANSITIONS[order.status] || [];
  const outstanding = Math.max(0, order.total - order.amount_paid);

  ui.body.innerHTML = `
    <div class="dash-grid two">
      <div>
        <div class="card" style="margin-bottom:16px">
          <div class="card-head">
            <div><h3>${esc(order.customer_name)}</h3>
              <div class="sub">${esc(order.customer_phone)}${order.customer_email ? ` · ${esc(order.customer_email)}` : ''}</div></div>
            <div class="spacer"></div>${statusPill(order.status)}${statusPill(order.payment_status)}
          </div>
          <div class="card-body">
            <div class="field-grid">
              <div><span class="kpi-label">Delivery city</span><div>${esc(order.city || '—')}</div></div>
              <div><span class="kpi-label">Channel</span><div style="text-transform:capitalize">${esc(order.channel || '—')}</div></div>
              <div class="full"><span class="kpi-label">Address</span><div>${esc(order.address || '—')}</div></div>
              ${order.note ? `<div class="full"><span class="kpi-label">Customer note</span><div>${esc(order.note)}</div></div>` : ''}
              ${order.delivery_date ? `<div><span class="kpi-label">Delivery date</span><div>${fmtDate(order.delivery_date)}</div></div>` : ''}
              <div><span class="kpi-label">Created</span><div>${fmtDateTime(order.created_at)}</div></div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3>Items</h3></div>
          <div class="card-body flush">
            <table class="dtable">
              <thead><tr><th>Product</th><th>SKU</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Total</th></tr></thead>
              <tbody>${items.map((i) => `<tr>
                <td><span class="strong">${esc(i.name)}</span><div class="muted" style="font-size:.72rem">${esc(i.label || '')}</div></td>
                <td class="muted">${esc(i.sku)}</td>
                <td class="num">${num(i.qty)}</td>
                <td class="num">${money(i.unit_price)}</td>
                <td class="num strong">${money(i.line_total)}</td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
          <div class="card-body" style="border-top:1px solid #e8eaf1">
            <div class="stat-line"><span>Subtotal</span><strong>${money(order.subtotal)}</strong></div>
            ${order.discount ? `<div class="stat-line"><span>Discount${order.coupon_code ? ` (${esc(order.coupon_code)})` : ''}</span><strong>-${money(order.discount)}</strong></div>` : ''}
            <div class="stat-line"><span>Delivery</span><strong>${money(order.delivery_fee)}</strong></div>
            <div class="stat-line" style="font-size:.92rem"><span>Total</span><strong>${money(order.total)}</strong></div>
            <div class="stat-line"><span>Paid</span><strong style="color:#1b7a3c">${money(order.amount_paid)}</strong></div>
            <div class="stat-line"><span>Balance due</span><strong style="color:${outstanding ? '#b3261e' : '#1b7a3c'}">${money(outstanding)}</strong></div>
          </div>
        </div>
      </div>

      <div>
        <div class="card" style="margin-bottom:16px">
          <div class="card-head"><h3>Advance status</h3></div>
          <div class="card-body">
            ${nextStates.length ? `<div class="field">
                <label for="nextStatus">Move this order to</label>
                <select id="nextStatus">${nextStates.map((s) => `<option value="${s}">${labelize(s)}</option>`).join('')}</select>
                <span class="hint">Stock reserves when the order is confirmed.</span>
              </div>
              <div class="field" style="margin-top:10px"><label for="statusNote">Note (optional)</label>
                <input id="statusNote" placeholder="e.g. customer rescheduled to Friday"></div>
              <button class="dbtn green" id="applyStatus" style="margin-top:12px;width:100%">${icon('check', 14)} Update status</button>`
              : '<div class="dash-empty">This order is closed — no further transitions.</div>'}
          </div>
        </div>

        <div class="card" style="margin-bottom:16px">
          <div class="card-head"><h3>Payments</h3><div class="spacer"></div>
            ${outstanding ? '<button class="dbtn sm" id="addPay">Record payment</button>' : '<span class="pill paid">Settled</span>'}</div>
          <div class="card-body flush">
            ${payments.length ? `<div class="row-list">${payments.map((p) => `
              <div class="row-item"><div class="grow"><strong>${money(p.amount)} · ${esc(labelize(p.method))}</strong>
                <span>${fmtDateTime(p.created_at)}${p.reference ? ` · ${esc(p.reference)}` : ''}${p.received_by_name ? ` · ${esc(p.received_by_name)}` : ''}</span></div>
                <div class="end"><span class="pill paid">${esc(p.note || 'payment')}</span></div></div>`).join('')}</div>`
              : '<div class="dash-empty">No payments recorded yet.</div>'}
          </div>
        </div>

        <div class="card" style="margin-bottom:16px">
          <div class="card-head"><h3>Assign agent</h3></div>
          <div class="card-body">
            <select id="assignTo" style="width:100%;height:34px;border-radius:8px;border:1px solid #d9dce8;font-family:inherit;padding:0 8px">
              <option value="">Unassigned</option>
            </select>
            <button class="dbtn ghost" id="doAssign" style="margin-top:10px;width:100%">Save assignment</button>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3>Timeline</h3></div>
          <div class="card-body">
            <div class="stat-line"><span>Placed</span><strong>${fmtDateTime(order.created_at)}</strong></div>
            <div class="stat-line"><span>Last update</span><strong>${fmtDateTime(order.updated_at)}</strong></div>
            ${order.delivery_date ? `<div class="stat-line"><span>Delivery date</span><strong>${fmtDate(order.delivery_date)}</strong></div>` : ''}
            ${order.delivered_at ? `<div class="stat-line"><span>Delivered</span><strong>${fmtDateTime(order.delivered_at)}</strong></div>` : ''}
            ${order.cancelled_reason ? `<div class="stat-line"><span>Cancelled</span><strong>${esc(order.cancelled_reason)}</strong></div>` : ''}
            ${customer ? `<div class="stat-line"><span>Customer since</span><strong>${fmtDate(customer.created_at)}</strong></div>` : ''}
          </div>
          ${nextStates.length ? `<div class="card-foot">Next allowed: ${nextStates.map(labelize).join(' · ')}</div>` : ''}
        </div>
      </div>
    </div>`;

  $('#copyNo', ui.actions)?.addEventListener('click', async () => {
    await navigator.clipboard.writeText(order.order_no);
    toast('Order number copied');
  });

  $('#applyStatus')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await api.patch(`/sales/orders/${order.id}/status`, {
        status: $('#nextStatus').value,
        reason: $('#statusNote').value.trim() || undefined,
      });
      toast('Order updated');
      SalesOrder({ params });
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
    }
  });

  $('#addPay')?.addEventListener('click', () => openPayment(order, outstanding, () => SalesOrder({ params })));

  // agents for assignment
  const { items: agents } = await api.get('/sales/agents');
  const sel = $('#assignTo');
  agents.forEach((a) => {
    const o = document.createElement('option');
    o.value = a.id;
    o.textContent = a.name;
    o.selected = a.id === order.assigned_to;
    sel.append(o);
  });
  $('#doAssign').addEventListener('click', async () => {
    try {
      await api.patch(`/sales/orders/${order.id}/assign`, { assigned_to: sel.value ? Number(sel.value) : null });
      toast('Assignment saved');
    } catch (err) { toast(err.message, 'error'); }
  });
}

/* ==================================================================== customers */
export async function SalesCustomers({ query = {} }) {
  const ui = dashShell({ area: 'sales', active: '/sales/customers' });
  ui.setTitle('Customers', 'Everyone who has bought from MTR');
  const state = { q: query.q || '' };
  ui.body.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <input type="search" id="cq" placeholder="Search name, phone or email…" value="${esc(state.q)}">
        <div class="spacer"></div><span class="sub" id="csum" style="font-size:.76rem"></span>
      </div>
      <div id="ctable"><div class="dash-loading"><span class="spinner"></span></div></div>
    </div>`;

  const load = async () => {
    const res = await api.get(`/sales/customers${qstr({ q: state.q })}`);
    $('#csum').textContent = `${num(res.items.length)} customers`;
    $('#ctable').innerHTML = dataTable({
      rows: res.items,
      rowHref: (c) => `/sales/customers/${c.id}`,
      empty: 'No customers yet.',
      columns: [
        { label: 'Customer', render: (c) => `<div style="display:flex;gap:9px;align-items:center">
            <div class="avatar">${esc(initials(c.name))}</div>
            <div><span class="strong">${hl(c.name, state.q)}</span>
            <div class="muted" style="font-size:.72rem">${hl(c.phone, state.q)}${c.email ? ` · ${hl(c.email, state.q)}` : ''}</div></div></div>` },
        { label: 'City', render: (c) => esc(c.city || '—') },
        { label: 'Orders', cls: 'num', render: (c) => num(c.order_count) },
        { label: 'Lifetime value', cls: 'num strong', render: (c) => money(c.lifetime_value) },
        { label: 'Last order', render: (c) => (c.last_order_at ? timeAgo(c.last_order_at) : '—') },
      ],
    });
    $$('#ctable tbody tr[data-href]').forEach((tr) => tr.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      nextTarget(tr.dataset.href);
    }));
  };
  let t;
  $('#cq').addEventListener('input', (e) => {
    state.q = e.target.value;
    clearTimeout(t); t = setTimeout(load, 280);
  });
  await load();
}

export async function SalesCustomer({ params }) {
  const ui = dashShell({ area: 'sales', active: '/sales/customers' });
  const { customer, orders } = await api.get(`/sales/customers/${params.id}`);
  ui.setTitle(customer.name, customer.phone || '');
  ui.actions.innerHTML = `<a class="dbtn ghost" href="/sales/customers" data-link>← All customers</a>`;

  const ltv = orders.filter((o) => !['cancelled', 'returned'].includes(o.status)).reduce((a, o) => a + o.total, 0);
  ui.body.innerHTML = `
    <div class="kpi-grid">
      ${kpiCard({ label: 'Lifetime value', value: money(ltv), tone: 'green', iconName: 'wallet' })}
      ${kpiCard({ label: 'Orders', value: num(orders.length), iconName: 'box' })}
      ${kpiCard({ label: 'Avg order', value: money(ltv / Math.max(1, orders.length)), iconName: 'chart' })}
      ${kpiCard({ label: 'Last order', value: orders[0] ? timeAgo(orders[0].created_at) : '—', iconName: 'clock' })}
    </div>
    <div class="dash-grid two">
      <div class="card">
        <div class="card-head"><h3>Order history</h3></div>
        <div class="card-body flush">
          ${orders.length ? `<table class="dtable"><thead><tr>
            <th>Order</th><th>Date</th><th class="num">Total</th><th>Status</th></tr></thead>
            <tbody>${orders.map((o) => `<tr>
              <td><a class="row-link" href="/sales/orders/${o.id}" data-link>${esc(o.order_no)}</a></td>
              <td class="muted">${fmtDate(o.created_at)}</td>
              <td class="num strong">${money(o.total)}</td>
              <td>${statusPill(o.status)}</td></tr>`).join('')}</tbody></table>`
            : '<div class="dash-empty">No orders yet.</div>'}
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Contact & notes</h3></div>
        <div class="card-body">
          <div class="field-grid one">
            <div class="field"><label>Name</label><input id="cName" value="${esc(customer.name)}"></div>
            <div class="field"><label>Phone</label><input id="cPhone" value="${esc(customer.phone || '')}"></div>
            <div class="field"><label>Email</label><input id="cEmail" value="${esc(customer.email || '')}"></div>
            <div class="field"><label>City</label><input id="cCity" value="${esc(customer.city || '')}"></div>
            <div class="field"><label>Address</label><input id="cAddr" value="${esc(customer.address || '')}"></div>
            <div class="field"><label>Internal notes</label><textarea id="cNotes">${esc(customer.notes || '')}</textarea></div>
          </div>
          <button class="dbtn" id="saveC" style="margin-top:14px">${icon('check', 14)} Save customer</button>
          <div style="margin-top:12px">
            <a class="dbtn ghost" href="tel:${esc(customer.phone || '')}">${icon('phone', 14)} Call</a>
            <a class="dbtn ghost" href="https://wa.me/${esc(String(customer.phone || '').replace(/\D/g, ''))}" target="_blank" rel="noopener">WhatsApp</a>
          </div>
        </div>
      </div>
    </div>`;

  $('#saveC').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await api.patch(`/sales/customers/${customer.id}`, {
        name: $('#cName').value, phone: $('#cPhone').value, email: $('#cEmail').value,
        city: $('#cCity').value, address: $('#cAddr').value, notes: $('#cNotes').value,
      });
      toast('Customer saved');
    } catch (err) { toast(err.message, 'error'); }
    btn.disabled = false;
  });
}

/* ==================================================================== reports */
export async function SalesReports({ query = {} }) {
  const ui = dashShell({ area: 'sales', active: '/sales/reports' });
  ui.setTitle('Reports', 'Revenue, margin and product performance');
  const days = Number(query.days) || 30;
  const data = await api.get(`/sales/reports?days=${days}`);
  const { totals, daily, byChannel, byCategory, byCity, topProducts, customers, range } = data;

  ui.actions.innerHTML = `
    <div class="seg" id="rangeSeg">
      ${[7, 30, 90, 180].map((d) => `<button data-d="${d}" class="${d === days ? 'active' : ''}">${d}d</button>`).join('')}
    </div>
    <button class="dbtn ghost" onclick="window.print()">Print / PDF</button>`;

  ui.body.innerHTML = `
    <div class="note" style="margin-bottom:16px">
      Showing <b>${days} days</b> from ${fmtDate(range.start)} to ${fmtDate(new Date().toISOString())} · revenue excludes cancelled and returned orders.
    </div>
    <div class="kpi-grid">
      ${kpiCard({ label: 'Revenue', value: money(totals.revenue), tone: 'green', iconName: 'wallet', foot: `${num(totals.orders)} orders` })}
      ${kpiCard({ label: 'Collected', value: money(totals.collected), iconName: 'wallet', foot: `${money(totals.revenue - totals.collected)} outstanding` })}
      ${kpiCard({ label: 'Gross profit', value: money(totals.grossProfit), iconName: 'chart', foot: `${totals.margin}% margin` })}
      ${kpiCard({ label: 'Discounts given', value: money(totals.discounts), tone: 'orange', iconName: 'percent' })}
      ${kpiCard({ label: 'New customers', value: num(customers.newOnes || 0), iconName: 'users', foot: `${num(customers.total)} total` })}
    </div>

    <div class="card" style="margin-bottom:18px">
      <div class="card-head"><div><h3>Daily revenue</h3><div class="sub">${daily.length} days with activity</div></div></div>
      <div class="card-body">${lineChart(daily, { height: 200 })}</div>
    </div>

    <div class="dash-grid even" style="margin-bottom:18px">
      <div class="card"><div class="card-head"><h3>Revenue by channel</h3></div>
        <div class="card-body">${barList(byChannel.map((c) => ({ label: labelize(c.channel || 'unknown'), value: c.revenue })), {})}</div></div>
      <div class="card"><div class="card-head"><h3>Revenue by category</h3></div>
        <div class="card-body">${barList(byCategory.map((c) => ({ label: labelize(c.category || 'unknown'), value: c.revenue })), {})}</div></div>
    </div>

    <div class="dash-grid even" style="margin-bottom:18px">
      <div class="card"><div class="card-head"><h3>Top cities</h3></div>
        <div class="card-body">${barList(byCity.slice(0, 8).map((c) => ({ label: c.city, value: c.revenue })), {})}</div></div>
      <div class="card"><div class="card-head"><h3>Customers by city</h3></div>
        <div class="card-body">${barList(byCity.slice(0, 8).map((c) => ({ label: c.city, value: c.orders })), { fmt: (v) => `${num(v)} orders` })}</div></div>
    </div>

    <div class="card">
      <div class="card-head"><h3>Best sellers</h3><div class="spacer"></div><span class="sub">by revenue</span></div>
      <div class="card-body flush">
        <table class="dtable">
          <thead><tr><th>Product</th><th>SKU</th><th class="num">Units</th><th class="num">Revenue</th><th class="num">Cost</th><th class="num">Margin</th></tr></thead>
          <tbody>${topProducts.map((p) => {
            const margin = p.revenue ? Math.round(((p.revenue - p.cost) / p.revenue) * 100) : 0;
            return `<tr><td class="strong">${esc(p.name)}</td><td class="muted">${esc(p.sku)}</td>
              <td class="num">${num(p.qty)}</td><td class="num strong">${money(p.revenue)}</td>
              <td class="num muted">${money(p.cost)}</td>
              <td class="num"><span class="pill ${margin >= 25 ? 'paid' : margin >= 10 ? 'deposit' : 'unpaid'}">${margin}%</span></td></tr>`;
          }).join('')}</tbody>
        </table>
      </div>
    </div>`;

  $('#rangeSeg', ui.actions).addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    nextTarget(`/sales/reports?days=${b.dataset.d}`);
  });
}

/* ==================================================================== modals */

/** Staff-created order (phone / walk-in). Picks products by variant. */
export async function openManualOrder(onDone) {
  const wrap = h('div', {});
  wrap.innerHTML = `
    <div class="field-grid">
      <div class="field"><label>Customer name</label><input id="moName" placeholder="Full name"></div>
      <div class="field"><label>Phone</label><input id="moPhone" placeholder="07xx xxx xxx"></div>
      <div class="field"><label>Email (optional)</label><input id="moEmail" type="email"></div>
      <div class="field"><label>City</label><input id="moCity" value="Kigali"></div>
      <div class="field full"><label>Address</label><input id="moAddr" placeholder="Street, sector, landmark"></div>
      <div class="field full"><label>Note</label><input id="moNote" placeholder="Anything the delivery team should know"></div>
    </div>
    <hr style="border:0;border-top:1px solid #e8eaf1;margin:16px 0">
    <div class="field"><label>Search a product</label>
      <input id="moSearch" placeholder="Type to search the catalogue…" autocomplete="off">
      <div id="moResults" style="margin-top:6px"></div>
    </div>
    <div id="moLines" style="margin-top:12px"></div>
    <div id="moTotals" style="margin-top:14px"></div>`;

  const lines = [];
  const m = modal({
    title: 'New order',
    wide: true,
    body: wrap,
    footer: `<button class="dbtn ghost" data-cancel>Cancel</button><button class="dbtn green" id="moSubmit">${icon('check', 14)} Create order</button>`,
  });

  const renderLines = () => {
    const box = $('#moLines', wrap);
    box.innerHTML = lines.length
      ? `<table class="dtable"><thead><tr><th>Item</th><th class="num">Price</th><th class="num">Qty</th><th class="num">Total</th><th></th></tr></thead>
        <tbody>${lines.map((l, i) => `<tr>
          <td><span class="strong">${esc(l.name)}</span><div class="muted" style="font-size:.72rem">${esc(l.label)}</div></td>
          <td class="num">${money(l.price)}</td>
          <td class="num"><input type="number" min="1" value="${l.qty}" data-qty="${i}" style="width:56px;padding:3px 5px;border:1px solid #d9dce8;border-radius:6px;font-family:inherit"></td>
          <td class="num strong">${money(l.price * l.qty)}</td>
          <td><button class="dbtn ghost sm" data-del="${i}">${icon('trash', 12)}</button></td></tr>`).join('')}</tbody></table>`
      : '<div class="dash-empty">No items yet — search above to add products.</div>';
    const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
    $('#moTotals', wrap).innerHTML = `<div class="stat-line"><span>Subtotal</span><strong>${money(subtotal)}</strong></div>
      <div class="stat-line"><span>Delivery (estimated)</span><strong id="moDeliv">—</strong></div>`;
    $$('[data-qty]', box).forEach((inp) => inp.addEventListener('change', () => {
      const i = Number(inp.dataset.qty);
      lines[i].qty = Math.max(1, Number(inp.value) || 1);
      renderLines();
    }));
    $$('[data-del]', box).forEach((b) => b.addEventListener('click', () => {
      lines.splice(Number(b.dataset.del), 1); renderLines();
    }));
    // delivery estimate from the server keeps pricing in one place
    api.post('/shop/cart/quote', { items: lines.map((l) => ({ variant_id: l.variant_id, qty: l.qty })), city: $('#moCity', wrap)?.value })
      .then((q) => { const el = $('#moDeliv', wrap); if (el) el.textContent = money(q.delivery_fee); })
      .catch(() => {});
  };

  let t;
  $('#moSearch', wrap).addEventListener('input', (e) => {
    clearTimeout(t);
    const q = e.target.value.trim();
    if (q.length < 2) { $('#moResults', wrap).innerHTML = ''; return; }
    t = setTimeout(async () => {
      const res = await api.get(`/catalog/products${qstr({ q, limit: 6 })}`);
      $('#moResults', wrap).innerHTML = res.items.length
        ? `<div class="row-list" style="border:1px solid #e8eaf1;border-radius:9px;overflow:hidden">${res.items.map((p) => `
            <button class="row-item" data-pick="${p.id}" style="width:100%;border:0;background:none;text-align:left;cursor:pointer;font-family:inherit">
              <img src="/${esc(p.image)}" class="thumb" alt="">
              <div class="grow"><strong>${esc(p.name)}</strong><span>From ${money(p.min_price)} · ${esc(p.category_slug)}</span></div>
            </button>`).join('')}</div>`
        : '<div class="sub" style="font-size:.76rem;padding:6px">No matches.</div>';
      $$('[data-pick]').forEach((btn) => btn.addEventListener('click', async () => {
        const { product, variants } = await api.get(`/catalog/products/${res.items.find((x) => x.id === Number(btn.dataset.pick)).slug}`);
        const active = variants.filter((v) => v.is_active && v.stock > 0);
        if (!active.length) { toast('That product is out of stock', 'error'); return; }
        openVariantPicker(product, active, (v) => {
          const existing = lines.find((l) => l.variant_id === v.id);
          if (existing) existing.qty += 1;
          else lines.push({ variant_id: v.id, name: product.name, label: v.label, price: v.price, qty: 1 });
          renderLines();
        });
      }));
    }, 260);
  });

  $('#moSubmit', m.el).addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    if (!lines.length) return toast('Add at least one item', 'error');
    if (!$('#moName', wrap).value.trim() || !$('#moPhone', wrap).value.trim()) {
      return toast('Customer name and phone are required', 'error');
    }
    btn.disabled = true;
    try {
      const res = await api.post('/sales/orders', {
        items: lines.map((l) => ({ variant_id: l.variant_id, qty: l.qty })),
        customer: {
          name: $('#moName', wrap).value.trim(),
          phone: $('#moPhone', wrap).value.trim(),
          email: $('#moEmail', wrap).value.trim() || undefined,
          city: $('#moCity', wrap).value.trim() || undefined,
          address: $('#moAddr', wrap).value.trim() || undefined,
        },
        note: $('#moNote', wrap).value.trim() || undefined,
        channel: 'phone',
      });
      toast(`Order ${res.order.order_no} created`);
      m.close();
      onDone?.(res);
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
    }
  });
}

function openVariantPicker(product, variants, onPick) {
  const m = modal({
    title: `Choose a size — ${product.name}`,
    body: `<div class="row-list">${variants.map((v) => `
      <button class="row-item" data-v="${v.id}" style="width:100%;border:0;background:none;text-align:left;cursor:pointer;font-family:inherit">
        <div class="grow"><strong>${esc(v.label)}</strong><span>${esc(v.sku)} · ${v.stock} in stock</span></div>
        <div class="end strong">${money(v.price)}</div>
      </button>`).join('')}</div>`,
  });
  $$('[data-v]', m.el).forEach((b) => b.addEventListener('click', () => {
    onPick(variants.find((v) => v.id === Number(b.dataset.v)));
    m.close();
  }));
}

function openPayment(order, outstanding, onDone) {
  const body = h('div', {});
  body.innerHTML = `
    <div class="note" style="margin-bottom:14px">Balance due on <b>${esc(order.order_no)}</b>: <b>${money(outstanding)}</b></div>
    <div class="field-grid">
      <div class="field"><label>Amount (Rwf)</label><input id="payAmt" type="number" min="1" value="${outstanding}"></div>
      <div class="field"><label>Method</label><select id="payMethod">
        ${PAYMENT_METHODS.map((p) => `<option value="${p}">${labelize(p)}</option>`).join('')}</select></div>
      <div class="field full"><label>Reference (MoMo / Airtel txn id)</label><input id="payRef"></div>
    </div>`;
  const m = modal({
    title: 'Record a payment', body,
    footer: `<button class="dbtn ghost" data-cancel>Cancel</button><button class="dbtn green" id="paySave">Save payment</button>`,
  });
  m.el.querySelector('[data-cancel]').addEventListener('click', m.close);
  $('#paySave', m.el).addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await api.post(`/sales/orders/${order.id}/payments`, {
        amount: Number($('#payAmt', body).value),
        method: $('#payMethod', body).value,
        reference: $('#payRef', body).value.trim() || undefined,
      });
      toast('Payment recorded');
      m.close();
      onDone?.();
    } catch (err) { toast(err.message, 'error'); btn.disabled = false; }
  });
}

export { openPayment, openVariantPicker, nextTarget };
