const Reservation = require('../models/Reservation');
const Table = require('../models/Table');
const {
  createValidatedReservation,
  getTablesAvailabilityForSlot,
} = require('../services/reservationService');
const { generateBookingQrDataUrl } = require('../utils/qrHelper');
const { emitSocketEvent } = require('../sockets');

const maskPhone = (phone = '') => {
  const digits = String(phone).trim();
  if (digits.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
};

const sanitizePublicReservation = (doc, reqUser = null) => {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const isStaff = reqUser && ['admin', 'waiter'].includes(reqUser.role);
  const isOwner = reqUser && obj.customer && obj.customer.toString() === reqUser._id.toString();
  if (!isStaff && !isOwner) {
    obj.customerPhone = maskPhone(obj.customerPhone);
    obj.customerEmail = '';
  }
  return obj;
};

/**
 * GET /api/reservations/availability
 * Returns table availability for a specific date, timeSlot, durationMinutes, and partySize.
 */
const getAvailability = async (req, res, next) => {
  try {
    const {
      date = new Date().toISOString().slice(0, 10),
      timeSlot = '19:30',
      durationMinutes = 90,
      partySize = 2,
    } = req.query;

    const tables = await getTablesAvailabilityForSlot({
      reservationDate: date,
      timeSlot,
      durationMinutes: Number(durationMinutes),
      partySize: Number(partySize),
    });

    res.json({ success: true, date, timeSlot, partySize: Number(partySize), tables });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/reservations
 * Allows guests or logged-in customers to reserve a table with overlap & capacity validation.
 */
const createReservation = async (req, res, next) => {
  try {
    const reservation = await createValidatedReservation(req.body, req.user || null);
    res.status(201).json({
      success: true,
      message: `Table reserved! Your confirmation code is ${reservation.reservationCode}.`,
      reservation,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reservations/lookup/:code
 * Public lookup by unique reservation code.
 */
const lookupReservation = async (req, res, next) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const reservation = await Reservation.findOne({ reservationCode: code }).populate(
      'table',
      'tableNumber capacity location status'
    );

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: `No reservation found for code "${code}".`,
      });
    }

    if (!reservation.bookingQrDataUrl) {
      const { qrCodeDataUrl } = await generateBookingQrDataUrl(reservation.reservationCode);
      reservation.bookingQrDataUrl = qrCodeDataUrl;
    }

    res.json({ success: true, reservation: sanitizePublicReservation(reservation, req.user) });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reservations/my
 * Returns reservations belonging to the logged-in customer.
 */
const getMyReservations = async (req, res, next) => {
  try {
    const reservations = await Reservation.find({ customer: req.user._id })
      .populate('table', 'tableNumber capacity location')
      .sort({ reservationDate: -1, timeSlot: -1 });
    for (const r of reservations) {
      if (!r.bookingQrDataUrl) {
        const { qrCodeDataUrl } = await generateBookingQrDataUrl(r.reservationCode);
        r.bookingQrDataUrl = qrCodeDataUrl;
      }
    }
    res.json({ success: true, reservations });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reservations
 * Admin / Waiter endpoint to list all reservations with optional date or status filter.
 */
const getAllReservations = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.date) filter.reservationDate = req.query.date;

    const reservations = await Reservation.find(filter)
      .populate('table', 'tableNumber capacity location status')
      .populate('customer', 'name email phone')
      .sort({ reservationDate: -1, timeSlot: 1 });

    res.json({ success: true, reservations });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/reservations/lookup/:code/cancel
 * Allows guest cancellation by reservation code + phone verification,
 * or logged-in owner/staff cancellation.
 */
const cancelReservation = async (req, res, next) => {
  try {
    const { id } = req.params;
    const reservation = await Reservation.findById(id);

    if (!reservation) {
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }

    // Authorization: staff/admin can cancel any; customer can cancel own; guest can cancel via code + matching phone
    const isStaff = req.user && ['admin', 'waiter'].includes(req.user.role);
    const isOwner =
      req.user && reservation.customer && reservation.customer.toString() === req.user._id.toString();
    const isCodeGuest =
      req.body.reservationCode &&
      req.body.reservationCode.toUpperCase() === reservation.reservationCode &&
      req.body.customerPhone &&
      req.body.customerPhone.trim() === reservation.customerPhone;

    if (!isStaff && !isOwner && !isCodeGuest) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to cancel this reservation.',
      });
    }

    if (['cancelled', 'completed'].includes(reservation.status)) {
      return res.status(400).json({
        success: false,
        message: `Reservation is already ${reservation.status}.`,
      });
    }

    reservation.status = 'cancelled';
    await reservation.save();
    await reservation.populate('table', 'tableNumber capacity location status');
    emitSocketEvent(['role:waiter', 'role:admin'], 'reservation:updated', { reservation });

    res.json({
      success: true,
      message: 'Reservation cancelled successfully.',
      reservation: sanitizePublicReservation(reservation, req.user),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/reservations/:id/status
 * Waiter/Admin updates reservation status (confirmed -> seated / completed / cancelled).
 */
const updateReservationStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const reservation = await Reservation.findById(req.params.id).populate('table');
    if (!reservation) {
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }

    if (status === 'seated' && reservation.table) {
      if (reservation.table.status === 'occupied') {
        return res.status(409).json({
          success: false,
          message: `Table ${reservation.table.tableNumber} is currently occupied by another party.`,
        });
      }
      const updatedTable = await Table.findByIdAndUpdate(
        reservation.table._id,
        { status: 'occupied' },
        { new: true }
      );
      emitSocketEvent(['role:waiter', 'role:admin'], 'table:updated', { table: updatedTable });
    }

    reservation.status = status;
    await reservation.save();

    const populated = await Reservation.findById(reservation._id).populate(
      'table',
      'tableNumber capacity location status'
    );

    res.json({
      success: true,
      message: `Reservation marked as ${status}.`,
      reservation: populated,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAvailability,
  createReservation,
  lookupReservation,
  getMyReservations,
  getAllReservations,
  cancelReservation,
  updateReservationStatus,
};
