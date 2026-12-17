const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema(
  {
    reservationCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null, // Optional so guests can reserve without an account
      index: true,
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
    },
    customerPhone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    table: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Table',
      required: [true, 'Table selection is required'],
      index: true,
    },
    partySize: {
      type: Number,
      required: [true, 'Party size is required'],
      min: [1, 'Party size must be at least 1'],
    },
    // Stored as YYYY-MM-DD string for clean slot-based overlap checking
    reservationDate: {
      type: String,
      required: [true, 'Reservation date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'],
      index: true,
    },
    // Stored as HH:mm (24-hour format) e.g. "19:30"
    timeSlot: {
      type: String,
      required: [true, 'Time slot is required'],
      match: [/^\d{2}:\d{2}$/, 'Time slot must be in HH:mm format'],
    },
    durationMinutes: {
      type: Number,
      default: 90,
      min: [30, 'Duration must be at least 30 minutes'],
      max: [240, 'Duration cannot exceed 240 minutes'],
    },
    status: {
      type: String,
      enum: ['confirmed', 'seated', 'cancelled', 'completed'],
      default: 'confirmed',
      index: true,
    },
    specialRequests: {
      type: String,
      trim: true,
      default: '',
      maxlength: [300, 'Special requests cannot exceed 300 characters'],
    },
    bookingQrDataUrl: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

reservationSchema.index({ table: 1, reservationDate: 1, status: 1 });

module.exports = mongoose.model('Reservation', reservationSchema);
