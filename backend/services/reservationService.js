const Reservation = require('../models/Reservation');
const Table = require('../models/Table');
const { generateReservationCode } = require('../utils/codeGenerator');
const { generateBookingQrDataUrl } = require('../utils/qrHelper');
const { emitSocketEvent } = require('../sockets');

/**
 * Converts "HH:mm" string into total minutes from midnight.
 */
const parseTimeToMinutes = (timeStr) => {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
};

/**
 * Checks whether a requested table & time window overlaps with any existing
 * active ('confirmed' or 'seated') reservation on the same date.
 */
const findOverlappingReservation = async ({
  tableId,
  reservationDate,
  timeSlot,
  durationMinutes = 90,
  excludeReservationId = null,
}) => {
  const newStart = parseTimeToMinutes(timeSlot);
  const newEnd = newStart + durationMinutes;

  const query = {
    table: tableId,
    reservationDate,
    status: { $in: ['confirmed', 'seated'] },
  };

  if (excludeReservationId) {
    query._id = { $ne: excludeReservationId };
  }

  const existingReservations = await Reservation.find(query);

  for (const existing of existingReservations) {
    const existingStart = parseTimeToMinutes(existing.timeSlot);
    const existingEnd = existingStart + (existing.durationMinutes || 90);

    // Two intervals [a, b) and [c, d) overlap if a < d && c < b
    if (newStart < existingEnd && existingStart < newEnd) {
      return existing;
    }
  }

  return null;
};

/**
 * Creates a validated table reservation in MongoDB.
 */
const createValidatedReservation = async (payload, user = null) => {
  const {
    tableId,
    partySize,
    reservationDate,
    timeSlot,
    durationMinutes = 90,
    customerName,
    customerPhone,
    customerEmail = '',
    specialRequests = '',
  } = payload;

  const todayStr = new Date().toISOString().slice(0, 10);
  if (reservationDate < todayStr) {
    const err = new Error('Reservation date cannot be in the past.');
    err.statusCode = 400;
    throw err;
  }

  const table = await Table.findById(tableId);
  if (!table) {
    const err = new Error('Selected restaurant table was not found.');
    err.statusCode = 404;
    throw err;
  }

  // Business Rule 1: Table capacity check
  if (Number(partySize) > table.capacity) {
    const err = new Error(
      `Table ${table.tableNumber} accommodates up to ${table.capacity} guests, which is smaller than your party of ${partySize}.`
    );
    err.statusCode = 400;
    throw err;
  }

  // Business Rule 2: Prevent overlapping reservations on the same table & date
  const conflict = await findOverlappingReservation({
    tableId: table._id,
    reservationDate,
    timeSlot,
    durationMinutes: Number(durationMinutes),
  });

  if (conflict) {
    const err = new Error(
      `Table ${table.tableNumber} is already reserved around ${conflict.timeSlot} on ${reservationDate}. Please select another time slot or table.`
    );
    err.statusCode = 409;
    throw err;
  }

  // Generate unique reservation code and booking-specific check-in QR
  let reservationCode = generateReservationCode();
  while (await Reservation.exists({ reservationCode })) {
    reservationCode = generateReservationCode();
  }

  const { qrCodeDataUrl: bookingQrDataUrl } = await generateBookingQrDataUrl(reservationCode);

  const reservation = await Reservation.create({
    reservationCode,
    customer: user ? user._id : null,
    customerName: customerName || user?.name,
    customerPhone: customerPhone || user?.phone || '',
    customerEmail: customerEmail || user?.email || '',
    table: table._id,
    partySize: Number(partySize),
    reservationDate,
    timeSlot,
    durationMinutes: Number(durationMinutes),
    specialRequests,
    bookingQrDataUrl,
    status: 'confirmed',
  });

  const populated = await reservation.populate('table', 'tableNumber capacity location status');
  emitSocketEvent(['role:waiter', 'role:admin'], 'reservation:updated', {
    reservation: populated,
  });
  return populated;
};

/**
 * Returns all restaurant tables annotated with availability for a given
 * reservationDate, timeSlot, durationMinutes, and partySize.
 */
const getTablesAvailabilityForSlot = async ({
  reservationDate,
  timeSlot,
  durationMinutes = 90,
  partySize = 2,
}) => {
  const tables = await Table.find().sort({ tableNumber: 1 });
  const results = [];

  for (const table of tables) {
    const fitsPartySize = Number(partySize) <= table.capacity;
    let conflict = null;

    if (reservationDate && timeSlot) {
      conflict = await findOverlappingReservation({
        tableId: table._id,
        reservationDate,
        timeSlot,
        durationMinutes: Number(durationMinutes),
      });
    }

    results.push({
      _id: table._id,
      tableNumber: table.tableNumber,
      capacity: table.capacity,
      location: table.location,
      status: table.status,
      fitsPartySize,
      isReservedForSlot: Boolean(conflict),
      isAvailableForSlot: fitsPartySize && !conflict,
      conflictTimeSlot: conflict ? conflict.timeSlot : null,
    });
  }

  return results;
};

module.exports = {
  parseTimeToMinutes,
  findOverlappingReservation,
  createValidatedReservation,
  getTablesAvailabilityForSlot,
};
