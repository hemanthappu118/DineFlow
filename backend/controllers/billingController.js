const Bill = require('../models/Bill');
const Payment = require('../models/Payment');
const { generateBillForOrder, recordPaymentForBill } = require('../services/billingService');

/**
 * POST /api/bills/generate
 * Waiter / Admin generates or updates an unpaid bill for an order.
 */
const generateBill = async (req, res, next) => {
  try {
    const { orderId, taxRate, serviceChargeRate, discountType, discountValue, splitCount } = req.body;
    const bill = await generateBillForOrder(
      orderId,
      { taxRate, serviceChargeRate, discountType, discountValue, splitCount },
      req.user
    );

    res.status(201).json({
      success: true,
      message: `Bill ${bill.billNumber} generated successfully.`,
      bill,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/bills/my
 * Customer views their own bills & payment history.
 */
const getMyBills = async (req, res, next) => {
  try {
    const bills = await Bill.find({ customer: req.user._id })
      .populate('order', 'orderNumber orderType status createdAt')
      .sort({ createdAt: -1 });
    res.json({ success: true, bills });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/bills
 * Waiter / Admin lists all bills.
 */
const getAllBills = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;

    const bills = await Bill.find(filter)
      .populate('order', 'orderNumber orderType status')
      .populate('table', 'tableNumber location')
      .populate('generatedBy', 'name')
      .sort({ createdAt: -1 });

    res.json({ success: true, bills });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/bills/:id
 * Fetches a single bill (and associated payment if paid) for printing/viewing.
 */
const getBillById = async (req, res, next) => {
  try {
    const bill = await Bill.findById(req.params.id)
      .populate('order', 'orderNumber orderType status createdAt')
      .populate('table', 'tableNumber location')
      .populate('generatedBy', 'name');

    if (!bill) {
      return res.status(404).json({ success: false, message: 'Bill not found.' });
    }

    if (
      req.user.role === 'customer' &&
      (!bill.customer || bill.customer.toString() !== req.user._id.toString())
    ) {
      return res.status(403).json({ success: false, message: 'Access denied for this bill.' });
    }

    const payment = await Payment.findOne({ bill: bill._id });
    res.json({ success: true, bill, payment });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/bills/payments
 * Waiter / Admin records a simulated Cash, Card, or UPI payment for an unpaid bill.
 */
const recordPayment = async (req, res, next) => {
  try {
    const { billId, method, transactionRef, notes, closeTable } = req.body;
    const result = await recordPaymentForBill(
      { billId, method, transactionRef, notes, closeTable },
      req.user
    );

    res.status(201).json({
      success: true,
      message: `Simulated ${method.toUpperCase()} payment (${result.payment.paymentNumber}) recorded successfully.`,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/bills/payments/history
 * Waiter / Admin retrieves payment transaction history.
 */
const getPayments = async (req, res, next) => {
  try {
    const payments = await Payment.find()
      .populate('bill', 'billNumber tableNumber finalAmount')
      .populate('order', 'orderNumber')
      .populate('recordedBy', 'name')
      .sort({ createdAt: -1 });

    res.json({ success: true, payments });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  generateBill,
  getMyBills,
  getAllBills,
  getBillById,
  recordPayment,
  getPayments,
};
