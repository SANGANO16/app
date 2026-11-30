// server/lib/orders.js — shared order logic (pricing, stock, status machine)
import { all, get, run, tx, getSetting } from '../db.js';
import { makeOrderNo, nowIso } from './util.js';

export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'out_for_delivery', 'delivered', 'cancelled', 'returned'];
export const PAYMENT_STATUSES = ['unpaid', 'deposit', 'partial', 'paid', 'refunded'];

/** Allowed transitions — prevents "delivered → pending" style mistakes in the dashboard. */
export const TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled', 'returned'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

export function couponDiscount(subtotal, coupon) {
  if (!coupon) return 0;
  if (coupon.type === 'percent') return Math.floor((subtotal * coupon.value) / 100);
  return Math.min(subtotal, coupon.value);
}

export async function validateCoupon(code, subtotal) {
  const coupon = await get('SELECT * FROM coupons WHERE code = ? COLLATE NOCASE AND is_active = 1', [String(code || '').trim()]);
  if (!coupon) return { ok: false, error: 'Coupon not found' };
  const now = nowIso();
  if (coupon.starts_at && now < coupon.starts_at) return { ok: false, error: 'Coupon is not active yet' };
  if (coupon.expires_at && now > coupon.expires_at) return { ok: false, error: 'Coupon has expired' };
  if (coupon.max_uses != null && coupon.used_count >= coupon.max_uses) return { ok: false, error: 'Coupon has been fully used' };
  if (subtotal < coupon.min_subtotal) {
    return { ok: false, error: `Minimum order of ${coupon.min_subtotal.toLocaleString()} Rwf required` };
  }
  return { ok: true, coupon, discount: couponDiscount(subtotal, coupon) };
}

export async function deliveryFeeFor(city, subtotal) {
  const c = await getSetting('commerce', {});
  if (subtotal >= (c.freeDeliveryOver ?? 100000)) return 0;
  const isKigali = !city || /kigali/i.test(city);
  return isKigali ? (c.deliveryFeeKigali ?? 10000) : (c.deliveryFeeUpcountry ?? 25000);
}

export async function findOrCreateCustomer({ name, email, phone, city, address }) {
  const now = nowIso();
  let cust = phone ? await get('SELECT * FROM customers WHERE phone = ?', [phone]) : null;
  if (!cust && email) cust = await get('SELECT * FROM customers WHERE email = ?', [email]);
  if (cust) {
    await run(
      `UPDATE customers SET name = COALESCE(NULLIF(?,''), name), email = COALESCE(NULLIF(?,''), email),
       city = COALESCE(NULLIF(?,''), city), address = COALESCE(NULLIF(?,''), address), updated_at = ? WHERE id = ?`,
      [name || '', email || '', city || '', address || '', now, cust.id]
    );
    return await get('SELECT * FROM customers WHERE id = ?', [cust.id]);
  }
  const info = await run(
    `INSERT INTO customers (name,email,phone,city,address,created_at,updated_at) VALUES (?,?,?,?,?,?,?)`,
    [name, email || null, phone, city || null, address || null, now, now]
  );
  return await get('SELECT * FROM customers WHERE id = ?', [Number(info.lastInsertRowid)]);
}

/**
 * Creates an order. Lines: [{ variantId, qty }]
 * Prices always come from the database — never from the client.
 */
export async function createOrder(payload, opts = {}) {
  const { items = [], customer = {}, couponCode, channel = 'web', note, paymentMethod, deposit = false } = payload;
  if (!items.length) throw Object.assign(new Error('Your cart is empty'), { status: 400 });
  if (!customer.name || !customer.phone) {
    throw Object.assign(new Error('Name and phone number are required'), { status: 400 });
  }
  if (!/^[0-9+\s-]{9,15}$/.test(String(customer.phone))) {
    throw Object.assign(new Error('Enter a valid phone number, e.g. 0788123456'), { status: 400 });
  }

  return await tx(async () => {
    const lines = [];
    let subtotal = 0;
    let cost = 0;

    for (const item of items) {
      // Accept both snake_case (API/tests) and camelCase (cart store) shapes.
      const v = await get(
        `SELECT v.*, p.name AS product_name, p.image, p.is_active AS pactive
         FROM variants v JOIN products p ON p.id = v.product_id
         WHERE v.id = ?`,
        [Number(item.variant_id ?? item.variantId ?? item.id)]
      );
      if (!v || !v.is_active || !v.pactive) {
        throw Object.assign(new Error('One of the products is no longer available'), { status: 400 });
      }
      const qty = Math.max(1, Math.min(20, Number(item.qty) || 1));
      if (opts.enforceStock !== false && v.stock < qty) {
        throw Object.assign(
          new Error(`Only ${v.stock} left for ${v.product_name} — ${v.label}`),
          { status: 409, code: 'OUT_OF_STOCK', variantId: v.id }
        );
      }
      const lineTotal = v.price * qty;
      subtotal += lineTotal;
      cost += (v.cost || 0) * qty;
      lines.push({ v, qty, lineTotal });
    }

    let discount = 0;
    let coupon = null;
    if (couponCode) {
      const check = await validateCoupon(couponCode, subtotal);
      if (check.ok) { discount = check.discount; coupon = check.coupon; }
      else if (opts.strictCoupon) throw Object.assign(new Error(check.error), { status: 400 });
    }

    const deliveryFee = opts.overrideDeliveryFee ?? await deliveryFeeFor(customer.city, subtotal);
    const total = Math.max(0, subtotal - discount + deliveryFee);
    const commerce = await getSetting('commerce', {});
    const depositPaid = deposit ? Math.min(commerce.depositAmount ?? 5000, total) : 0;

    const cust = await findOrCreateCustomer(customer);
    const now = nowIso();
    const status = opts.status || 'pending';
    const paymentStatus = depositPaid >= total && total > 0 ? 'paid' : depositPaid > 0 ? 'deposit' : 'unpaid';

    const info = await run(
      `INSERT INTO orders (order_no, customer_id, customer_name, customer_email, customer_phone, city, address, note,
        channel, status, payment_status, payment_method, subtotal, discount, coupon_code, delivery_fee, deposit_paid,
        total, amount_paid, assigned_to, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        makeOrderNo(), cust.id, customer.name, customer.email || null, customer.phone,
        customer.city || null, customer.address || null, note || null,
        channel, status, paymentStatus, paymentMethod || null,
        subtotal, discount, coupon?.code || null, deliveryFee, depositPaid,
        total, depositPaid, opts.assignedTo ?? null, now, now,
      ]
    );
    const orderId = Number(info.lastInsertRowid);

    for (const l of lines) {
      await run(
        `INSERT INTO order_items (order_id, variant_id, product_id, name, sku, image, unit_price, qty, line_total, cost)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [orderId, l.v.id, l.v.product_id, `${l.v.product_name} — ${l.v.label}`, l.v.sku, l.v.image, l.v.price, l.qty, l.lineTotal, l.v.cost]
      );
      // reserve stock when the order is confirmed, not while it waits for a callback
      if (status !== 'pending' && opts.enforceStock !== false) {
        await run('UPDATE variants SET stock = stock - ? WHERE id = ?', [l.qty, l.v.id]);
        await run(
          `INSERT INTO stock_movements (variant_id, delta, reason, note, user_id, created_at) VALUES (?,?,?,?,?,?)`,
          [l.v.id, -l.qty, 'sale', `Order ${await makeOrderNoReadable(orderId)}`, opts.userId ?? null, now]
        );
      }
    }

    if (coupon) await run('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?', [coupon.id]);

    if (depositPaid > 0) {
      await run(
        `INSERT INTO payments (order_id, amount, method, reference, received_by, note, created_at) VALUES (?,?,?,?,?,?,?)`,
        [orderId, depositPaid, paymentMethod || 'momo', `DEPOSIT-${orderId}`, null, 'Reservation deposit', now]
      );
    }

    return await getOrderById(orderId);
  });
}

async function makeOrderNoReadable(id) {
  const o = await get('SELECT order_no FROM orders WHERE id = ?', [id]);
  return o?.order_no || `#${id}`;
}

export async function getOrderById(id) {
  const order = await get('SELECT * FROM orders WHERE id = ?', [id]);
  if (!order) return null;
  const items = await all('SELECT * FROM order_items WHERE order_id = ? ORDER BY id', [id]);
  const payments = await all(
    `SELECT p.*, u.name AS received_by_name FROM payments p
     LEFT JOIN users u ON u.id = p.received_by WHERE p.order_id = ? ORDER BY p.created_at`,
    [id]
  );
  const customer = order.customer_id ? await get('SELECT * FROM customers WHERE id = ?', [order.customer_id]) : null;
  const agent = order.assigned_to ? await get('SELECT id, name, email FROM users WHERE id = ?', [order.assigned_to]) : null;
  return { order, items, payments, customer, agent };
}

/** Applies a status change plus its side effects (stock return, timestamps). */
export async function changeOrderStatus(orderId, nextStatus, actor, extra = {}) {
  const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order) throw Object.assign(new Error('Order not found'), { status: 404 });
  if (!ORDER_STATUSES.includes(nextStatus)) throw Object.assign(new Error('Unknown status'), { status: 400 });

  const allowed = TRANSITIONS[order.status] || [];
  if (nextStatus !== order.status && !allowed.includes(nextStatus)) {
    throw Object.assign(
      new Error(`Cannot move an order from “${order.status}” to “${nextStatus}”`),
      { status: 409 }
    );
  }

  return await tx(async () => {
    const now = nowIso();
    const patch = { status: nextStatus, updated_at: now };

    // Stock effects
    const items = await all('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
    const releasesStock = ['cancelled', 'returned'].includes(nextStatus);
    const reservesStock = ['confirmed', 'processing', 'out_for_delivery', 'delivered'].includes(nextStatus);

    if (reservesStock && order.status === 'pending') {
      for (const it of items) {
        if (!it.variant_id) continue;
        await run('UPDATE variants SET stock = stock - ? WHERE id = ?', [it.qty, it.variant_id]);
        await run(
          `INSERT INTO stock_movements (variant_id, delta, reason, note, user_id, created_at) VALUES (?,?,?,?,?,?)`,
          [it.variant_id, -it.qty, 'sale', `Order ${order.order_no}`, actor?.id ?? null, now]
        );
      }
    }
    if (releasesStock && !['cancelled', 'returned'].includes(order.status)) {
      for (const it of items) {
        if (!it.variant_id) continue;
        await run('UPDATE variants SET stock = stock + ? WHERE id = ?', [it.qty, it.variant_id]);
        await run(
          `INSERT INTO stock_movements (variant_id, delta, reason, note, user_id, created_at) VALUES (?,?,?,?,?,?)`,
          [it.variant_id, it.qty, 'return', `Order ${order.order_no} ${nextStatus}`, actor?.id ?? null, now]
        );
      }
    }

    if (nextStatus === 'delivered') patch.delivered_at = now;
    if (nextStatus === 'cancelled') patch.cancelled_reason = extra.reason || null;
    if (extra.delivery_date) patch.delivery_date = extra.delivery_date;
    if (extra.assigned_to !== undefined) patch.assigned_to = extra.assigned_to;

    const cols = Object.keys(patch);
    await run(`UPDATE orders SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [...cols.map((c) => patch[c]), orderId]);
    return await getOrderById(orderId);
  });
}

export async function recordPayment(orderId, { amount, method, reference, note }, actor) {
  const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order) throw Object.assign(new Error('Order not found'), { status: 404 });
  const amt = Math.round(Number(amount));
  if (!Number.isFinite(amt) || amt <= 0) throw Object.assign(new Error('Enter a valid amount'), { status: 400 });
  if (amt + order.amount_paid > order.total) {
    throw Object.assign(new Error('Payment exceeds the order total'), { status: 400 });
  }

  return await tx(async () => {
    const now = nowIso();
    await run(
      `INSERT INTO payments (order_id, amount, method, reference, received_by, note, created_at) VALUES (?,?,?,?,?,?,?)`,
      [orderId, amt, method || 'cash', reference || null, actor?.id ?? null, note || null, now]
    );
    const paid = order.amount_paid + amt;
    const paymentStatus = paid >= order.total ? 'paid' : (order.deposit_paid > 0 || paid > 0) ? 'partial' : 'unpaid';
    await run('UPDATE orders SET amount_paid = ?, payment_status = ?, updated_at = ? WHERE id = ?', [paid, paymentStatus, now, orderId]);
    return await getOrderById(orderId);
  });
}
