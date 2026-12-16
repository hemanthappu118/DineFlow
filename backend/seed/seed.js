require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');
const Table = require('../models/Table');
const Inventory = require('../models/Inventory');
const Reservation = require('../models/Reservation');
const Order = require('../models/Order');
const KOT = require('../models/KOT');
const Bill = require('../models/Bill');
const Payment = require('../models/Payment');
const { generateTableQrDataUrl } = require('../utils/qrHelper');
const { ensureSeedFoodImages } = require('./generateFoodAssets');
const { CATEGORIES, MENU_ITEMS } = require('./internationalMenuCatalog');

const dishesDir = path.join(__dirname, '../uploads/dishes');
const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/**
 * Repeatable, non-destructive database seed script for DineFlow.
 * Safely upserts all 14 categories, 133 international menu items with realistic INR prices,
 * demo accounts, tables with QR codes, and sample records without deleting user data.
 */
const runSeed = async () => {
  if (process.env.NODE_ENV === 'production') {
    console.error('[Seed] Refusing to run development seed script in production mode.');
    process.exit(1);
  }

  await connectDB({ exitOnFail: true });
  ensureSeedFoodImages();

  const demoPassword = process.env.DEMO_PASSWORD || 'Demo@1234';

  // 1. Seed Demo Accounts (Admin, Waiter, Kitchen, Customer)
  const demoUsers = [
    {
      name: 'Aarav Sharma (Admin)',
      email: 'admin@dineflow.com',
      password: demoPassword,
      role: 'admin',
      phone: '9876543210',
      address: 'DineFlow HQ, MG Road, Bengaluru',
    },
    {
      name: 'Rohan Verma (Waiter)',
      email: 'waiter@dineflow.com',
      password: demoPassword,
      role: 'waiter',
      phone: '9876543211',
      address: 'Indiranagar, Bengaluru',
    },
    {
      name: 'Chef Vikram (Kitchen)',
      email: 'kitchen@dineflow.com',
      password: demoPassword,
      role: 'kitchen',
      phone: '9876543212',
      address: 'Koramangala, Bengaluru',
    },
    {
      name: 'Priya Nair (Customer)',
      email: 'customer@dineflow.com',
      password: demoPassword,
      role: 'customer',
      phone: '9876543213',
      address: '42 Residency Road, Ashok Nagar, Bengaluru 560025',
    },
  ];

  const userMap = {};
  for (const u of demoUsers) {
    let user = await User.findOne({ email: u.email });
    if (!user) {
      user = await User.create(u);
      console.log(`[Seed] Created user: ${u.email} (${u.role})`);
    } else if (!user.address && u.address) {
      user.address = u.address;
      await user.save();
    }
    userMap[u.role] = user;
  }

  // 2. Rename legacy category cleanly before upserting all 14 categories
  const oldBiryani = await Category.findOne({ name: 'Biryani & Rice' });
  const targetRice = await Category.findOne({ name: 'Rice & Biryani' });
  if (oldBiryani && !targetRice) {
    oldBiryani.name = 'Rice & Biryani';
    await oldBiryani.save();
  }

  const categoryMap = {};
  for (const cat of CATEGORIES) {
    let existing = await Category.findOne({ name: cat.name });
    if (!existing) {
      existing = await Category.create({ ...cat, isActive: true });
      console.log(`[Seed] Created category: ${cat.name}`);
    } else {
      existing.displayOrder = cat.displayOrder;
      existing.description = cat.description;
      existing.isActive = true;
      await existing.save();
    }
    categoryMap[cat.name] = existing;
  }

  // Deactivate any leftover merged legacy categories without deleting records
  for (const legacyName of ['Wood-Fired & Pasta', 'Beverages & Desserts', 'Biryani & Rice', 'Starters & Appetizers', 'Breads & Rice']) {
    const legacy = await Category.findOne({ name: legacyName });
    if (legacy) {
      legacy.isActive = false;
      await legacy.save();
    }
  }

  // 3. Seed Inventory Items
  const inventoryData = [
    { itemName: 'Basmati Rice', category: 'Grains', quantity: 45, unit: 'kg', minThreshold: 10, costPerUnit: 110, supplier: 'Golden Harvest' },
    { itemName: 'Fresh Paneer', category: 'Dairy', quantity: 14, unit: 'kg', minThreshold: 5, costPerUnit: 320, supplier: 'Amul Fresh' },
    { itemName: 'Mozzarella Cheese', category: 'Dairy', quantity: 4, unit: 'kg', minThreshold: 6, costPerUnit: 480, supplier: 'Artisan Dairy' },
    { itemName: 'Chicken Breast', category: 'Poultry', quantity: 22, unit: 'kg', minThreshold: 8, costPerUnit: 260, supplier: 'Prime Farms' },
    { itemName: 'Atlantic Salmon', category: 'Seafood', quantity: 6, unit: 'kg', minThreshold: 5, costPerUnit: 1100, supplier: 'Coastal Catch' },
    { itemName: 'Truffle Oil', category: 'Pantry', quantity: 3, unit: 'l', minThreshold: 4, costPerUnit: 1450, supplier: 'Gourmet Imports' },
    { itemName: 'Alphonso Mango Pulp', category: 'Beverages', quantity: 18, unit: 'l', minThreshold: 5, costPerUnit: 190, supplier: 'Ratnagiri Orchards' },
    { itemName: 'Arabica Coffee Beans', category: 'Beverages', quantity: 9, unit: 'kg', minThreshold: 3, costPerUnit: 750, supplier: 'Coorg Roasters' },
  ];

  const invMap = {};
  for (const inv of inventoryData) {
    let existing = await Inventory.findOne({ itemName: inv.itemName });
    if (!existing) {
      existing = await Inventory.create(inv);
      console.log(`[Seed] Created inventory: ${inv.itemName}`);
    }
    invMap[inv.itemName] = existing;
  }

  // 4. Upsert all 133 International Menu Items with updated realistic INR pricing
  // Map a couple of earlier renamed dishes cleanly so we don't leave stale duplicates
  const legacyDishRenames = {
    'Thai Green Curry & Rice': 'Thai Green Curry & Jasmine Rice',
    'Spicy Tom Yum Soup': 'Spicy Tom Yum Prawn Soup',
  };
  for (const [oldName, newName] of Object.entries(legacyDishRenames)) {
    if (oldName === newName) continue;
    const oldDoc = await MenuItem.findOne({ name: oldName });
    const newDoc = await MenuItem.findOne({ name: newName });
    if (oldDoc && !newDoc) {
      oldDoc.name = newName;
      await oldDoc.save();
    } else if (oldDoc && newDoc) {
      const referenced = await Order.countDocuments({ 'items.menuItem': oldDoc._id });
      if (referenced === 0) {
        await oldDoc.deleteOne();
      }
    }
  }

  const menuMap = {};
  let createdCount = 0;
  let updatedCount = 0;

  for (const item of MENU_ITEMS) {
    const slugFile = `${slugify(item.name)}.jpg`;
    const hasLocalPhoto = fs.existsSync(path.join(dishesDir, slugFile));
    const localPhotoUrl = hasLocalPhoto ? `/uploads/dishes/${slugFile}` : '';

    const categoryDoc = categoryMap[item.categoryName];
    if (!categoryDoc) {
      throw new Error(`Missing category "${item.categoryName}" for dish "${item.name}"`);
    }

    let existing = await MenuItem.findOne({ name: item.name });
    if (!existing) {
      existing = await MenuItem.create({
        name: item.name,
        description: item.description,
        price: item.price,
        cuisine: item.cuisine,
        category: categoryDoc._id,
        image: localPhotoUrl,
        isAvailable: true,
        isVeg: item.isVeg,
        isPopular: Boolean(item.isPopular),
        spiceLevel: item.spiceLevel || 'Medium',
        ingredientsText: item.ingredientsText || '',
        preparationTime: item.preparationTime || 15,
        tags: item.tags || [],
      });
      createdCount++;
    } else {
      let changed = false;
      if (existing.price !== item.price) {
        existing.price = item.price;
        changed = true;
      }
      if (existing.category.toString() !== categoryDoc._id.toString()) {
        existing.category = categoryDoc._id;
        changed = true;
      }
      if (existing.cuisine !== item.cuisine) {
        existing.cuisine = item.cuisine;
        changed = true;
      }
      if (!existing.ingredientsText && item.ingredientsText) {
        existing.ingredientsText = item.ingredientsText;
        changed = true;
      }
      if (existing.isPopular !== Boolean(item.isPopular)) {
        existing.isPopular = Boolean(item.isPopular);
        changed = true;
      }
      if (existing.spiceLevel !== (item.spiceLevel || 'Medium')) {
        existing.spiceLevel = item.spiceLevel || 'Medium';
        changed = true;
      }
      if (hasLocalPhoto && existing.image !== localPhotoUrl) {
        existing.image = localPhotoUrl;
        changed = true;
      }
      if (changed) {
        await existing.save();
        updatedCount++;
      }
    }
    menuMap[item.name] = existing;
  }
  console.log(`[Seed] Menu sync complete -> Created: ${createdCount}, Updated: ${updatedCount}, Total catalog: ${MENU_ITEMS.length}`);

  // 5. Seed Restaurant Tables with QR Codes
  const tableData = [
    { tableNumber: 'T-01', capacity: 2, location: 'indoor', qrIdentifier: 'TBL-T01-QR' },
    { tableNumber: 'T-02', capacity: 4, location: 'indoor', qrIdentifier: 'TBL-T02-QR' },
    { tableNumber: 'T-03', capacity: 4, location: 'indoor', qrIdentifier: 'TBL-T03-QR' },
    { tableNumber: 'T-04', capacity: 6, location: 'indoor', qrIdentifier: 'TBL-T04-QR' },
    { tableNumber: 'T-05', capacity: 4, location: 'outdoor', qrIdentifier: 'TBL-T05-QR' },
    { tableNumber: 'T-06', capacity: 6, location: 'outdoor', qrIdentifier: 'TBL-T06-QR' },
    { tableNumber: 'VIP-01', capacity: 8, location: 'vip', qrIdentifier: 'TBL-VIP01-QR' },
    { tableNumber: 'VIP-02', capacity: 10, location: 'vip', qrIdentifier: 'TBL-VIP02-QR' },
  ];

  const tableMap = {};
  for (const t of tableData) {
    let existing = await Table.findOne({ tableNumber: t.tableNumber });
    if (!existing) {
      const { qrCodeDataUrl } = await generateTableQrDataUrl(t.qrIdentifier);
      existing = await Table.create({
        ...t,
        qrCodeDataUrl,
        assignedWaiter: userMap.waiter._id,
      });
      console.log(`[Seed] Created table: ${t.tableNumber}`);
    }
    tableMap[t.tableNumber] = existing;
  }

  // 6. Seed Sample Reservation (if none exist)
  const existingResCount = await Reservation.countDocuments();
  if (existingResCount === 0) {
    const todayStr = new Date().toISOString().slice(0, 10);
    await Reservation.create({
      reservationCode: 'RES-DEMO01',
      customer: userMap.customer._id,
      customerName: userMap.customer.name,
      customerPhone: userMap.customer.phone,
      customerEmail: userMap.customer.email,
      table: tableMap['T-04']._id,
      partySize: 4,
      reservationDate: todayStr,
      timeSlot: '19:30',
      durationMinutes: 90,
      status: 'confirmed',
      specialRequests: 'Window seating if possible',
    });
    console.log('[Seed] Created sample reservation: RES-DEMO01');
  }

  // 7. Seed Sample Historical Completed Order + KOT + Bill + Payment (if none exist)
  const existingOrderCount = await Order.countDocuments();
  if (existingOrderCount === 0) {
    const butterChicken = menuMap['Royal Butter Chicken'];
    const garlicNaan = menuMap['Butter Garlic Naan'];
    const mangoLassi = menuMap['Saffron Mango Lassi'];

    const sampleItems = [
      { menuItem: butterChicken._id, name: butterChicken.name, price: butterChicken.price, quantity: 2, specialInstructions: 'Medium spice' },
      { menuItem: garlicNaan._id, name: garlicNaan.name, price: garlicNaan.price, quantity: 3, specialInstructions: '' },
      { menuItem: mangoLassi._id, name: mangoLassi.name, price: mangoLassi.price, quantity: 2, specialInstructions: 'Less ice' },
    ];
    const subtotal = sampleItems.reduce((s, i) => s + i.price * i.quantity, 0);

    const sampleOrder = await Order.create({
      orderNumber: 'ORD-DEMO01',
      table: tableMap['T-02']._id,
      tableNumber: 'T-02',
      customer: userMap.customer._id,
      guestName: userMap.customer.name,
      guestPhone: userMap.customer.phone,
      waiter: userMap.waiter._id,
      items: sampleItems,
      orderType: 'dine-in',
      status: 'completed',
      subtotal,
      taxRate: 5,
      taxAmount: Math.round(subtotal * 0.05 * 100) / 100,
      serviceChargeRate: 5,
      serviceChargeAmount: Math.round(subtotal * 0.05 * 100) / 100,
      discountAmount: 0,
      totalAmount: Math.round(subtotal * 1.1 * 100) / 100,
      paymentMethod: 'upi',
      paymentStatus: 'paid',
      notes: 'Seeded historical order',
    });

    await KOT.create({
      kotNumber: 'KOT-DEMO01',
      order: sampleOrder._id,
      orderNumber: sampleOrder.orderNumber,
      table: tableMap['T-02']._id,
      tableNumber: 'T-02',
      items: sampleItems.map(({ menuItem, name, quantity, specialInstructions }) => ({
        menuItem,
        name,
        quantity,
        specialInstructions,
      })),
      status: 'served',
      preparedBy: userMap.kitchen._id,
      servedAt: new Date(),
    });

    const taxAmount = Math.round(subtotal * 0.05 * 100) / 100;
    const serviceChargeAmount = Math.round(subtotal * 0.05 * 100) / 100;
    const finalAmount = Math.round((subtotal + taxAmount + serviceChargeAmount) * 100) / 100;

    const sampleBill = await Bill.create({
      billNumber: 'BILL-DEMO01',
      order: sampleOrder._id,
      table: tableMap['T-02']._id,
      tableNumber: 'T-02',
      customer: userMap.customer._id,
      customerName: userMap.customer.name,
      itemsSnapshot: sampleItems.map((i) => ({
        name: i.name,
        price: i.price,
        quantity: i.quantity,
        lineTotal: i.price * i.quantity,
      })),
      subtotal,
      taxRate: 5,
      taxAmount,
      serviceChargeRate: 5,
      serviceChargeAmount,
      discountType: 'none',
      discountValue: 0,
      discountAmount: 0,
      finalAmount,
      paymentStatus: 'paid',
      generatedBy: userMap.waiter._id,
    });

    await Payment.create({
      paymentNumber: 'PAY-DEMO01',
      bill: sampleBill._id,
      order: sampleOrder._id,
      amount: finalAmount,
      method: 'upi',
      transactionRef: 'SIM-UPI-DEMO01',
      status: 'completed',
      isSimulated: true,
      notes: 'Seeded sample UPI payment',
      recordedBy: userMap.waiter._id,
    });

    console.log('[Seed] Created sample completed order, KOT, bill, and simulated payment.');
  }

  console.log('[Seed] DineFlow seed finished safely.');
  await mongoose.connection.close();
};

runSeed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
