const express = require('express');
const { body } = require('express-validator');
const {
  getUsers,
  createStaffUser,
  updateUser,
  deleteUser,
  getInventory,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  getAnalytics,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

// All admin routes require authentication + admin role
router.use(protect, authorize('admin'));

// Staff & Customer management
router.get('/users', getUsers);
router.post(
  '/users',
  [
    body('name').trim().isLength({ min: 2 }).withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role')
      .isIn(['waiter', 'kitchen', 'admin', 'customer'])
      .withMessage('Valid role is required'),
    handleValidationErrors,
  ],
  createStaffUser
);
router.put('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

// Inventory management
router.get('/inventory', getInventory);
router.post(
  '/inventory',
  [
    body('itemName').trim().notEmpty().withMessage('Item name is required'),
    body('quantity').isFloat({ min: 0 }).withMessage('Quantity cannot be negative'),
    handleValidationErrors,
  ],
  createInventoryItem
);
router.put('/inventory/:id', updateInventoryItem);
router.delete('/inventory/:id', deleteInventoryItem);

// Sales analytics & operational reports
router.get('/analytics', getAnalytics);

module.exports = router;
