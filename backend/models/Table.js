const mongoose = require('mongoose');

const tableSchema = new mongoose.Schema(
  {
    tableNumber: {
      type: String,
      required: [true, 'Table number is required'],
      unique: true,
      trim: true,
    },
    capacity: {
      type: Number,
      required: [true, 'Table capacity is required'],
      min: [1, 'Capacity must be at least 1'],
      max: [24, 'Capacity cannot exceed 24'],
    },
    location: {
      type: String,
      enum: ['indoor', 'outdoor', 'vip'],
      default: 'indoor',
    },
    status: {
      type: String,
      enum: ['available', 'occupied', 'reserved'],
      default: 'available',
      index: true,
    },
    qrIdentifier: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    qrCodeDataUrl: {
      type: String,
      default: '',
    },
    assignedWaiter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    currentOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Table', tableSchema);
