// server/routes/shop.js — checkout, cart pricing, customer order history
import { Router } from 'express';
import { all, get } from '../db.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { requireRole } from '../lib/auth.js';
import {
  createOrder, getOrderById, validateCoupon, deliveryFeeFor,
} from '../lib/orders.js';
import { logActivity } from '../lib/log.js';
import { normalizePhone } from '../lib/util.js';

export const shopRouter = Router();

/** Live pricing for the cart drawer — the browser never computes the money. */
shopRouter.post('/cart/quote', asyncHandler(async (req, res) => {
  const { items = [], couponCode, city } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty' });
  }
  const lines = [];
  const ignored = [];
  let subtotal = 0;
  for (const it of items) {
    // Accept both snake_case (API/tests) and camelCase (cart store) shapes.
    const variantId = Number(it.variant_id ?? it.variantId ?? it.id);
    const v = await get(
      `SELECT v.id, v.label, v.price, v.stock, p.name AS product_name, p.image, p.slug
       FROM variants v JOIN products p ON p.id = v.product_id
       WHERE v.id = ? AND v.is_active = 1 AND p.is_active = 1`,
      [variantId]
    );
    if (!v) { ignored.push(variantId || null); continue; }
    const qty = Math.max(1, Math.min(20, Number(it.qty) || 1));
    const lineTotal = v.price * qty;
    subtotal += lineTotal;
    lines.push({ ...v, qty, lineTotal, inStock: v.stock >= qty, available: v.stock });
  }
  if (!lines.length) {
    return res.status(400).json({ error: 'None of these items are available any more', ignored });
  }
  let discount = 0;
  let couponError = null;
  if (couponCode) {
    const check = await validateCoupon(couponCode, subtotal);
    if (check.ok) discount = check.discount;
    else couponError = check.error;
  }
  const deliveryFee = await deliveryFeeFor(city, subtotal);
  res.json({
    lines,
    ignored,
    subtotal,
    discount,
    couponError,
    deliveryFee,
    delivery_fee: deliveryFee,
    total: Math.max(0, subtotal - discount + deliveryFee),
  });
}));

shopRouter.post('/checkout', asyncHandler(async (req, res) => {
  const { items, customer, couponCode, note, paymentMethod, channel } = req.body || {};
  const order = await createOrder(
    {
      items,
      customer: customer || {},
      couponCode,
      note,
      paymentMethod,
      channel: channel || 'web',
      deposit: true, // storefront always takes the 5,000 RWF reservation deposit
    },
    { userId: req.user?.id ?? null, strictCoupon: true }
  );
  await logActivity(req, 'order.create', 'order', order.order.id, { total: order.order.total, channel });
  res.status(201).json({ order: order.order, items: order.items, payments: order.payments });
}));

/** Track an order from the storefront with order number + phone. */
shopRouter.get('/orders/track', asyncHandler(async (req, res) => {
  const { orderNo, phone } = req.query;
  const order = await get('SELECT * FROM orders WHERE order_no = ?', [String(orderNo || '').trim()]);
  const givenPhone = normalizePhone(phone);
  if (!order || !givenPhone || normalizePhone(order.customer_phone) !== givenPhone) {
    return res.status(404).json({ error: 'No order found with that number and phone' });
  }
  const items = await all('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
  const payments = await all('SELECT amount, method, created_at FROM payments WHERE order_id = ?', [order.id]);
  res.json({
    order: {
      order_no: order.order_no,
      status: order.status,
      payment_status: order.payment_status,
      total: order.total,
      amount_paid: order.amount_paid,
      created_at: order.created_at,
      delivery_date: order.delivery_date,
      city: order.city,
    },
    items,
    payments,
  });
}));

/** Signed-in customer's own history. */
shopRouter.get('/my/orders', requireRole('client', 'sales', 'admin'), asyncHandler(async (req, res) => {
  const orders = await all(
    `SELECT o.*, (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS item_count
     FROM orders o
     WHERE o.customer_email = ? OR o.customer_phone = ?
     ORDER BY o.created_at DESC`,
    [req.user.email, req.user.phone || '']
  );
  res.json({ orders });
}));

shopRouter.get('/my/orders/:orderNo', requireRole('client', 'sales', 'admin'), asyncHandler(async (req, res) => {
  const order = await get('SELECT * FROM orders WHERE order_no = ?', [req.params.orderNo]);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (order.customer_email !== req.user.email && order.customer_phone !== req.user.phone && req.user.role === 'client') {
    return res.status(403).json({ error: 'This order belongs to a different account' });
  }
  res.json(await getOrderById(order.id));
}));
