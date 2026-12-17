const config = require('../config/env');
const Bill = require('../models/Bill');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Table = require('../models/Table');
const { generateBillNumber, generatePaymentNumber } = require('../utils/codeGenerator');
const { emitSocketEvent } = require('../sockets');

const round2 = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

/**
 * Pure server-side billing calculation helper.
 */
const calculateBillAmounts = ({
  subtotal,
  taxRate = config.defaultTaxRate,
  serviceChargeRate = config.defaultServiceChargeRate,
  deliveryFee = 0,
  discountType = 'none',
  discountValue = 0,
}) => {
  const cleanSubtotal = round2(subtotal);
  const cleanTaxRate = Math.min(Math.max(Number(taxRate) || 0, 0), 50);
  const cleanServiceRate = Math.min(Math.max(Number(serviceChargeRate) || 0, 0), 50);
  const cleanDeliveryFee = Math.max(round2(deliveryFee || 0), 0);
  const cleanDiscountVal = Math.max(Number(discountValue) || 0, 0);

  let discountAmount = 0;
  if (discountType === 'percentage') {
    const pct = Math.min(cleanDiscountVal, 100);
    discountAmount = round2((cleanSubtotal * pct) / 100);
  } else if (discountType === 'fixed') {
    discountAmount = round2(Math.min(cleanDiscountVal, cleanSubtotal));
  }

  const discountedSubtotal = Math.max(round2(cleanSubtotal - discountAmount), 0);
  const taxAmount = round2((discountedSubtotal * cleanTaxRate) / 100);
  const serviceChargeAmount = round2((discountedSubtotal * cleanServiceRate) / 100);
  const finalAmount = round2(
    discountedSubtotal + taxAmount + serviceChargeAmount + cleanDeliveryFee
  );

  return {
    subtotal: cleanSubtotal,
    taxRate: cleanTaxRate,
    taxAmount,
    serviceChargeRate: cleanServiceRate,
    serviceChargeAmount,
    deliveryFee: cleanDeliveryFee,
    discountType: ['none', 'percentage', 'fixed'].includes(discountType) ? discountType : 'none',
    discountValue: cleanDiscountVal,
    discountAmount,
    finalAmount,
  };
};

/**
 * Generates (or updates if still unpaid) a Bill for an Order in MongoDB.
 */
const generateBillForOrder = async (orderId, options = {}, staffUser = null) => {
  const order = await Order.findById(orderId).populate('table');
  if (!order) {
    const err = new Error('Order not found.');
    err.statusCode = 404;
    throw err;
  }

  if (order.status === 'cancelled') {
    const err = new Error('Cannot generate a bill for a cancelled order.');
    err.statusCode = 400;
    throw err;
  }

  const existingBill = await Bill.findOne({ order: order._id });
  if (existingBill && existingBill.paymentStatus === 'paid') {
    const err = new Error('This order has already been billed and paid.');
    err.statusCode = 400;
    throw err;
  }

  const itemsSnapshot = order.items.map((item) => ({
    name: item.name,
    price: item.price,
    quantity: item.quantity,
    lineTotal: round2(item.price * item.quantity),
  }));

  const serverSubtotal = itemsSnapshot.reduce((sum, item) => sum + item.lineTotal, 0);

  const defaultServiceRate =
    order.orderType === 'dine-in' ? config.defaultServiceChargeRate : 0;

  const amounts = calculateBillAmounts({
    subtotal: serverSubtotal,
    taxRate: options.taxRate ?? order.taxRate ?? config.defaultTaxRate,
    serviceChargeRate: options.serviceChargeRate ?? order.serviceChargeRate ?? defaultServiceRate,
    deliveryFee: options.deliveryFee ?? order.deliveryFee ?? 0,
    discountType:
      options.discountType ?? (order.discountAmount > 0 ? 'fixed' : 'none'),
    discountValue:
      options.discountValue ?? (order.discountAmount > 0 ? order.discountAmount : 0),
  });

  const cleanSplitCount = Math.min(Math.max(parseInt(options.splitCount, 10) || existingBill?.splitCount || 1, 1), 24);
  const perPersonAmount = round2(amounts.finalAmount / cleanSplitCount);

  if (existingBill) {
    Object.assign(existingBill, {
      itemsSnapshot,
      ...amounts,
      splitCount: cleanSplitCount,
      perPersonAmount,
      generatedBy: staffUser ? staffUser._id : existingBill.generatedBy,
    });
    await existingBill.save();
    return existingBill;
  }

  const bill = await Bill.create({
    billNumber: generateBillNumber(),
    order: order._id,
    table: order.table ? order.table._id : null,
    tableNumber: order.tableNumber,
    customer: order.customer,
    customerName: order.guestName || 'Guest',
    itemsSnapshot,
    ...amounts,
    splitCount: cleanSplitCount,
    perPersonAmount,
    paymentStatus: 'unpaid',
    generatedBy: staffUser ? staffUser._id : null,
  });

  return bill;
};

/**
 * Records a simulated payment (Cash / Card / UPI), marks Bill paid,
 * completes the Order, frees the Table if requested, and emits Socket.IO updates.
 */
const recordPaymentForBill = async (
  { billId, method, transactionRef = '', notes = '', closeTable = true, completeOrder = true },
  staffUser
) => {
  const bill = await Bill.findById(billId);
  if (!bill) {
    const err = new Error('Bill not found.');
    err.statusCode = 404;
    throw err;
  }

  if (bill.paymentStatus === 'paid') {
    const err = new Error('Bill is already marked as paid.');
    err.statusCode = 400;
    throw err;
  }

  if (!['cash', 'card', 'upi'].includes(method)) {
    const err = new Error('Payment method must be cash, card, or upi.');
    err.statusCode = 400;
    throw err;
  }

  const payment = await Payment.create({
    paymentNumber: generatePaymentNumber(),
    bill: bill._id,
    order: bill.order,
    amount: bill.finalAmount,
    method,
    transactionRef: transactionRef || `SIM-${method.toUpperCase()}-${Date.now().toString().slice(-6)}`,
    status: 'completed',
    isSimulated: true,
    notes,
    recordedBy: staffUser ? staffUser._id : null,
  });

  bill.paymentStatus = 'paid';
  await bill.save();

  const orderUpdate = {
    paymentStatus: 'paid',
    paymentMethod: method,
  };
  if (completeOrder) {
    orderUpdate.status = 'completed';
  }

  const updatedOrder = await Order.findByIdAndUpdate(bill.order, orderUpdate, { new: true });

  // Free the table when closing dining session (honors Waiter/Admin explicit closeTable choice)
  if (closeTable && bill.table) {
    const updatedTable = await Table.findByIdAndUpdate(
      bill.table,
      { status: 'available', currentOrder: null },
      { new: true }
    );
    if (updatedTable) {
      emitSocketEvent(['role:waiter', 'role:admin', `table:${updatedTable._id}`], 'table:updated', {
        table: updatedTable,
      });
    }
  }

  emitSocketEvent(['role:waiter', 'role:admin', `order:${bill.order}`], 'bill:paid', {
    bill,
    payment,
    order: updatedOrder,
  });

  return { bill, payment, order: updatedOrder };
};

module.exports = {
  calculateBillAmounts,
  generateBillForOrder,
  recordPaymentForBill,
};
