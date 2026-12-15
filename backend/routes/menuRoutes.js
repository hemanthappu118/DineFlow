const express = require('express');
const { body } = require('express-validator');
const {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getMenuItems,
  getMenuItemById,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
} = require('../controllers/menuController');
const { protect, authorize } = require('../middleware/auth');
const { uploadMenuImage } = require('../config/upload');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

// Public Menu & Category browsing
router.get('/categories', getCategories);
router.get('/items', getMenuItems);
router.get('/items/:id', getMenuItemById);

// Admin-only Category CRUD
router.post(
  '/categories',
  protect,
  authorize('admin'),
  [body('name').trim().notEmpty().withMessage('Category name is required'), handleValidationErrors],
  createCategory
);
router.put('/categories/:id', protect, authorize('admin'), updateCategory);
router.delete('/categories/:id', protect, authorize('admin'), deleteCategory);

// Admin-only Menu Item CRUD (supports image upload)
router.post(
  '/items',
  protect,
  authorize('admin'),
  uploadMenuImage.single('imageFile'),
  [
    body('name').trim().notEmpty().withMessage('Item name is required'),
    body('price').isFloat({ min: 0 }).withMessage('Price must be a non-negative number'),
    body('category').notEmpty().withMessage('Category is required'),
    handleValidationErrors,
  ],
  createMenuItem
);

router.put(
  '/items/:id',
  protect,
  authorize('admin'),
  uploadMenuImage.single('imageFile'),
  updateMenuItem
);

router.delete('/items/:id', protect, authorize('admin'), deleteMenuItem);

module.exports = router;
