const Order = require('../models/Order');
const KOT = require('../models/KOT');
const Bill = require('../models/Bill');
const MenuItem = require('../models/MenuItem');
const Table = require('../models/Table');
const Inventory = require('../models/Inventory');
const config = require('../config/env');
const { generateOrderNumber, generateKotNumber } = require('../utils/codeGenerator');
const { calculateBillAmounts, generateBillForOrder, recordPaymentForBill } = require('./billingService');
const { emitSocketEvent } = require('../sockets');

const DELIVERY_FEE_INR = 30;

/**
 * Validates food items, computes authoritative server-side totals (including tax,
 * service/delivery fee, and validated promo discount), verifies online test/gateway
 * payment when chosen, deducts optional linked inventory ingredients, creates the
 * Order + KOT + Bill in MongoDB, updates table occupancy, and broadcasts Socket.IO events.
 */
const createOrderWithKot = async (payload, actor = null) => {
  const {
    tableId = null,
    qrIdentifier = null,
    items = [],
    orderType = 'dine-in',
    deliveryAddress = {},
    guestName = '',
    guestPhone = '',
    notes = '',
    priority = 'normal',
    discountCode = '',
    paymentMethod = orderType === 'delivery' ? 'cod' : 'pay-at-counter',
    paymentVerification = null,
    idempotencyKey = null,
  } = payload;

  // Prevent duplicate order processing if the client retries with the same idempotencyKey
  if (idempotencyKey) {
    const existingOrder = await Order.findOne({ idempotencyKey })
      .populate('table', 'tableNumber location status')
      .populate('customer', 'name email')
      .populate('waiter', 'name');
    if (existingOrder) {
      const existingKot = await KOT.findOne({ order: existingOrder._id });
      const existingBill = await Bill.findOne({ order: existingOrder._id });
      return { order: existingOrder, kot: existingKot, bill: existingBill, duplicate: true };
    }
  }

  if (!Array.isArray(items) || items.length === 0) {
    const err = new Error('Please add at least one food item to place an order.');
    err.statusCode = 400;
    throw err;
  }

  // Validate delivery customer details & address strictly on the backend
  if (orderType === 'delivery') {
    if (!guestName || !guestName.trim()) {
      const err = new Error('Customer name is required for delivery orders.');
      err.statusCode = 400;
      throw err;
    }
    if (!guestPhone || guestPhone.replace(/\D/g, '').length < 10) {
      const err = new Error('A valid 10-digit phone number is required for delivery orders.');
      err.statusCode = 400;
      throw err;
    }
    if (
      !deliveryAddress?.fullAddress?.trim() ||
      !deliveryAddress?.city?.trim() ||
      !deliveryAddress?.pincode?.trim()
    ) {
      const err = new Error('Full delivery street address, city, and pincode are required.');
      err.statusCode = 400;
      throw err;
    }
  }

  // Resolve table by tableId or qrIdentifier for dine-in orders
  let tableDoc = null;
  if (orderType === 'dine-in') {
    if (tableId) {
      tableDoc = await Table.findById(tableId);
    } else if (qrIdentifier) {
      tableDoc = await Table.findOne({ qrIdentifier });
    }

    if (!tableDoc) {
      const err = new Error('Valid table selection or table QR code is required for dine-in orders.');
      err.statusCode = 400;
      throw err;
    }
  }

  // Fetch all referenced menu items from MongoDB in one query
  const menuItemIds = items.map((entry) => entry.menuItemId || entry.menuItem);
  const menuDocs = await MenuItem.find({ _id: { $in: menuItemIds } }).populate(
    'ingredients.inventoryItem'
  );
  const menuMap = new Map(menuDocs.map((doc) => [doc._id.toString(), doc]));

  const validatedItems = [];
  const inventoryDeductions = new Map();
  let subtotal = 0;

  for (const entry of items) {
    const itemId = String(entry.menuItemId || entry.menuItem || '');
    const quantity = parseInt(entry.quantity, 10);

    if (!Number.isInteger(quantity) || quantity < 1) {
      const err = new Error('Each item quantity must be at least 1.');
      err.statusCode = 400;
      throw err;
    }

    const menuDoc = menuMap.get(itemId);
    if (!menuDoc) {
      const err = new Error(`Menu item (${itemId}) was not found.`);
      err.statusCode = 404;
      throw err;
    }

    if (!menuDoc.isAvailable) {
      const err = new Error(`"${menuDoc.name}" is currently unavailable.`);
      err.statusCode = 400;
      throw err;
    }

    // Track ingredient deductions if the menu item links to inventory
    if (Array.isArray(menuDoc.ingredients) && menuDoc.ingredients.length > 0) {
      for (const ing of menuDoc.ingredients) {
        if (ing.inventoryItem && ing.quantityUsed > 0) {
          const invId = ing.inventoryItem._id.toString();
          const prev = inventoryDeductions.get(invId) || {
            doc: ing.inventoryItem,
            needed: 0,
          };
          prev.needed += ing.quantityUsed * quantity;
          inventoryDeductions.set(invId, prev);
        }
      }
    }

    const linePrice = Number(menuDoc.price);
    subtotal += linePrice * quantity;

    validatedItems.push({
      menuItem: menuDoc._id,
      name: menuDoc.name,
      price: linePrice,
      quantity,
      specialInstructions: (entry.specialInstructions || '').trim(),
    });
  }

  // Validate optional promo code strictly on the server
  const cleanCode = String(discountCode || '').trim().toUpperCase();
  let discountType = 'none';
  let discountValue = 0;
  if (cleanCode) {
    if (cleanCode === 'DINE10') {
      if (subtotal < 499) {
        const err = new Error('Promo code DINE10 requires a minimum subtotal of ₹499.');
        err.statusCode = 400;
        throw err;
      }
      discountType = 'percentage';
      discountValue = 10;
    } else if (cleanCode === 'WELCOME50') {
      if (subtotal < 299) {
        const err = new Error('Promo code WELCOME50 requires a minimum subtotal of ₹299.');
        err.statusCode = 400;
        throw err;
      }
      discountType = 'fixed';
      discountValue = 50;
    } else {
      const err = new Error(`Promo code "${cleanCode}" is invalid or expired.`);
      err.statusCode = 400;
      throw err;
    }
  }

  // Compute authoritative tax, service charge, delivery fee, and final total
  const taxRate = config.defaultTaxRate;
  const serviceChargeRate = orderType === 'dine-in' ? config.defaultServiceChargeRate : 0;
  const deliveryFee = orderType === 'delivery' ? DELIVERY_FEE_INR : 0;

  const billTotals = calculateBillAmounts({
    subtotal,
    taxRate,
    serviceChargeRate,
    deliveryFee,
    discountType,
    discountValue,
  });

  // Validate payment method & online verification BEFORE creating order
  const validMethods = ['cod', 'pay-at-counter', 'cash', 'card', 'upi'];
  if (!validMethods.includes(paymentMethod)) {
    const err = new Error('Invalid payment method selected.');
    err.statusCode = 400;
    throw err;
  }

  const isOnlinePrepay = ['upi', 'card'].includes(paymentMethod);
  if (isOnlinePrepay) {
    const liveGatewayConfigured = Boolean(process.env.PAYMENT_GATEWAY_KEY);
    const hasVerifiedTestToken =
      config.nodeEnv !== 'production' &&
      paymentVerification?.mode === 'test' &&
      paymentVerification?.confirmed === true &&
      String(paymentVerification?.transactionRef || '').trim().length >= 4;

    if (!liveGatewayConfigured && !hasVerifiedTestToken) {
      const err = new Error(
        'Online payment was not verified. Please complete the Test Payment verification step or select Cash on Delivery.'
      );
      err.statusCode = 400;
      throw err;
    }
  }

  // Verify sufficient stock for any linked inventory items before saving the order
  for (const { doc, needed } of inventoryDeductions.values()) {
    if (doc.quantity < needed) {
      const err = new Error(
        `Insufficient inventory stock for ingredient "${doc.itemName}" (available: ${doc.quantity} ${doc.unit}).`
      );
      err.statusCode = 400;
      throw err;
    }
  }

  // Deduct inventory quantities cleanly rounded to 2 decimal places
  for (const { doc, needed } of inventoryDeductions.values()) {
    const nextQty = Math.max(0, Math.round((doc.quantity - needed) * 100) / 100);
    await Inventory.findByIdAndUpdate(doc._id, {
      quantity: nextQty,
    });
  }

  const orderNumber = generateOrderNumber();
  const kotNumber = generateKotNumber();

  const resolvedCustomer =
    actor && actor.role === 'customer' ? actor._id : payload.customerId || null;
  const resolvedWaiter =
    actor && (actor.role === 'waiter' || actor.role === 'admin') ? actor._id : null;

  const orderLabel =
    tableDoc ? tableDoc.tableNumber : orderType === 'delivery' ? 'Delivery' : 'Takeaway';

  const order = await Order.create({
    orderNumber,
    table: tableDoc ? tableDoc._id : null,
    tableNumber: orderLabel,
    customer: resolvedCustomer,
    guestName: guestName || (actor ? actor.name : 'Walk-in / QR Guest'),
    guestPhone: guestPhone || actor?.phone || '',
    waiter: resolvedWaiter,
    items: validatedItems,
    orderType,
    deliveryAddress:
      orderType === 'delivery'
        ? {
            fullAddress: deliveryAddress.fullAddress.trim(),
            city: deliveryAddress.city.trim(),
            pincode: deliveryAddress.pincode.trim(),
            landmark: (deliveryAddress.landmark || '').trim(),
          }
        : {},
    status: 'pending',
    subtotal: billTotals.subtotal,
    taxRate: billTotals.taxRate,
    taxAmount: billTotals.taxAmount,
    serviceChargeRate: billTotals.serviceChargeRate,
    serviceChargeAmount: billTotals.serviceChargeAmount,
    deliveryFee: billTotals.deliveryFee,
    discountCode: cleanCode,
    discountAmount: billTotals.discountAmount,
    totalAmount: billTotals.finalAmount,
    paymentMethod,
    paymentStatus: 'unpaid',
    notes: notes.trim(),
    idempotencyKey: idempotencyKey || undefined,
  });

  // Automatically generate Kitchen Order Ticket (KOT)
  const kot = await KOT.create({
    kotNumber,
    order: order._id,
    orderNumber: order.orderNumber,
    table: order.table,
    tableNumber: order.tableNumber,
    items: validatedItems.map((item) => ({
      menuItem: item.menuItem,
      name: item.name,
      quantity: item.quantity,
      specialInstructions: item.specialInstructions,
    })),
    status: 'pending',
    priority: priority === 'high' ? 'high' : 'normal',
    notes: order.notes,
  });

  // Automatically generate itemized Bill in MongoDB
  let bill = await generateBillForOrder(
    order._id,
    {
      taxRate: billTotals.taxRate,
      serviceChargeRate: billTotals.serviceChargeRate,
      deliveryFee: billTotals.deliveryFee,
      discountType,
      discountValue,
    },
    actor
  );

  // If online test payment was explicitly verified, record the Payment (keeping order active in kitchen)
  let payment = null;
  if (isOnlinePrepay) {
    const payResult = await recordPaymentForBill(
      {
        billId: bill._id,
        method: paymentMethod,
        transactionRef: paymentVerification.transactionRef,
        notes: 'Customer checkout verified test payment',
        closeTable: false,
        completeOrder: false,
      },
      actor
    );
    bill = payResult.bill;
    payment = payResult.payment;
  }

  // Mark table as occupied when dine-in order is placed
  if (tableDoc) {
    tableDoc.status = 'occupied';
    tableDoc.currentOrder = order._id;
    await tableDoc.save();
  }

  const populatedOrder = await Order.findById(order._id)
    .populate('table', 'tableNumber location status')
    .populate('customer', 'name email')
    .populate('waiter', 'name');

  // Broadcast real-time events AFTER MongoDB persistence succeeds
  emitSocketEvent(['role:kitchen', 'role:waiter', 'role:admin'], 'order:new', {
    order: populatedOrder,
    kot,
  });

  if (tableDoc) {
    emitSocketEvent(['role:waiter', 'role:admin', `table:${tableDoc._id}`], 'table:updated', {
      table: tableDoc,
    });
  }

  return { order: populatedOrder, kot, bill, payment, duplicate: false };
};

const ALLOWED_KOT_TRANSITIONS = {
  pending: ['accepted', 'preparing'],
  accepted: ['preparing', 'ready'],
  preparing: ['ready'],
  ready: ['served'],
  served: [],
};

/**
 * Updates a KOT status (and synchronizes the parent Order status) in MongoDB,
 * then emits Socket.IO updates to Kitchen, Waiter, Admin, and Order subscribers.
 */
const updateKotStatus = async (kotId, nextStatus, staffUser) => {
  const kot = await KOT.findById(kotId);
  if (!kot) {
    const err = new Error('Kitchen Order Ticket (KOT) not found.');
    err.statusCode = 404;
    throw err;
  }

  const allowedNext = ALLOWED_KOT_TRANSITIONS[kot.status] || [];
  if (!allowedNext.includes(nextStatus)) {
    const err = new Error(
      `Cannot transition KOT from "${kot.status}" to "${nextStatus}".`
    );
    err.statusCode = 400;
    throw err;
  }

  kot.status = nextStatus;
  if (staffUser) {
    kot.preparedBy = staffUser._id;
  }
  const now = new Date();
  if (nextStatus === 'accepted') kot.acceptedAt = now;
  if (nextStatus === 'preparing') {
    if (!kot.acceptedAt) kot.acceptedAt = now;
    kot.startedAt = now;
  }
  if (nextStatus === 'ready') kot.readyAt = now;
  if (nextStatus === 'served') kot.servedAt = now;

  await kot.save();

  // Synchronize parent Order status
  const order = await Order.findByIdAndUpdate(
    kot.order,
    { status: nextStatus },
    { new: true }
  )
    .populate('table', 'tableNumber location status')
    .populate('customer', 'name email')
    .populate('waiter', 'name');

  const payload = { kot, order, status: nextStatus };

  emitSocketEvent(
    ['role:kitchen', 'role:waiter', 'role:admin', `order:${kot.order}`],
    'kot:updated',
    payload
  );

  emitSocketEvent(
    ['role:waiter', 'role:admin', `order:${kot.order}`],
    'order:statusUpdated',
    payload
  );

  if (nextStatus === 'ready') {
    emitSocketEvent(['role:waiter', 'role:admin', `order:${kot.order}`], 'order:ready', {
      message: `Order ${kot.orderNumber} (${kot.tableNumber}) is READY!`,
      order,
      kot,
    });
  }

  return { kot, order };
};

module.exports = {
  createOrderWithKot,
  updateKotStatus,
};
