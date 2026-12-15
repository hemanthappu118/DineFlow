const express = require('express');
const { body } = require('express-validator');
const {
  generateBill,
  getMyBills,
  getAllBills,
  getBillById,
  recordPayment,
  getPayments,
} = require('../controllers/billingController');
const { protect, authorize } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

// Customer bill history
router.get('/my', protect, authorize('customer', 'admin'), getMyBills);

// Waiter & Admin billing and payment endpoints
router.get('/payments/history', protect, authorize('waiter', 'admin'), getPayments);
router.post(
  '/payments',
  protect,
  authorize('waiter', 'admin'),
  [
    body('billId').notEmpty().withMessage('Bill ID is required'),
    body('method').isIn(['cash', 'card', 'upi']).withMessage('Method must be cash, card, or upi'),
    handleValidationErrors,
  ],
  recordPayment
);

router.post(
  '/generate',
  protect,
  authorize('waiter', 'admin'),
  [body('orderId').notEmpty().withMessage('Order ID is required'), handleValidationErrors],
  generateBill
);

router.get('/', protect, authorize('waiter', 'admin'), getAllBills);
router.get('/:id', protect, getBillById);

module.exports = router;
