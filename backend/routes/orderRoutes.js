const express = require('express');
const { body } = require('express-validator');
const {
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
} = require('../controllers/orderController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

// Guest QR, Customer, or Waiter places an order (auto-generates KOT)
router.post(
  '/',
  optionalAuth,
  [
    body('items').isArray({ min: 1 }).withMessage('Order must contain at least one item'),
    body('orderType')
      .optional()
      .isIn(['dine-in', 'delivery', 'takeaway'])
      .withMessage('Invalid order type'),
    handleValidationErrors,
  ],
  createOrder
);

// Public order tracking & guest bill request by orderNumber (supports guest QR customers)
router.get('/track/:orderNumber', optionalAuth, trackOrderByNumber);
router.post('/track/:orderNumber/request-bill', optionalAuth, requestBillByOrderNumber);
router.post('/:id/request-bill', protect, requestBillById);

// Customer own orders
router.get('/my', protect, authorize('customer', 'admin'), getMyOrders);

// KOT routes (Kitchen, Waiter, Admin)
router.get('/kots/all', protect, authorize('kitchen', 'waiter', 'admin'), getKots);
router.patch(
  '/kots/:kotId/status',
  protect,
  authorize('kitchen', 'waiter', 'admin'),
  [
    body('status')
      .isIn(['accepted', 'preparing', 'ready', 'served'])
      .withMessage('Invalid KOT status'),
    handleValidationErrors,
  ],
  updateKotStatusController
);

// Staff order listing & status updates
router.get('/', protect, authorize('waiter', 'kitchen', 'admin'), getAllOrders);
router.get('/:id', protect, getOrderById);
router.patch(
  '/:id/status',
  protect,
  authorize('waiter', 'kitchen', 'admin'),
  [
    body('status')
      .isIn(['pending', 'accepted', 'preparing', 'ready', 'served', 'completed', 'cancelled'])
      .withMessage('Invalid order status'),
    handleValidationErrors,
  ],
  updateOrderStatus
);

module.exports = router;
