const mongoose = require('mongoose');

const CUISINES = [
  'Indian',
  'Italian',
  'Chinese',
  'Mexican',
  'Japanese',
  'Thai',
  'American',
  'Korean',
];

const menuItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Menu item name is required'],
      trim: true,
      maxlength: [100, 'Item name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    cuisine: {
      type: String,
      enum: CUISINES,
      default: 'Indian',
      index: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
      index: true,
    },
    image: {
      type: String,
      default: '',
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
    isVeg: {
      type: Boolean,
      default: true,
      index: true,
    },
    isPopular: {
      type: Boolean,
      default: false,
      index: true,
    },
    spiceLevel: {
      type: String,
      enum: ['None', 'Mild', 'Medium', 'Spicy'],
      default: 'Medium',
    },
    ingredientsText: {
      type: String,
      trim: true,
      default: '',
    },
    preparationTime: {
      type: Number,
      default: 15,
      min: [1, 'Preparation time must be at least 1 minute'],
    },
    tags: {
      type: [String],
      default: [],
    },
    // Optional link to inventory ingredients for automatic stock usage tracking
    ingredients: [
      {
        inventoryItem: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Inventory',
        },
        quantityUsed: {
          type: Number,
          min: 0,
          default: 0,
        },
      },
    ],
  },
  { timestamps: true }
);

menuItemSchema.index({ name: 'text', description: 'text', tags: 'text', cuisine: 'text' });

module.exports = mongoose.model('MenuItem', menuItemSchema);
