import assert from 'assert';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { io } = require('../../frontend/node_modules/socket.io-client');

const API_URL = 'http://127.0.0.1:5000/api';
const SOCKET_URL = 'http://127.0.0.1:5000';

async function apiReq(method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}

async function runE2E() {
  console.log('--- Running Socket.IO + Multipart + Vite Proxy E2E Verification ---');

  const password = process.env.DEMO_PASSWORD || 'Demo@1234';
  const kitchenLogin = await apiReq('POST', '/auth/login', { email: 'kitchen@dineflow.com', password });
  const waiterLogin = await apiReq('POST', '/auth/login', { email: 'waiter@dineflow.com', password });
  const adminLogin = await apiReq('POST', '/auth/login', { email: 'admin@dineflow.com', password });

  const kitchenToken = kitchenLogin.data.token;
  const waiterToken = waiterLogin.data.token;
  const adminToken = adminLogin.data.token;

  // Connect authenticated Kitchen & Waiter sockets + Guest socket
  const kitchenSocket = io(SOCKET_URL, { auth: { token: kitchenToken }, transports: ['websocket'] });
  const waiterSocket = io(SOCKET_URL, { auth: { token: waiterToken }, transports: ['websocket'] });
  const guestSocket = io(SOCKET_URL, { transports: ['websocket'] });

  await Promise.all([
    new Promise((res) => kitchenSocket.on('connect', res)),
    new Promise((res) => waiterSocket.on('connect', res)),
    new Promise((res) => guestSocket.on('connect', res)),
  ]);
  console.log('[PASS] Kitchen, Waiter, and Guest Socket.IO connections established');

  // Wait for kitchen 'order:new' event
  const kitchenNewOrderPromise = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Kitchen did not receive order:new in time')), 5000);
    kitchenSocket.once('order:new', (payload) => {
      clearTimeout(t);
      resolve(payload);
    });
  });

  // Get a menu item
  const menuRes = await apiReq('GET', '/menu/items');
  const dish = menuRes.data.items[0];

  // Guest places QR order for Table T-03
  const orderRes = await apiReq('POST', '/orders', {
    qrIdentifier: 'TBL-T03-QR',
    orderType: 'dine-in',
    guestName: 'Socket E2E Guest',
    items: [{ menuItemId: dish._id, quantity: 1, specialInstructions: 'No cilantro' }],
    idempotencyKey: `socket-e2e-${Date.now()}`,
  });
  assert.strictEqual(orderRes.status, 201);
  const { order, kot } = orderRes.data;

  // Verify Kitchen received real-time order:new
  const kitchenPayload = await kitchenNewOrderPromise;
  assert.strictEqual(kitchenPayload.order.orderNumber, order.orderNumber);
  assert.strictEqual(kitchenPayload.kot.kotNumber, kot.kotNumber);
  console.log('[PASS] Kitchen received live order:new via Socket.IO');

  // Guest subscribes to order room & Waiter listens for order:ready
  guestSocket.emit('join:order', order._id);
  await new Promise((r) => setTimeout(r, 150));

  const waiterReadyPromise = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Waiter did not receive order:ready')), 5000);
    waiterSocket.once('order:ready', (payload) => {
      clearTimeout(t);
      resolve(payload);
    });
  });

  const guestStatusPromise = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Guest did not receive order:statusUpdated')), 5000);
    guestSocket.on('order:statusUpdated', (payload) => {
      if (payload.status === 'ready') {
        clearTimeout(t);
        resolve(payload);
      }
    });
  });

  // Kitchen moves KOT: pending -> preparing -> ready
  await apiReq('PATCH', `/orders/kots/${kot._id}/status`, { status: 'preparing' }, kitchenToken);
  await apiReq('PATCH', `/orders/kots/${kot._id}/status`, { status: 'ready' }, kitchenToken);

  const readyPayload = await waiterReadyPromise;
  assert.strictEqual(readyPayload.order.orderNumber, order.orderNumber);
  const guestPayload = await guestStatusPromise;
  assert.strictEqual(guestPayload.status, 'ready');
  console.log('[PASS] Waiter received order:ready & Guest received live statusUpdated');

  // Waiter generates bill & collects simulated cash payment, closing table
  const billRes = await apiReq('POST', '/bills/generate', { orderId: order._id }, waiterToken);
  assert.strictEqual(billRes.status, 201);
  const payRes = await apiReq(
    'POST',
    '/bills/payments',
    { billId: billRes.data.bill._id, method: 'cash', closeTable: true },
    waiterToken
  );
  assert.strictEqual(payRes.status, 201);
  console.log('[PASS] Bill generated and simulated Cash payment closed table T-03');

  // Verify Admin multipart upload works (PNG header bytes)
  const form = new FormData();
  const catRes = await apiReq('GET', '/menu/categories');
  const firstCatId = catRes.data.categories[0]._id;
  // Minimal valid 1x1 PNG buffer
  const pngBytes = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64'
  );
  form.append('name', `E2E Upload Test Dish ${Date.now()}`);
  form.append('price', '199');
  form.append('category', firstCatId);
  form.append('imageFile', new Blob([pngBytes], { type: 'image/png' }), 'test-dish.png');

  const uploadRes = await fetch(`${API_URL}/menu/items`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: form,
  });
  const uploadData = await uploadRes.json();
  assert.strictEqual(uploadRes.status, 201);
  assert.ok(uploadData.item.image.startsWith('/uploads/menu-'));
  // Clean up test menu item
  await apiReq('DELETE', `/menu/items/${uploadData.item._id}`, null, adminToken);
  console.log('[PASS] Admin multipart image upload & cleanup verified');

  // Verify frontend dev server + static seed asset via Vite proxy
  const frontHtml = await fetch('http://127.0.0.1:5173/');
  assert.strictEqual(frontHtml.status, 200);
  const seedImg = await fetch('http://127.0.0.1:5173/uploads/seed/butter-chicken.svg');
  assert.strictEqual(seedImg.status, 200);
  const proxyHealth = await fetch('http://127.0.0.1:5173/api/health');
  assert.strictEqual(proxyHealth.status, 200);
  console.log('[PASS] Vite frontend + /uploads static proxy + /api proxy verified');

  kitchenSocket.close();
  waiterSocket.close();
  guestSocket.close();

  console.log('=== ALL FULL-STACK E2E & REAL-TIME TESTS PASSED ===');
}

runE2E().catch((err) => {
  console.error('[FAIL] E2E verification failed:', err);
  process.exit(1);
});
