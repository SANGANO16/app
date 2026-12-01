// server/routes/sales.js — sales-manager workspace: pipeline, customers, KPIs
import { Router } from 'express';
import { all, get, run } from '../db.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { requirePermission } from '../lib/auth.js';
import {
  changeOrderStatus, recordPayment, getOrderById, createOrder, ORDER_STATUSES, TRANSITIONS,
} from '../lib/orders.js';
import { logActivity } from '../lib/log.js';
import { dayBounds, addDaysIso, nowIso, monthStartIso } from '../lib/util.js';

export const salesRouter = Router();

const staff = requirePermission('order:read');

function scopedFilter(req) {
  // Sales agents see their own pipeline by default; admin sees everything.
  if (req.user.role === 'sales') return { sql: 'o.assigned_to = ?', params: [req.user.id] };
  return { sql: '1=1', params: [] };
}

// ------------------------------------------------------------ dashboard
salesRouter.get('/dashboard', staff, asyncHandler(async (req, res) => {
  const scope = scopedFilter(req);
  const todayLite = dayBounds(new Date(), 2);
  const week = { start: addDaysIso(todayLite.start, -6), end: todayLite.end };
  // Kigali is UTC+2, so the first instant of the month in local time = (1st) 00:00 local
  const month = { start: monthStartIso(), end: todayLite.end };

  const sum = async (from, to) => await get(
    `SELECT COALESCE(SUM(total),0) AS revenue, COUNT(*) AS orders, COALESCE(SUM(amount_paid),0) AS collected
     FROM orders o WHERE ${scope.sql} AND o.status NOT IN ('cancelled','returned')
       AND o.created_at >= ? AND o.created_at < ?`,
    [...scope.params, from, to]
  );

  const kpis = {
    today: await sum(todayLite.start, todayLite.end),
    week: await sum(week.start, week.end),
    month: await sum(month.start, month.end),
    pipeline: await get(
      `SELECT COUNT(*) AS orders, COALESCE(SUM(total - amount_paid),0) AS outstanding
       FROM orders o WHERE ${scope.sql} AND o.status IN ('pending','confirmed','processing','out_for_delivery')`,
      scope.params
    ),
    deliveredThisMonth: (await get(
      `SELECT COUNT(*) c FROM orders o WHERE ${scope.sql} AND o.status='delivered' AND o.delivered_at >= ?`,
      [...scope.params, month.start]
    )).c,
    avgOrderValue: (await get(
      `SELECT COALESCE(ROUND(AVG(total)),0) v FROM orders o WHERE ${scope.sql} AND o.status NOT IN ('cancelled','returned')`,
      scope.params
    )).v,
    conversion: (async () => {
      const total = (await get(`SELECT COUNT(*) c FROM orders o WHERE ${scope.sql} AND o.created_at >= ?`, [...scope.params, month.start])).c;
      const won = (await get(
        `SELECT COUNT(*) c FROM orders o WHERE ${scope.sql} AND o.created_at >= ? AND o.status NOT IN ('cancelled','returned','pending','confirmed')`,
        [...scope.params, month.start]
      )).c;
      return total ? Math.round((won / total) * 100) : 0;
    })(),
  };

  const pipelineByStatus = await all(
    `SELECT o.status, COUNT(*) AS count, COALESCE(SUM(o.total),0) AS value
     FROM orders o WHERE ${scope.sql} GROUP BY o.status`,
    scope.params
  );

  // 14 day trend
  const trend = [];
  for (let i = 13; i >= 0; i -= 1) {
    const b = dayBounds(new Date(Date.now() - i * 86400000), 2);
    const row = await get(
      `SELECT COALESCE(SUM(total),0) revenue, COUNT(*) orders FROM orders o
       WHERE ${scope.sql} AND o.status NOT IN ('cancelled','returned') AND o.created_at >= ? AND o.created_at < ?`,
      [...scope.params, b.start, b.end]
    );
    trend.push({ date: b.start.slice(0, 10), revenue: row.revenue, orders: row.orders });
  }

  const needsAction = await all(
    `SELECT o.id, o.order_no, o.customer_name, o.customer_phone, o.status, o.payment_status, o.total, o.created_at
     FROM orders o
     WHERE ${scope.sql} AND (o.status = 'pending' OR o.status = 'out_for_delivery' OR
       (o.status = 'delivered' AND o.payment_status != 'paid'))
     ORDER BY o.created_at ASC LIMIT 10`,
    scope.params
  );

  const topProducts = await all(
    `SELECT i.name, i.sku, SUM(i.qty) AS qty, SUM(i.line_total) AS revenue, SUM(i.qty * i.cost) AS cost
     FROM order_items i JOIN orders o ON o.id = i.order_id
     WHERE ${scope.sql} AND o.status NOT IN ('cancelled','returned')
       AND o.created_at >= ?
     GROUP BY i.name ORDER BY revenue DESC LIMIT 8`,
    [...scope.params, month.start]
  );

  const leaderboard = await all(
    `SELECT u.id, u.name, COUNT(o.id) AS orders, COALESCE(SUM(o.total),0) AS revenue
     FROM users u LEFT JOIN orders o ON o.assigned_to = u.id AND o.status NOT IN ('cancelled','returned')
       AND o.created_at >= ?
     WHERE u.role IN ('sales','admin') AND u.is_active = 1
     GROUP BY u.id ORDER BY revenue DESC`,
    [month.start]
  );

  res.json({ kpis, pipelineByStatus, trend, needsAction, topProducts, leaderboard, today: todayLite.start.slice(0, 10) });
}));

// ------------------------------------------------------------ pipeline / orders
salesRouter.get('/orders', staff, asyncHandler(async (req, res) => {
  const { status, q, payment, assigned, from, to, page = '1', limit = '25', channel } = req.query;
  const where = ['1=1'];
  const params = [];

  if (req.user.role === 'sales' && assigned !== 'all') {
    where.push('o.assigned_to = ?');
    params.push(req.user.id);
  } else if (assigned && assigned !== 'all') {
    where.push('o.assigned_to = ?');
    params.push(Number(assigned));
  }

  if (status && status !== 'all') {
    const list = String(status).split(',');
    where.push(`o.status IN (${list.map(() => '?').join(',')})`);
    params.push(...list);
  }
  if (payment && payment !== 'all') { where.push('o.payment_status = ?'); params.push(payment); }
  if (channel && channel !== 'all') { where.push('o.channel = ?'); params.push(channel); }
  if (q) {
    where.push('(o.order_no LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (from) { where.push('o.created_at >= ?'); params.push(`${from}T00:00:00.000Z`); }
  if (to) { where.push('o.created_at <= ?'); params.push(`${to}T23:59:59.999Z`); }

  const whereSql = where.join(' AND ');
  const totalRow = await get(`SELECT COUNT(*) c FROM orders o WHERE ${whereSql}`, params);
  const total = totalRow.c;
  const pageNum = Math.max(1, Number(page));
  const pageSize = Math.min(100, Math.max(5, Number(limit)));
  const items = await all(
    `SELECT o.*, u.name AS agent_name,
       (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS item_count
     FROM orders o LEFT JOIN users u ON u.id = o.assigned_to
     WHERE ${whereSql}
     ORDER BY CASE o.status WHEN 'pending' THEN 0 WHEN 'confirmed' THEN 1 WHEN 'out_for_delivery' THEN 2 ELSE 3 END,
              o.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, (pageNum - 1) * pageSize]
  );
  res.json({ items, total, page: pageNum, pages: Math.max(1, Math.ceil(total / pageSize)) });
}));

salesRouter.get('/orders/:id', staff, asyncHandler(async (req, res) => {
  const data = await getOrderById(Number(req.params.id));
  if (!data) return res.status(404).json({ error: 'Order not found' });
  res.json({ ...data, allowedTransitions: TRANSITIONS });
}));

salesRouter.post('/orders', requirePermission('order:write'), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const order = await createOrder(
    {
      items: b.items,
      customer: b.customer,
      couponCode: b.couponCode,
      channel: b.channel || 'phone', // staff-created orders default to phone/WhatsApp
      note: b.note,
      paymentMethod: b.paymentMethod,
      deposit: false,
    },
    { userId: req.user.id, assignedTo: b.assigned_to ?? req.user.id }
  );
  await logActivity(req, 'order.manual_create', 'order', order.order.id, { total: order.order.total });
  res.status(201).json(order);
}));

salesRouter.patch('/orders/:id/status', requirePermission('order:write'), asyncHandler(async (req, res) => {
  const { status, reason, delivery_date, assigned_to } = req.body || {};
  if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ error: 'Unknown status' });
  const data = await changeOrderStatus(
    Number(req.params.id),
    status,
    req.user,
    { reason, delivery_date, assigned_to }
  );
  await logActivity(req, 'order.status', 'order', req.params.id, { status });
  res.json(data);
}));

salesRouter.patch('/orders/:id/assign', requirePermission('order:assign'), asyncHandler(async (req, res) => {
  const { assigned_to } = req.body || {};
  const target = assigned_to ? await get("SELECT id FROM users WHERE id = ? AND role IN ('sales','admin')", [Number(assigned_to)]) : null;
  if (assigned_to && !target) return res.status(400).json({ error: 'Choose a valid sales agent' });
  await run('UPDATE orders SET assigned_to = ?, updated_at = ? WHERE id = ?', [
    target ? target.id : null, nowIso(), Number(req.params.id),
  ]);
  await logActivity(req, 'order.assign', 'order', req.params.id, { assigned_to });
  res.json({ ok: true });
}));

salesRouter.post('/orders/:id/payments', requirePermission('order:write'), asyncHandler(async (req, res) => {
  const data = await recordPayment(Number(req.params.id), req.body || {}, req.user);
  await logActivity(req, 'payment.record', 'order', req.params.id, { amount: req.body?.amount });
  res.json(data);
}));

salesRouter.get('/agents', staff, asyncHandler(async (_req, res) => {
  res.json({ items: await all("SELECT id, name, email FROM users WHERE role IN ('sales','admin') AND is_active = 1") });
}));

// ------------------------------------------------------------ customers
salesRouter.get('/customers', requirePermission('customer:read'), asyncHandler(async (req, res) => {
  const { q } = req.query;
  const params = [];
  let where = '1=1';
  if (q) {
    where = '(c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const items = await all(
    `SELECT c.*,
       (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id) AS order_count,
       (SELECT COALESCE(SUM(o.total),0) FROM orders o WHERE o.customer_id = c.id AND o.status NOT IN ('cancelled','returned')) AS lifetime_value,
       (SELECT MAX(o.created_at) FROM orders o WHERE o.customer_id = c.id) AS last_order_at
     FROM customers c WHERE ${where} ORDER BY lifetime_value DESC LIMIT 200`,
    params
  );
  res.json({ items });
}));

salesRouter.get('/customers/:id', requirePermission('customer:read'), asyncHandler(async (req, res) => {
  const c = await get('SELECT * FROM customers WHERE id = ?', [Number(req.params.id)]);
  if (!c) return res.status(404).json({ error: 'Customer not found' });
  const orders = await all('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC', [c.id]);
  res.json({ customer: c, orders });
}));

salesRouter.patch('/customers/:id', requirePermission('customer:write'), asyncHandler(async (req, res) => {
  const c = await get('SELECT * FROM customers WHERE id = ?', [Number(req.params.id)]);
  if (!c) return res.status(404).json({ error: 'Customer not found' });
  const b = req.body || {};
  await run(
    'UPDATE customers SET name=?, email=?, phone=?, city=?, address=?, notes=?, updated_at=? WHERE id=?',
    [b.name ?? c.name, b.email ?? c.email, b.phone ?? c.phone, b.city ?? c.city, b.address ?? c.address,
      b.notes ?? c.notes, nowIso(), c.id]
  );
  res.json({ ok: true });
}));

// ------------------------------------------------------------ reports
salesRouter.get('/reports', requirePermission('report:sales'), asyncHandler(async (req, res) => {
  const days = Math.min(365, Math.max(7, Number(req.query.days) || 30));
  const start = addDaysIso(dayBounds().start, -(days - 1));

  const daily = await all(
    `SELECT substr(created_at,1,10) AS day, COUNT(*) AS orders,
       COALESCE(SUM(total),0) AS revenue, COALESCE(SUM(amount_paid),0) AS collected
     FROM orders WHERE status NOT IN ('cancelled','returned') AND created_at >= ?
     GROUP BY day ORDER BY day`,
    [start]
  );
  const byStatus = await all('SELECT status, COUNT(*) count, COALESCE(SUM(total),0) value FROM orders GROUP BY status');
  const byChannel = await all(
    `SELECT channel, COUNT(*) count, COALESCE(SUM(total),0) revenue FROM orders
     WHERE status NOT IN ('cancelled','returned') GROUP BY channel`
  );
  const byCategory = await all(
    `SELECT p.category_slug AS category, SUM(i.qty) qty, SUM(i.line_total) revenue,
            SUM(i.qty * i.cost) cost
     FROM order_items i
     JOIN orders o ON o.id = i.order_id
     LEFT JOIN products p ON p.id = i.product_id
     WHERE o.status NOT IN ('cancelled','returned') AND o.created_at >= ?
     GROUP BY p.category_slug ORDER BY revenue DESC`,
    [start]
  );
  const byCity = await all(
    `SELECT COALESCE(city,'Unknown') city, COUNT(*) orders, COALESCE(SUM(total),0) revenue
     FROM orders WHERE status NOT IN ('cancelled','returned') GROUP BY city ORDER BY revenue DESC`
  );
  const topProducts = await all(
    `SELECT i.name, i.sku, SUM(i.qty) qty, SUM(i.line_total) revenue, SUM(i.qty*i.cost) cost
     FROM order_items i JOIN orders o ON o.id = i.order_id
     WHERE o.status NOT IN ('cancelled','returned') AND o.created_at >= ?
     GROUP BY i.name ORDER BY revenue DESC LIMIT 15`,
    [start]
  );
  const totals = await get(
    `SELECT COUNT(*) AS orders, COALESCE(SUM(o.total),0) AS revenue,
            COALESCE((SELECT SUM(i.qty * i.cost) FROM order_items i WHERE i.order_id IN
                      (SELECT oo.id FROM orders oo WHERE oo.status NOT IN ('cancelled','returned')
                       AND oo.created_at >= ?)),0) AS cost,
            COALESCE(SUM(o.discount),0) AS discounts, COALESCE(SUM(o.amount_paid),0) AS collected
     FROM orders o WHERE o.status NOT IN ('cancelled','returned') AND o.created_at >= ?`,
    [start, start]
  );
  const customers = await get('SELECT COUNT(*) total, SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) newOnes FROM customers', [start]);

  res.json({
    range: { days, start },
    totals: { ...totals, grossProfit: totals.revenue - totals.cost, margin: totals.revenue ? Math.round(((totals.revenue - totals.cost) / totals.revenue) * 100) : 0 },
    daily, byStatus, byChannel, byCategory, byCity, topProducts, customers,
  });
}));
