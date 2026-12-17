import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { io } = require('../../frontend/node_modules/socket.io-client');

const API = 'http://127.0.0.1:5000/api';
const SOCKET_URL = 'http://127.0.0.1:5000';

async function api(method, endpoint, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, data };
}

async function run() {
  console.log('--- Running Startup Security & 17-Step Acceptance Workflow Verification ---');
  const password = process.env.DEMO_PASSWORD || 'Demo@1234';

  // 1. Security Headers & Stack-Trace Omission & NoSQL Operator Sanitization
  const errRes = await api('GET', '/nonexistent-endpoint-security-check');
  assert.equal(errRes.status, 404);
  assert.equal(errRes.data.stack, undefined, 'API error responses must never expose stack traces');
  assert.equal(errRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(errRes.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.equal(errRes.headers.get('x-powered-by'), null);

  // Attempt NoSQL operator injection payload on login
  const nosqlRes = await api('POST', '/auth/login', {
    email: { $ne: '' },
    password: { $ne: '' },
  });
  assert.ok(nosqlRes.status === 400 || nosqlRes.status === 401, 'NoSQL operator injection must be rejected');
  console.log('[PASS] S1. Security headers, hidden X-Powered-By, no stack traces, NoSQL operator injection blocked');

  // 2. Role Logins
  const [adminAuth, waiterAuth, kitchenAuth, customerAuth] = await Promise.all([
    api('POST', '/auth/login', { email: 'admin@dineflow.com', password }),
    api('POST', '/auth/login', { email: 'waiter@dineflow.com', password }),
    api('POST', '/auth/login', { email: 'kitchen@dineflow.com', password }),
    api('POST', '/auth/login', { email: 'customer@dineflow.com', password }),
  ]);
  const adminToken = adminAuth.data.token;
  const waiterToken = waiterAuth.data.token;
  const kitchenToken = kitchenAuth.data.token;
  const customerToken = customerAuth.data.token;
  assert.ok(adminToken && waiterToken && kitchenToken && customerToken);

  // Kitchen must NOT access admin endpoints
  const kitchenAdminCheck = await api('GET', '/admin/analytics', null, kitchenToken);
  assert.equal(kitchenAdminCheck.status, 403);
  console.log('[PASS] S2. Role isolation verified (Kitchen denied /admin/analytics -> 403)');

  // 3. Acceptance Steps 1-4: Customer Menu -> Book Table -> Booking QR + Privacy Masking
  const menuRes = await api('GET', '/menu/items');
  assert.ok(menuRes.data.items.length >= 120);
  const dish = menuRes.data.items.find((i) => i.isAvailable && i.price >= 50);

  const tablesRes = await api('GET', '/tables');
  const tables = tablesRes.data.tables || [];
  assert.equal(tables.length, 8);
  const targetTable = tables.find((t) => t.tableNumber === 'T-04') || tables[0];

  const futureDate = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const bookingRes = await api(
    'POST',
    '/reservations',
    {
      tableId: targetTable._id,
      customerName: 'Startup QA Customer',
      customerPhone: '9876501234',
      customerEmail: 'qa.private@example.com',
      partySize: Math.min(2, targetTable.capacity),
      reservationDate: futureDate,
      timeSlot: '18:30',
      durationMinutes: 90,
    },
    customerToken
  );
  assert.equal(bookingRes.status, 201, `Booking failed: ${JSON.stringify(bookingRes.data)}`);
  const booking = bookingRes.data.reservation;
  assert.ok(booking.bookingQrDataUrl?.startsWith('data:image/png;base64,'), 'Booking confirmation must include unique booking QR');

  // Unauthenticated lookup masks customer PII (phone/email) while keeping booking QR
  const anonLookup = await api('GET', `/reservations/lookup/${booking.reservationCode}`);
  assert.equal(anonLookup.status, 200);
  assert.ok(anonLookup.data.reservation.customerPhone.startsWith('****'), 'Unauthenticated lookup must mask phone');
  assert.equal(anonLookup.data.reservation.customerEmail, '', 'Unauthenticated lookup must omit email');
  assert.ok(anonLookup.data.reservation.bookingQrDataUrl, 'Booking QR present on lookup');

  // Past-date booking must fail cleanly
  const pastRes = await api('POST', '/reservations', {
    tableId: targetTable._id,
    customerName: 'Past Date Guest',
    customerPhone: '9876501234',
    partySize: 2,
    reservationDate: '2020-01-01',
    timeSlot: '18:30',
  });
  assert.equal(pastRes.status, 400);
  console.log('[PASS] A1-4. Booking QR generated, past-date rejected, and unauthenticated lookup masks PII');

  // Cancel test booking cleanly afterward via owner JWT
  const cancelBooking = await api('PATCH', `/reservations/${booking._id}/cancel`, {}, customerToken);
  assert.equal(cancelBooking.status, 200);

  // 4. Acceptance Steps 5-16: Table QR Scan -> Order -> Kitchen -> Waiter -> Bill Request -> Split Bill -> Payment -> Admin Analytics
  const waiterSocket = io(SOCKET_URL, { auth: { token: waiterToken }, transports: ['websocket'] });
  const kitchenSocket = io(SOCKET_URL, { auth: { token: kitchenToken }, transports: ['websocket'] });
  await Promise.all([
    new Promise((res) => waiterSocket.on('connect', res)),
    new Promise((res) => kitchenSocket.on('connect', res)),
  ]);

  const qrLookup = await api('GET', `/tables/qr/${targetTable.qrIdentifier}`);
  assert.equal(qrLookup.status, 200);
  assert.equal(qrLookup.data.table.tableNumber, targetTable.tableNumber);

  const kitchenOrderEvt = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Kitchen order:new timeout')), 5000);
    kitchenSocket.once('order:new', (p) => {
      clearTimeout(t);
      resolve(p);
    });
  });

  const orderRes = await api(
    'POST',
    '/orders',
    {
      qrIdentifier: targetTable.qrIdentifier,
      orderType: 'dine-in',
      guestName: 'Acceptance Diner',
      guestPhone: '9988776655',
      items: [{ menuItemId: dish._id, quantity: 2, specialInstructions: 'No garlic' }],
      idempotencyKey: `acc-${Date.now()}`,
    },
    customerToken
  );
  assert.equal(orderRes.status, 201);
  const { order, kot } = orderRes.data;
  await kitchenOrderEvt;

  // Anonymous order tracking masks phone
  const anonTrack = await api('GET', `/orders/track/${order.orderNumber}`);
  assert.equal(anonTrack.status, 200);
  assert.ok(anonTrack.data.order.guestPhone.startsWith('****'), 'Public order tracking must mask guest phone');

  // Kitchen cannot cancel orders
  const kitchenCancel = await api('PATCH', `/orders/${order._id}/status`, { status: 'cancelled' }, kitchenToken);
  assert.equal(kitchenCancel.status, 403, 'Kitchen staff must not cancel orders');

  // Kitchen updates: preparing -> ready (Waiter receives order:ready)
  const waiterReadyEvt = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Waiter order:ready timeout')), 5000);
    waiterSocket.once('order:ready', (p) => {
      clearTimeout(t);
      resolve(p);
    });
  });
  assert.equal((await api('PATCH', `/orders/kots/${kot._id}/status`, { status: 'preparing' }, kitchenToken)).status, 200);
  assert.equal((await api('PATCH', `/orders/kots/${kot._id}/status`, { status: 'ready' }, kitchenToken)).status, 200);
  await waiterReadyEvt;

  // Waiter serves
  assert.equal((await api('PATCH', `/orders/kots/${kot._id}/status`, { status: 'served' }, waiterToken)).status, 200);

  // Customer requests bill -> Waiter receives Socket.IO bill:requested
  const waiterBillReqEvt = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Waiter bill:requested timeout')), 5000);
    waiterSocket.once('bill:requested', (p) => {
      clearTimeout(t);
      resolve(p);
    });
  });
  const reqBillRes = await api('POST', `/orders/${order._id}/request-bill`, null, customerToken);
  assert.equal(reqBillRes.status, 200);
  assert.equal(reqBillRes.data.order.billRequested, true);
  await waiterBillReqEvt;

  // Waiter calculates 2-way split bill + collects simulated Cash payment + blocks duplicate payment
  const splitBillRes = await api(
    'POST',
    '/bills/generate',
    { orderId: order._id, taxRate: 5, serviceChargeRate: 5, splitCount: 2 },
    waiterToken
  );
  assert.equal(splitBillRes.status, 201);
  const splitBill = splitBillRes.data.bill;
  assert.equal(splitBill.splitCount, 2);
  assert.equal(splitBill.perPersonAmount, Math.round((splitBill.finalAmount / 2 + Number.EPSILON) * 100) / 100);

  const payRes = await api(
    'POST',
    '/bills/payments',
    { billId: splitBill._id, method: 'cash', closeTable: true },
    waiterToken
  );
  assert.equal(payRes.status, 201);

  const dupPayRes = await api(
    'POST',
    '/bills/payments',
    { billId: splitBill._id, method: 'upi' },
    waiterToken
  );
  assert.equal(dupPayRes.status, 400, 'Duplicate payment must be rejected');

  // Cannot cancel paid order
  const cancelPaid = await api('PATCH', `/orders/${order._id}/status`, { status: 'cancelled' }, adminToken);
  assert.equal(cancelPaid.status, 400, 'Paid order cannot be cancelled');

  // Verify table returned to available and Admin analytics reflects live MongoDB data
  const tableAfter = await api('GET', `/tables/qr/${targetTable.qrIdentifier}`);
  assert.equal(tableAfter.data.table.status, 'available');
  const analyticsRes = await api('GET', '/admin/analytics', null, adminToken);
  assert.equal(analyticsRes.status, 200);
  assert.ok(analyticsRes.data.analytics.summary.totalRevenue > 0);
  assert.ok(analyticsRes.data.analytics.summary.totalOrders > 0);

  waiterSocket.disconnect();
  kitchenSocket.disconnect();
  console.log('[PASS] A5-16. Full QR -> Order -> KOT -> Waiter -> Customer Bill Request -> 2-Way Split Bill -> Payment -> Duplicate Block -> Admin Analytics verified!');
}

run().catch((err) => {
  console.error('SECURITY_WORKFLOW_TEST_FAILED:', err);
  process.exit(1);
});
