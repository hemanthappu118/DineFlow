require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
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

/**
 * Repeatable, non-destructive database seed script for DineFlow.
 * Safe to run multiple times: checks for existing records by unique keys
 * before inserting and never drops existing user or operational data.
 */
const runSeed = async () => {
  if (process.env.NODE_ENV === 'production') {
    console.error('[Seed] Refusing to run development seed script in production mode.');
    process.exit(1);
  }

  await connectDB();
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
    },
    {
      name: 'Rohan Verma (Waiter)',
      email: 'waiter@dineflow.com',
      password: demoPassword,
      role: 'waiter',
      phone: '9876543211',
    },
    {
      name: 'Chef Vikram (Kitchen)',
      email: 'kitchen@dineflow.com',
      password: demoPassword,
      role: 'kitchen',
      phone: '9876543212',
    },
    {
      name: 'Priya Nair (Customer)',
      email: 'customer@dineflow.com',
      password: demoPassword,
      role: 'customer',
      phone: '9876543213',
    },
  ];

  const userMap = {};
  for (const u of demoUsers) {
    let user = await User.findOne({ email: u.email });
    if (!user) {
      user = await User.create(u);
      console.log(`[Seed] Created user: ${u.email} (${u.role})`);
    }
    userMap[u.role] = user;
  }

  // 2. Seed Food Categories
  const categoryData = [
    { name: 'Starters & Appetizers', description: 'Crisp small plates and tandoor starters', displayOrder: 1 },
    { name: 'Main Course', description: 'Signature curries, grills, and chef specials', displayOrder: 2 },
    { name: 'Wood-Fired & Pasta', description: 'Artisanal pizzas and creamy pastas', displayOrder: 3 },
    { name: 'Breads & Rice', description: 'Freshly baked naans and fragrant biryanis', displayOrder: 4 },
    { name: 'Beverages & Desserts', description: 'Craft coolers, brews, and indulgent sweets', displayOrder: 5 },
  ];

  const categoryMap = {};
  for (const cat of categoryData) {
    let existing = await Category.findOne({ name: cat.name });
    if (!existing) {
      existing = await Category.create(cat);
      console.log(`[Seed] Created category: ${cat.name}`);
    }
    categoryMap[cat.name] = existing;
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

  // 4. Seed Menu Items
  const menuData = [
    {
      name: 'Truffle Tomato Bruschetta',
      description: 'Toasted sourdough topped with vine tomatoes, basil, and aged balsamic drizzle.',
      price: 249,
      category: categoryMap['Starters & Appetizers']._id,
      image: '/uploads/seed/bruschetta.svg',
      isVeg: true,
      preparationTime: 10,
      tags: ['starter', 'popular', 'vegetarian'],
    },
    {
      name: 'Charred Paneer Tikka',
      description: 'Cottage cheese marinated in smoked yogurt and spices, roasted in clay tandoor.',
      price: 329,
      category: categoryMap['Starters & Appetizers']._id,
      image: '/uploads/seed/paneer-tikka.svg',
      isVeg: true,
      preparationTime: 15,
      tags: ['tandoor', 'spicy', 'bestseller'],
      ingredients: [{ inventoryItem: invMap['Fresh Paneer']._id, quantityUsed: 0.2 }],
    },
    {
      name: 'Crispy Spiced Calamari',
      description: 'Lightly battered calamari rings served with zesty garlic aioli.',
      price: 399,
      category: categoryMap['Starters & Appetizers']._id,
      image: '/uploads/seed/crispy-calamari.svg',
      isVeg: false,
      preparationTime: 14,
      tags: ['seafood', 'crispy'],
    },
    {
      name: 'Royal Butter Chicken',
      description: 'Slow-simmered tandoori chicken in velvety tomato-fenugreek makhani gravy.',
      price: 449,
      category: categoryMap['Main Course']._id,
      image: '/uploads/seed/butter-chicken.svg',
      isVeg: false,
      preparationTime: 20,
      tags: ['chef-special', 'bestseller'],
      ingredients: [{ inventoryItem: invMap['Chicken Breast']._id, quantityUsed: 0.25 }],
    },
    {
      name: 'Herb-Crusted Salmon Steak',
      description: 'Pan-seared salmon fillet with lemon butter caper sauce and roasted greens.',
      price: 699,
      category: categoryMap['Main Course']._id,
      image: '/uploads/seed/salmon-steak.svg',
      isVeg: false,
      preparationTime: 22,
      tags: ['gourmet', 'high-protein'],
      ingredients: [{ inventoryItem: invMap['Atlantic Salmon']._id, quantityUsed: 0.22 }],
    },
    {
      name: 'Wood-Fired Margherita Pizza',
      description: 'San Marzano tomato base, fresh buffalo mozzarella, and sweet basil leaves.',
      price: 379,
      category: categoryMap['Wood-Fired & Pasta']._id,
      image: '/uploads/seed/margherita-pizza.svg',
      isVeg: true,
      preparationTime: 16,
      tags: ['pizza', 'classic', 'bestseller'],
      ingredients: [{ inventoryItem: invMap['Mozzarella Cheese']._id, quantityUsed: 0.15 }],
    },
    {
      name: 'Wild Mushroom Truffle Alfredo',
      description: 'Fettuccine tossed in parmesan cream, roasted mushrooms, and white truffle oil.',
      price: 429,
      category: categoryMap['Wood-Fired & Pasta']._id,
      image: '/uploads/seed/truffle-pasta.svg',
      isVeg: true,
      preparationTime: 18,
      tags: ['pasta', 'creamy'],
      ingredients: [{ inventoryItem: invMap['Truffle Oil']._id, quantityUsed: 0.02 }],
    },
    {
      name: 'Hyderabadi Dum Biryani',
      description: 'Fragrant saffron basmati rice layered with spiced aromatics and raita.',
      price: 399,
      category: categoryMap['Breads & Rice']._id,
      image: '/uploads/seed/biryani.svg',
      isVeg: false,
      preparationTime: 22,
      tags: ['biryani', 'bestseller'],
      ingredients: [{ inventoryItem: invMap['Basmati Rice']._id, quantityUsed: 0.25 }],
    },
    {
      name: 'Butter Garlic Naan',
      description: 'Fluffy clay-oven flatbread brushed with roasted garlic and salted butter.',
      price: 89,
      category: categoryMap['Breads & Rice']._id,
      image: '/uploads/seed/garlic-naan.svg',
      isVeg: true,
      preparationTime: 8,
      tags: ['bread', 'tandoor'],
    },
    {
      name: 'Saffron Mango Lassi',
      description: 'Chilled Alphonso mango yogurt smoothie infused with cardamom and saffron.',
      price: 159,
      category: categoryMap['Beverages & Desserts']._id,
      image: '/uploads/seed/mango-lassi.svg',
      isVeg: true,
      preparationTime: 5,
      tags: ['drink', 'refreshing'],
      ingredients: [{ inventoryItem: invMap['Alphonso Mango Pulp']._id, quantityUsed: 0.2 }],
    },
    {
      name: 'Smoked Espresso Cold Brew',
      description: 'Slow-steeped Arabica cold brew over crystal ice with orange zest.',
      price: 179,
      category: categoryMap['Beverages & Desserts']._id,
      image: '/uploads/seed/espresso-tonic.svg',
      isVeg: true,
      preparationTime: 5,
      tags: ['coffee', 'cold-brew'],
      ingredients: [{ inventoryItem: invMap['Arabica Coffee Beans']._id, quantityUsed: 0.04 }],
    },
    {
      name: 'Classic Espresso Tiramisu',
      description: 'Mascarpone cream layered over espresso-soaked ladyfingers dusted with cocoa.',
      price: 269,
      category: categoryMap['Beverages & Desserts']._id,
      image: '/uploads/seed/tiramisu.svg',
      isVeg: true,
      preparationTime: 7,
      tags: ['dessert', 'popular'],
    },
    {
      name: 'Molten Choco Lava Cake',
      description: 'Warm dark chocolate cake with a flowing ganache center and vanilla bean scoop.',
      price: 249,
      category: categoryMap['Beverages & Desserts']._id,
      image: '/uploads/seed/lava-cake.svg',
      isVeg: true,
      preparationTime: 12,
      tags: ['dessert', 'chocolate'],
    },
  ];

  const menuMap = {};
  for (const item of menuData) {
    let existing = await MenuItem.findOne({ name: item.name });
    if (!existing) {
      existing = await MenuItem.create(item);
      console.log(`[Seed] Created menu item: ${item.name}`);
    }
    menuMap[item.name] = existing;
  }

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

  // 7. Seed Sample Historical Completed Order + KOT + Bill + Payment (for immediate analytics)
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
      totalAmount: subtotal,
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
