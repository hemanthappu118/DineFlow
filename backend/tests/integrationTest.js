const assert = require('assert');
const http = require('http');

const BASE_URL = 'http://127.0.0.1:5000/api';

async function request(method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();
  return { status: res.status, data };
}

async function runTests() {
  console.log('--- Starting DineFlow Backend Integration Tests ---');

  // 1. Health Check
  const health = await request('GET', '/health');
  assert.strictEqual(health.status, 200);
  assert.strictEqual(health.data.database.status, 'connected');
  console.log('[PASS] 1. Health & MongoDB check');

  // 2. Login all 4 seeded roles
  const loginDemo = async (email) => {
    const res = await request('POST', '/auth/login', {
      email,
      password: process.env.DEMO_PASSWORD || 'Demo@1234',
    });
    assert.strictEqual(res.status, 200, `Login failed for ${email}`);
    assert.ok(res.data.token);
    return res.data;
  };

  const adminAuth = await loginDemo('admin@dineflow.com');
  const waiterAuth = await loginDemo('waiter@dineflow.com');
  const kitchenAuth = await loginDemo('kitchen@dineflow.com');
  const customerAuth = await loginDemo('customer@dineflow.com');
  console.log('[PASS] 2. All 4 role logins verified (Admin, Waiter, Kitchen, Customer)');

  // 3. RBAC enforcement
  const unauthAdmin = await request('GET', '/admin/analytics');
  assert.strictEqual(unauthAdmin.status, 401);
  const custAdmin = await request('GET', '/admin/analytics', null, customerAuth.token);
  assert.strictEqual(custAdmin.status, 403);
  const custKitchen = await request('GET', '/orders/kots/all', null, customerAuth.token);
  assert.strictEqual(custKitchen.status, 403);
  console.log('[PASS] 3. RBAC & Unauthorized access blocked (401/403)');

  // 4. QR Table Validation & Temporary Test Table Creation
  const qrValid = await request('GET', '/tables/qr/TBL-T01-QR');
  assert.strictEqual(qrValid.status, 200);
  assert.strictEqual(qrValid.data.table.tableNumber, 'T-01');
  const qrInvalid = await request('GET', '/tables/qr/INVALID-QR-999');
  assert.strictEqual(qrInvalid.status, 404);

  const testTableRes = await request(
    'POST',
    '/tables',
    { tableNumber: `T-TEST-${Date.now().toString().slice(-4)}`, capacity: 2, location: 'indoor' },
    adminAuth.token
  );
  assert.strictEqual(testTableRes.status, 201);
  const testTable = testTableRes.data.table;
  console.log('[PASS] 4. Table QR code validation & creation works');

  // 5. Menu Fetch, Cuisine, Price & Search Filtering
  const menuRes = await request('GET', '/menu/items?search=Butter');
  assert.strictEqual(menuRes.status, 200);
  assert.ok(menuRes.data.items.length >= 1);
  const firstMenuItem = menuRes.data.items[0];

  const cuisineRes = await request('GET', '/menu/items?cuisine=Korean');
  assert.strictEqual(cuisineRes.status, 200);
  assert.ok(cuisineRes.data.items.length >= 3);
  const priceFilterRes = await request('GET', '/menu/items?minPrice=100&maxPrice=200&isVeg=true');
  assert.strictEqual(priceFilterRes.status, 200);
  assert.ok(priceFilterRes.data.items.every((i) => i.price >= 100 && i.price <= 200 && i.isVeg));
  console.log('[PASS] 5. Menu search, cuisine, veg & price filtering works');

  // 6. Reservation Capacity & Overlap Validation
  const overCapRes = await request('POST', '/reservations', {
    tableId: testTable._id,
    customerName: 'Test Guest',
    customerPhone: '9999999999',
    partySize: 6,
    reservationDate: '2026-12-20',
    timeSlot: '18:00',
  });
  assert.strictEqual(overCapRes.status, 400);

  const validRes = await request('POST', '/reservations', {
    tableId: testTable._id,
    customerName: 'Test Guest',
    customerPhone: '9999999999',
    partySize: 2,
    reservationDate: '2026-12-20',
    timeSlot: '18:00',
  });
  assert.strictEqual(validRes.status, 201);
  const resCode = validRes.data.reservation.reservationCode;
  const resId = validRes.data.reservation._id;

  const overlapRes = await request('POST', '/reservations', {
    tableId: testTable._id,
    customerName: 'Overlap Guest',
    customerPhone: '8888888888',
    partySize: 2,
    reservationDate: '2026-12-20',
    timeSlot: '18:30',
  });
  assert.strictEqual(overlapRes.status, 409);

  // Lookup & cancel test reservation
  const lookupRes = await request('GET', `/reservations/lookup/${resCode}`);
  assert.strictEqual(lookupRes.status, 200);
  const cancelRes = await request(
    'PATCH',
    `/reservations/${resId}/cancel`,
    { reservationCode: resCode, customerPhone: '9999999999' }
  );
  assert.strictEqual(cancelRes.status, 200);
  console.log('[PASS] 6. Reservation capacity, overlap check, lookup & guest cancel verified');

  // 7. Guest QR Order -> Auto KOT -> Kitchen Transitions -> Billing -> Payment -> Table Reset
  const orderRes = await request('POST', '/orders', {
    qrIdentifier: testTable.qrIdentifier,
    orderType: 'dine-in',
    guestName: 'QR Test Diner',
    items: [
      {
        menuItemId: firstMenuItem._id,
        quantity: 2,
        specialInstructions: 'Extra hot',
      },
    ],
    idempotencyKey: `test-key-${Date.now()}`,
  });
  assert.strictEqual(orderRes.status, 201);
  const orderId = orderRes.data.order._id;
  const orderNumber = orderRes.data.order.orderNumber;
  const kotId = orderRes.data.kot._id;
  assert.ok(orderRes.data.kot.kotNumber.startsWith('KOT-'));

  // Public order tracking
  const trackRes = await request('GET', `/orders/track/${orderNumber}`);
  assert.strictEqual(trackRes.status, 200);
  assert.strictEqual(trackRes.data.order.status, 'pending');

  // Kitchen transitions: pending -> accepted -> preparing -> ready -> served
  for (const nextStatus of ['accepted', 'preparing', 'ready', 'served']) {
    const kotUpdate = await request(
      'PATCH',
      `/orders/kots/${kotId}/status`,
      { status: nextStatus },
      kitchenAuth.token
    );
    assert.strictEqual(kotUpdate.status, 200);
    assert.strictEqual(kotUpdate.data.kot.status, nextStatus);
    assert.strictEqual(kotUpdate.data.order.status, nextStatus);
  }
  console.log('[PASS] 7. Guest QR Order, auto-KOT & Kitchen status progression verified');

  // 8. Billing & Simulated Payment (Waiter flow on Dine-In Order)
  const billRes = await request(
    'POST',
    '/bills/generate',
    {
      orderId,
      taxRate: 5,
      serviceChargeRate: 5,
      discountType: 'percentage',
      discountValue: 10,
    },
    waiterAuth.token
  );
  assert.strictEqual(billRes.status, 201);
  const bill = billRes.data.bill;
  const expectedSubtotal = firstMenuItem.price * 2;
  assert.strictEqual(bill.subtotal, expectedSubtotal);
  assert.ok(bill.finalAmount > 0);

  const payRes = await request(
    'POST',
    '/bills/payments',
    {
      billId: bill._id,
      method: 'upi',
      notes: 'Integration test payment',
      closeTable: true,
    },
    waiterAuth.token
  );
  assert.strictEqual(payRes.status, 201);
  assert.strictEqual(payRes.data.bill.paymentStatus, 'paid');
  assert.strictEqual(payRes.data.order.status, 'completed');

  // Verify temporary test table returned to 'available' and clean it up
  const tableAfter = await request('GET', `/tables/qr/${testTable.qrIdentifier}`);
  assert.strictEqual(tableAfter.data.table.status, 'available');
  await request('DELETE', `/tables/${testTable._id}`, null, adminAuth.token);
  console.log('[PASS] 8. Billing calculation, simulated UPI payment & table release verified');

  // 8b. Customer Delivery Order + Address Validation + Payment Verification Guard
  const badDelivery = await request('POST', '/orders', {
    orderType: 'delivery',
    guestName: 'No Address Guest',
    guestPhone: '9876543210',
    items: [{ menuItemId: firstMenuItem._id, quantity: 1 }],
  });
  assert.strictEqual(badDelivery.status, 400);

  const unverifiedUpi = await request('POST', '/orders', {
    orderType: 'delivery',
    guestName: 'Unverified Online',
    guestPhone: '9876543210',
    deliveryAddress: { fullAddress: '12 MG Road', city: 'Bengaluru', pincode: '560001' },
    paymentMethod: 'upi',
    items: [{ menuItemId: firstMenuItem._id, quantity: 1 }],
  });
  assert.strictEqual(unverifiedUpi.status, 400);

  const codDelivery = await request('POST', '/orders', {
    orderType: 'delivery',
    guestName: 'Priya Delivery Test',
    guestPhone: '9876543210',
    deliveryAddress: { fullAddress: '12 MG Road', city: 'Bengaluru', pincode: '560001' },
    paymentMethod: 'cod',
    discountCode: 'DINE10',
    items: [{ menuItemId: firstMenuItem._id, quantity: 2 }],
    idempotencyKey: `cod-deliv-${Date.now()}`,
  });
  assert.strictEqual(codDelivery.status, 201);
  assert.strictEqual(codDelivery.data.order.orderType, 'delivery');
  assert.strictEqual(codDelivery.data.order.paymentStatus, 'unpaid');
  assert.strictEqual(codDelivery.data.order.deliveryFee, 30);
  assert.ok(codDelivery.data.order.discountAmount > 0);

  const verifiedUpiDelivery = await request('POST', '/orders', {
    orderType: 'delivery',
    guestName: 'Priya Verified UPI',
    guestPhone: '9876543210',
    deliveryAddress: { fullAddress: '12 MG Road', city: 'Bengaluru', pincode: '560001' },
    paymentMethod: 'upi',
    paymentVerification: { mode: 'test', confirmed: true, transactionRef: 'TEST-UPI-4242' },
    items: [{ menuItemId: firstMenuItem._id, quantity: 1 }],
    idempotencyKey: `upi-deliv-${Date.now()}`,
  });
  assert.strictEqual(verifiedUpiDelivery.status, 201);
  assert.strictEqual(verifiedUpiDelivery.data.bill.paymentStatus, 'paid');
  assert.ok(verifiedUpiDelivery.data.payment.isSimulated);
  console.log('[PASS] 8b. Delivery address validation, promo discount, unverified block & verified test payment verified');

  // 9. Admin Inventory Validation & Aggregation Analytics
  const negInv = await request(
    'POST',
    '/admin/inventory',
    { itemName: 'Invalid Stock', quantity: -5 },
    adminAuth.token
  );
  assert.strictEqual(negInv.status, 400);

  const analyticsRes = await request('GET', '/admin/analytics', null, adminAuth.token);
  assert.strictEqual(analyticsRes.status, 200);
  assert.ok(analyticsRes.data.analytics.summary.totalRevenue > 0);
  assert.ok(analyticsRes.data.analytics.popularItems.length > 0);
  console.log('[PASS] 9. Admin inventory validation & MongoDB aggregation analytics verified');

  console.log('=== ALL BACKEND INTEGRATION TESTS PASSED ===');
}

runTests().catch((err) => {
  console.error('[FAIL] Backend integration test failed:', err);
  process.exit(1);
});
