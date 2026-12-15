const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Table = require('../models/Table');
const Reservation = require('../models/Reservation');
const User = require('../models/User');
const Inventory = require('../models/Inventory');

/**
 * Computes real-time operational metrics and sales analytics using MongoDB aggregation pipelines.
 */
const getDashboardAnalytics = async ({ startDate = null, endDate = null } = {}) => {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sevenDaysAgo = new Date(startOfToday);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const thirtyDaysAgo = new Date(startOfToday);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

  // Optional date range filter for custom reporting
  const dateFilter = {};
  if (startDate || endDate) {
    dateFilter.createdAt = {};
    if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      dateFilter.createdAt.$lte = end;
    }
  }

  const [
    revenueSummary,
    todayRevenueAgg,
    weeklyRevenueAgg,
    monthlyRevenueAgg,
    dailySeries,
    monthlySeries,
    paymentMethodBreakdown,
    orderStatsAgg,
    popularItems,
    totalCustomers,
    availableTables,
    totalTables,
    pendingReservations,
    lowStockItems,
  ] = await Promise.all([
    // 1. Total revenue (matching optional date filter)
    Payment.aggregate([
      { $match: { status: 'completed', ...dateFilter } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),

    // 2. Today's revenue
    Payment.aggregate([
      { $match: { status: 'completed', createdAt: { $gte: startOfToday } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),

    // 3. Weekly revenue (last 7 days)
    Payment.aggregate([
      { $match: { status: 'completed', createdAt: { $gte: sevenDaysAgo } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),

    // 4. Monthly revenue (last 30 days)
    Payment.aggregate([
      { $match: { status: 'completed', createdAt: { $gte: thirtyDaysAgo } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),

    // 5. Daily revenue chart series (last 14 days or filtered range)
    Payment.aggregate([
      {
        $match: {
          status: 'completed',
          ...(dateFilter.createdAt
            ? dateFilter
            : { createdAt: { $gte: new Date(startOfToday.getTime() - 13 * 86400000) } }),
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$amount' },
          transactions: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),

    // 6. Monthly revenue breakdown
    Payment.aggregate([
      { $match: { status: 'completed' } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          revenue: { $sum: '$amount' },
          transactions: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 12 },
    ]),

    // 7. Payment method statistics
    Payment.aggregate([
      { $match: { status: 'completed', ...dateFilter } },
      {
        $group: {
          _id: '$method',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),

    // 8. Order status breakdown
    Order.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          value: { $sum: '$totalAmount' },
        },
      },
    ]),

    // 9. Top popular food items
    Order.aggregate([
      { $match: { status: { $ne: 'cancelled' }, ...dateFilter } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.menuItem',
          name: { $first: '$items.name' },
          quantitySold: { $sum: '$items.quantity' },
          revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        },
      },
      { $sort: { quantitySold: -1, revenue: -1 } },
      { $limit: 8 },
    ]),

    // 10. Operational counters
    User.countDocuments({ role: 'customer', isActive: true }),
    Table.countDocuments({ status: 'available' }),
    Table.countDocuments(),
    Reservation.countDocuments({ status: 'confirmed' }),
    Inventory.find({ $expr: { $lte: ['$quantity', '$minThreshold'] } }).select(
      'itemName quantity unit minThreshold category'
    ),
  ]);

  const statusMap = {};
  let totalOrders = 0;
  for (const entry of orderStatsAgg) {
    statusMap[entry._id] = entry.count;
    totalOrders += entry.count;
  }

  const pendingOrders =
    (statusMap.pending || 0) +
    (statusMap.accepted || 0) +
    (statusMap.preparing || 0) +
    (statusMap.ready || 0);

  return {
    summary: {
      totalRevenue: Math.round((revenueSummary[0]?.total || 0) * 100) / 100,
      totalTransactions: revenueSummary[0]?.count || 0,
      todayRevenue: Math.round((todayRevenueAgg[0]?.total || 0) * 100) / 100,
      weeklyRevenue: Math.round((weeklyRevenueAgg[0]?.total || 0) * 100) / 100,
      monthlyRevenue: Math.round((monthlyRevenueAgg[0]?.total || 0) * 100) / 100,
      totalOrders,
      completedOrders: statusMap.completed || 0,
      pendingOrders,
      cancelledOrders: statusMap.cancelled || 0,
      totalCustomers,
      availableTables,
      totalTables,
      pendingReservations,
      lowStockCount: lowStockItems.length,
    },
    orderStatusBreakdown: orderStatsAgg,
    dailyRevenue: dailySeries,
    monthlyRevenue: monthlySeries,
    paymentMethods: paymentMethodBreakdown,
    popularItems,
    lowStockItems,
  };
};

module.exports = {
  getDashboardAnalytics,
};
