const Order = require('../models/Order');
const KOT = require('../models/KOT');
const MenuItem = require('../models/MenuItem');
const Table = require('../models/Table');
const Inventory = require('../models/Inventory');
const { generateOrderNumber, generateKotNumber } = require('../utils/codeGenerator');
const { emitSocketEvent } = require('../sockets');

/**
 * Validates food items, computes authoritative server-side totals,
 * deducts optional linked inventory ingredients, creates the Order + KOT in MongoDB,
 * updates table occupancy, and broadcasts real-time Socket.IO events.
 */
const createOrderWithKot = async (payload, actor = null) => {
  const {
    tableId = null,
    qrIdentifier = null,
    items = [],
    orderType = 'dine-in',
    guestName = '',
    guestPhone = '',
    notes = '',
    priority = 'normal',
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
      return { order: existingOrder, kot: existingKot, duplicate: true };
    }
  }

  if (!Array.isArray(items) || items.length === 0) {
    const err = new Error('Please add at least one food item to place an order.');
    err.statusCode = 400;
    throw err;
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
  let totalAmount = 0;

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
    totalAmount += linePrice * quantity;

    validatedItems.push({
      menuItem: menuDoc._id,
      name: menuDoc.name,
      price: linePrice,
      quantity,
      specialInstructions: (entry.specialInstructions || '').trim(),
    });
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

  // Deduct inventory quantities
  for (const { doc, needed } of inventoryDeductions.values()) {
    await Inventory.findByIdAndUpdate(doc._id, {
      $inc: { quantity: -needed },
    });
  }

  totalAmount = Math.round(totalAmount * 100) / 100;

  const orderNumber = generateOrderNumber();
  const kotNumber = generateKotNumber();

  const resolvedCustomer =
    actor && actor.role === 'customer' ? actor._id : payload.customerId || null;
  const resolvedWaiter =
    actor && (actor.role === 'waiter' || actor.role === 'admin') ? actor._id : null;

  const order = await Order.create({
    orderNumber,
    table: tableDoc ? tableDoc._id : null,
    tableNumber: tableDoc ? tableDoc.tableNumber : 'Takeaway',
    customer: resolvedCustomer,
    guestName: guestName || (actor ? actor.name : 'Walk-in / QR Guest'),
    guestPhone: guestPhone || actor?.phone || '',
    waiter: resolvedWaiter,
    items: validatedItems,
    orderType,
    status: 'pending',
    totalAmount,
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

  return { order: populatedOrder, kot, duplicate: false };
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
      message: `Order ${kot.orderNumber} (Table ${kot.tableNumber}) is READY to serve!`,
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
