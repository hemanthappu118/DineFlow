const express = require('express');
const { body } = require('express-validator');
const {
  getAvailability,
  createReservation,
  lookupReservation,
  getMyReservations,
  getAllReservations,
  cancelReservation,
  updateReservationStatus,
} = require('../controllers/reservationController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

// Public slot availability & reservation lookup
router.get('/availability', getAvailability);

// Guest or logged-in customer reservation creation & lookup
router.post(
  '/',
  optionalAuth,
  [
    body('tableId').notEmpty().withMessage('Table selection is required'),
    body('customerName').trim().notEmpty().withMessage('Customer name is required'),
    body('customerPhone').trim().notEmpty().withMessage('Phone number is required'),
    body('partySize').isInt({ min: 1 }).withMessage('Party size must be at least 1'),
    body('reservationDate')
      .matches(/^\d{4}-\d{2}-\d{2}$/)
      .withMessage('Valid reservation date (YYYY-MM-DD) is required'),
    body('timeSlot')
      .matches(/^\d{2}:\d{2}$/)
      .withMessage('Valid time slot (HH:mm) is required'),
    handleValidationErrors,
  ],
  createReservation
);

router.get('/lookup/:code', optionalAuth, lookupReservation);
router.patch('/:id/cancel', optionalAuth, cancelReservation);

// Logged-in customer reservations
router.get('/my', protect, authorize('customer', 'admin'), getMyReservations);

// Staff / Admin reservations management
router.get('/', protect, authorize('waiter', 'admin'), getAllReservations);
router.patch(
  '/:id/status',
  protect,
  authorize('waiter', 'admin'),
  [
    body('status')
      .isIn(['confirmed', 'seated', 'cancelled', 'completed'])
      .withMessage('Invalid reservation status'),
    handleValidationErrors,
  ],
  updateReservationStatus
);

module.exports = router;
