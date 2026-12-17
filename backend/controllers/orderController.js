const Order = require('../models/Order');
const KOT = require('../models/KOT');
const Bill = require('../models/Bill');
const { createOrderWithKot, updateKotStatus } = require('../services/orderService');
const { generateBillForOrder } = require('../services/billingService');
const { emitSocketEvent } = require('../sockets');

const sanitizeTrackedOrder = (orderDoc, reqUser = null) => {
  const obj = orderDoc.toObject ? orderDoc.toObject() : { ...orderDoc };
  const isStaff = reqUser && ['admin', 'waiter', 'kitchen'].includes(reqUser.role);
  const isOwner = reqUser && obj.customer && obj.customer.toString() === reqUser._id.toString();
  if (!isStaff && !isOwner) {
    if (obj.guestPhone) {
      obj.guestPhone = obj.guestPhone.length > 4
        ? `${'*'.repeat(Math.max(4, obj.guestPhone.length - 4))}${obj.guestPhone.slice(-4)}`
        : '****';
    }
    if (obj.deliveryAddress && obj.deliveryAddress.fullAddress) {
      obj.deliveryAddress = {
        city: obj.deliveryAddress.city || '',
        fullAddress: 'Hidden for guest privacy',
        pincode: '',
        landmark: '',
      };
    }
  }
  return obj;
};

/**
 * POST /api/orders
 * Places a new order (Guest QR, Logged-in Customer, Waiter, or Admin)
 * and automatically creates a Kitchen Order Ticket (KOT).
 */
const createOrder = async (req, res, next) => {
  try {
    const result = await createOrderWithKot(req.body, req.user || null);
    res.status(result.duplicate ? 200 : 201).json({
      success: true,
      message: result.duplicate
        ? 'Order already received.'
        : `Order ${result.order.orderNumber} placed and sent to kitchen!`,
      order: result.order,
      kot: result.kot,
      bill: result.bill,
      payment: result.payment,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/orders/my
 * Returns orders placed by the logged-in customer.
 */
const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ customer: req.user._id })
      .populate('table', 'tableNumber location')
      .sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/orders/track/:orderNumber
 * Public order tracking by orderNumber (allows QR guests to track live kitchen progress).
 */
const trackOrderByNumber = async (req, res, next) => {
  try {
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const order = await Order.findOne({ orderNumber }).populate('table', 'tableNumber location');
    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order "${orderNumber}" not found.`,
      });
    }

    const kot = await KOT.findOne({ order: order._id }).select('kotNumber status priority updatedAt');
    const bill = await Bill.findOne({ order: order._id });

    res.json({ success: true, order: sanitizeTrackedOrder(order, req.user), kot, bill });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/orders
 * Staff (Waiter, Kitchen, Admin) lists orders with optional status or orderType filter.
 */
const getAllOrders = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    if (req.query.orderType) {
      filter.orderType = req.query.orderType;
    }

    const orders = await Order.find(filter)
      .populate('table', 'tableNumber location status')
      .populate('customer', 'name email phone')
      .populate('waiter', 'name')
      .sort({ createdAt: -1 });

    res.json({ success: true, orders });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/orders/:id
 * Returns full details of a single order (with KOT & Bill if present).
 */
const getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('table', 'tableNumber location status')
      .populate('customer', 'name email phone')
      .populate('waiter', 'name');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    // Customers may only view their own orders
    if (
      req.user.role === 'customer' &&
      (!order.customer || order.customer._id.toString() !== req.user._id.toString())
    ) {
      return res.status(403).json({ success: false, message: 'Access denied for this order.' });
    }

    const kot = await KOT.findOne({ order: order._id });
    const bill = await Bill.findOne({ order: order._id });

    res.json({ success: true, order, kot, bill });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/orders/:id/status
 * Waiter / Kitchen / Admin updates order status directly when needed (e.g., served, completed, cancelled).
 */
const updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    // Customers cannot modify order preparation statuses
    if (req.user.role === 'customer') {
      return res.status(403).json({ success: false, message: 'Unauthorized status update.' });
    }

    if (status === 'cancelled') {
      if (req.user.role === 'kitchen') {
        return res.status(403).json({
          success: false,
          message: 'Kitchen staff cannot cancel orders. Please contact Waiter or Admin.',
        });
      }
      if (order.paymentStatus === 'paid' || order.status === 'completed') {
        return res.status(400).json({
          success: false,
          message: 'Cannot cancel an order that has already been paid or completed.',
        });
      }
    }

    order.status = status;
    await order.save();

    // Sync KOT if applicable
    if (['accepted', 'preparing', 'ready', 'served'].includes(status)) {
      await KOT.findOneAndUpdate({ order: order._id }, { status });
    }

    const populated = await Order.findById(order._id)
      .populate('table', 'tableNumber location status')
      .populate('customer', 'name email')
      .populate('waiter', 'name');

    emitSocketEvent(
      ['role:kitchen', 'role:waiter', 'role:admin', `order:${order._id}`],
      'order:statusUpdated',
      { order: populated, status }
    );

    res.json({
      success: true,
      message: `Order ${order.orderNumber} updated to ${status}.`,
      order: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/orders/kots/all
 * Kitchen / Waiter / Admin retrieves Kitchen Order Tickets.
 */
const getKots = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }

    const kots = await KOT.find(filter)
      .populate('table', 'tableNumber location')
      .populate('preparedBy', 'name')
      .sort({ createdAt: 1 });

    res.json({ success: true, kots });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/orders/kots/:kotId/status
 * Kitchen / Waiter / Admin advances a KOT status and broadcasts real-time notifications.
 */
const updateKotStatusController = async (req, res, next) => {
  try {
    const { status } = req.body;
    const { kot, order } = await updateKotStatus(req.params.kotId, status, req.user);

    res.json({
      success: true,
      message: `KOT ${kot.kotNumber} moved to ${status}.`,
      kot,
      order,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Shared handler allowing customer/guest to request the final bill for their order,
 * notifying waiters in real time via Socket.IO.
 */
const processBillRequest = async (order, reqUser = null) => {
  if (order.status === 'cancelled') {
    const err = new Error('Cannot request a bill for a cancelled order.');
    err.statusCode = 400;
    throw err;
  }

  const bill = await generateBillForOrder(order._id, {}, reqUser);
  if (!order.billRequested) {
    order.billRequested = true;
    order.billRequestedAt = new Date();
    await order.save();
  }

  emitSocketEvent(['role:waiter', 'role:admin', `order:${order._id}`], 'bill:requested', {
    message: `${order.tableNumber === 'Delivery' || order.tableNumber === 'Takeaway' ? order.tableNumber : `Table ${order.tableNumber}`} requested the bill (${order.orderNumber}).`,
    orderId: order._id,
    orderNumber: order.orderNumber,
    tableNumber: order.tableNumber,
    bill,
  });

  return bill;
};

/**
 * POST /api/orders/:id/request-bill
 */
const requestBillById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (
      req.user.role === 'customer' &&
      (!order.customer || order.customer.toString() !== req.user._id.toString())
    ) {
      return res.status(403).json({ success: false, message: 'Access denied for this order.' });
    }

    const bill = await processBillRequest(order, req.user);
    res.json({
      success: true,
      message: `Bill ${bill.billNumber} requested. Our waiter has been notified.`,
      bill,
      order,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/orders/track/:orderNumber/request-bill
 */
const requestBillByOrderNumber = async (req, res, next) => {
  try {
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    const order = await Order.findOne({ orderNumber });
    if (!order) {
      return res.status(404).json({ success: false, message: `Order "${orderNumber}" not found.` });
    }

    const bill = await processBillRequest(order, req.user || null);
    res.json({
      success: true,
      message: `Bill ${bill.billNumber} requested. Our waiter has been notified.`,
      bill,
      order: sanitizeTrackedOrder(order, req.user),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  trackOrderByNumber,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  getKots,
  updateKotStatusController,
  requestBillById,
  requestBillByOrderNumber,
};
