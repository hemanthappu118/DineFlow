const Table = require('../models/Table');
const { generateQrIdentifier } = require('../utils/codeGenerator');
const {
  generateTableQrDataUrl,
  generateReservationQrDataUrl,
} = require('../utils/qrHelper');
const { resolveQrBaseUrl, getLanClientUrl } = require('../utils/networkHelper');
const { emitSocketEvent } = require('../sockets');

/**
 * GET /api/tables/qr-reservation
 * Generates/returns the restaurant's dedicated Table Reservation QR code.
 */
const getReservationQr = async (req, res, next) => {
  try {
    const qrData = await generateReservationQrDataUrl(req.query.baseUrl);
    res.json({ success: true, ...qrData });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/tables
 * Lists all restaurant tables with assigned waiter and active order info.
 */
const getTables = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.location) filter.location = req.query.location;

    const tables = await Table.find(filter)
      .populate('assignedWaiter', 'name email')
      .populate('currentOrder', 'orderNumber status totalAmount')
      .sort({ tableNumber: 1 });

    res.json({ success: true, tables });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/tables/qr/:qrIdentifier
 * Public endpoint used when a customer scans a table QR code.
 * Validates that the table QR identifier exists in MongoDB.
 */
const getTableByQr = async (req, res, next) => {
  try {
    const table = await Table.findOne({ qrIdentifier: req.params.qrIdentifier }).select(
      '_id tableNumber capacity location status qrIdentifier'
    );
    if (!table) {
      return res.status(404).json({
        success: false,
        message: 'Invalid or unrecognized table QR code.',
      });
    }

    res.json({ success: true, table });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/tables
 * Admin creates a new table and automatically generates its unique QR code.
 */
const createTable = async (req, res, next) => {
  try {
    const { tableNumber, capacity, location = 'indoor', assignedWaiter = null } = req.body;

    const qrIdentifier = generateQrIdentifier(tableNumber);
    const { menuUrl, qrCodeDataUrl } = await generateTableQrDataUrl(qrIdentifier);

    const table = await Table.create({
      tableNumber: String(tableNumber).trim(),
      capacity: Number(capacity),
      location,
      qrIdentifier,
      qrCodeDataUrl,
      assignedWaiter: assignedWaiter || null,
    });

    emitSocketEvent(['role:waiter', 'role:admin'], 'table:updated', { table });

    res.status(201).json({
      success: true,
      message: 'Table and QR code created successfully.',
      table,
      menuUrl,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/tables/:id
 * Admin updates table metadata (capacity, location, assignedWaiter, etc.).
 */
const updateTable = async (req, res, next) => {
  try {
    const table = await Table.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    })
      .populate('assignedWaiter', 'name email')
      .populate('currentOrder', 'orderNumber status totalAmount');

    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found.' });
    }

    emitSocketEvent(['role:waiter', 'role:admin', `table:${table._id}`], 'table:updated', {
      table,
    });

    res.json({ success: true, message: 'Table updated successfully.', table });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/tables/:id/status
 * Waiter/Admin updates table status (e.g. seating walk-in guests or freeing a table).
 * Prevents duplicate active seating on an already occupied table.
 */
const updateTableStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const table = await Table.findById(req.params.id);
    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found.' });
    }

    if (status === 'occupied' && table.status === 'occupied' && req.body.action === 'seat') {
      return res.status(409).json({
        success: false,
        message: `Table ${table.tableNumber} is already occupied.`,
      });
    }

    table.status = status;
    if (status === 'available') {
      table.currentOrder = null;
    }
    await table.save();

    const populated = await Table.findById(table._id)
      .populate('assignedWaiter', 'name email')
      .populate('currentOrder', 'orderNumber status totalAmount');

    emitSocketEvent(['role:waiter', 'role:admin', `table:${table._id}`], 'table:updated', {
      table: populated,
    });

    res.json({
      success: true,
      message: `Table ${table.tableNumber} marked as ${status}.`,
      table: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/tables/:id/regenerate-qr
 * Admin regenerates a table's QR identifier and PNG data URL.
 */
const regenerateTableQr = async (req, res, next) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found.' });
    }

    const qrIdentifier = generateQrIdentifier(table.tableNumber);
    const { menuUrl, qrCodeDataUrl } = await generateTableQrDataUrl(qrIdentifier);

    table.qrIdentifier = qrIdentifier;
    table.qrCodeDataUrl = qrCodeDataUrl;
    await table.save();

    res.json({
      success: true,
      message: 'QR code regenerated successfully.',
      table,
      menuUrl,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/tables/sync-qr-urls
 * Admin refreshes all table QR PNGs so they encode the active LAN or public frontend URL
 * while preserving each table's unique qrIdentifier.
 */
const syncAllQrUrls = async (req, res, next) => {
  try {
    const targetBaseUrl = resolveQrBaseUrl(req.body?.baseUrl);
    const tables = await Table.find().sort({ tableNumber: 1 });

    for (const table of tables) {
      const { qrCodeDataUrl } = await generateTableQrDataUrl(table.qrIdentifier, targetBaseUrl);
      table.qrCodeDataUrl = qrCodeDataUrl;
      await table.save();
    }

    const populated = await Table.find()
      .populate('assignedWaiter', 'name email')
      .populate('currentOrder', 'orderNumber status totalAmount')
      .sort({ tableNumber: 1 });

    res.json({
      success: true,
      message: `Synced ${populated.length} table QR codes to ${targetBaseUrl}.`,
      qrBaseUrl: targetBaseUrl,
      lanUrl: getLanClientUrl(),
      updatedCount: populated.length,
      tables: populated,
    });
  } catch (error) {
    next(error);
  }
};

const deleteTable = async (req, res, next) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found.' });
    }
    if (table.status === 'occupied') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete an occupied table. Close the dining session first.',
      });
    }
    await table.deleteOne();
    res.json({ success: true, message: 'Table deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTables,
  getTableByQr,
  getReservationQr,
  createTable,
  updateTable,
  updateTableStatus,
  regenerateTableQr,
  syncAllQrUrls,
  deleteTable,
};
