const User = require('../models/User');
const Inventory = require('../models/Inventory');
const { getDashboardAnalytics } = require('../services/analyticsService');

// ==================== USER / STAFF MANAGEMENT ====================

const getUsers = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.role && req.query.role !== 'all') {
      filter.role = req.query.role;
    }
    const users = await User.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, users });
  } catch (error) {
    next(error);
  }
};

const createStaffUser = async (req, res, next) => {
  try {
    const { name, email, password, role, phone = '' } = req.body;

    if (!['waiter', 'kitchen', 'admin', 'customer'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid user role.' });
    }

    const user = await User.create({ name, email, password, role, phone });
    res.status(201).json({
      success: true,
      message: `${role} account created for ${user.name}.`,
      user: {
        id: user._id,
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const allowedFields = {};
    if (req.body.name !== undefined) allowedFields.name = req.body.name;
    if (req.body.phone !== undefined) allowedFields.phone = req.body.phone;
    if (req.body.role !== undefined) allowedFields.role = req.body.role;
    if (req.body.isActive !== undefined) allowedFields.isActive = req.body.isActive;

    const user = await User.findByIdAndUpdate(req.params.id, allowedFields, {
      new: true,
      runValidators: true,
    });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.json({ success: true, message: 'User updated successfully.', user });
  } catch (error) {
    next(error);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own administrator account.',
      });
    }

    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    res.json({ success: true, message: 'User removed successfully.' });
  } catch (error) {
    next(error);
  }
};

// ==================== INVENTORY MANAGEMENT ====================

const getInventory = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.lowStockOnly === 'true') {
      filter.$expr = { $lte: ['$quantity', '$minThreshold'] };
    }
    const items = await Inventory.find(filter).sort({ itemName: 1 });
    res.json({ success: true, items });
  } catch (error) {
    next(error);
  }
};

const createInventoryItem = async (req, res, next) => {
  try {
    const { itemName, category, quantity, unit, minThreshold, costPerUnit, supplier } = req.body;
    if (Number(quantity) < 0 || Number(minThreshold) < 0) {
      return res.status(400).json({
        success: false,
        message: 'Stock quantity and threshold cannot be negative.',
      });
    }

    const item = await Inventory.create({
      itemName,
      category,
      quantity: Number(quantity),
      unit,
      minThreshold: Number(minThreshold ?? 5),
      costPerUnit: Number(costPerUnit ?? 0),
      supplier,
      lastRestocked: new Date(),
    });

    res.status(201).json({
      success: true,
      message: 'Inventory item added.',
      item,
    });
  } catch (error) {
    next(error);
  }
};

const updateInventoryItem = async (req, res, next) => {
  try {
    const updates = { ...req.body };
    if (updates.quantity !== undefined && Number(updates.quantity) < 0) {
      return res.status(400).json({
        success: false,
        message: 'Inventory quantity cannot be negative.',
      });
    }
    if (updates.minThreshold !== undefined && Number(updates.minThreshold) < 0) {
      return res.status(400).json({
        success: false,
        message: 'Minimum threshold cannot be negative.',
      });
    }
    if (updates.quantity !== undefined) {
      updates.lastRestocked = new Date();
    }

    const item = await Inventory.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!item) {
      return res.status(404).json({ success: false, message: 'Inventory item not found.' });
    }

    res.json({ success: true, message: 'Inventory updated.', item });
  } catch (error) {
    next(error);
  }
};

const deleteInventoryItem = async (req, res, next) => {
  try {
    const item = await Inventory.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Inventory item not found.' });
    }
    res.json({ success: true, message: 'Inventory item deleted.' });
  } catch (error) {
    next(error);
  }
};

// ==================== ANALYTICS & REPORTS ====================

const getAnalytics = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const analytics = await getDashboardAnalytics({ startDate, endDate });
    res.json({ success: true, analytics });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  createStaffUser,
  updateUser,
  deleteUser,
  getInventory,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  getAnalytics,
};
