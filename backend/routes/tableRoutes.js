const express = require('express');
const { body } = require('express-validator');
const {
  getTables,
  getTableByQr,
  getReservationQr,
  createTable,
  updateTable,
  updateTableStatus,
  regenerateTableQr,
  syncAllQrUrls,
  deleteTable,
} = require('../controllers/tableController');
const { protect, authorize } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

// Public table & QR endpoints (needed for reservation selection and QR scan menu)
router.get('/qr-reservation', getReservationQr);
router.get('/qr/:qrIdentifier', getTableByQr);
router.get('/', getTables);

// Waiter & Admin table status updates
router.patch(
  '/:id/status',
  protect,
  authorize('waiter', 'admin'),
  [
    body('status')
      .isIn(['available', 'occupied', 'reserved'])
      .withMessage('Invalid table status'),
    handleValidationErrors,
  ],
  updateTableStatus
);

// Admin-only Table & QR management
router.post('/sync-qr-urls', protect, authorize('admin'), syncAllQrUrls);
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('tableNumber').trim().notEmpty().withMessage('Table number is required'),
    body('capacity').isInt({ min: 1, max: 24 }).withMessage('Capacity must be between 1 and 24'),
    handleValidationErrors,
  ],
  createTable
);
router.put('/:id', protect, authorize('admin'), updateTable);
router.post('/:id/regenerate-qr', protect, authorize('admin'), regenerateTableQr);
router.delete('/:id', protect, authorize('admin'), deleteTable);

module.exports = router;
