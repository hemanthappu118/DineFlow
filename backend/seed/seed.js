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

const wmPhoto = (fileName) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileName)}?width=720`;

/**
 * Repeatable, non-destructive database seed script for DineFlow.
 * Safe to run multiple times: checks for existing records before inserting,
 * upgrades legacy placeholder seed items cleanly without deleting user data.
 */
const runSeed = async () => {
  if (process.env.NODE_ENV === 'production') {
    console.error('[Seed] Refusing to run development seed script in production mode.');
    process.exit(1);
  }

  await connectDB({ exitOnFail: true });
  // Keep local fallback SVG asset available in /uploads/seed/fallback.svg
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

  // 2. Seed All 11 Food Categories (safely rename legacy Milestone-1 names if present)
  const legacyRenames = [
    { from: 'Starters & Appetizers', to: 'Starters' },
    { from: 'Breads & Rice', to: 'Biryani & Rice' },
  ];
  for (const r of legacyRenames) {
    const oldCat = await Category.findOne({ name: r.from });
    const targetCat = await Category.findOne({ name: r.to });
    if (oldCat && !targetCat) {
      oldCat.name = r.to;
      await oldCat.save();
    }
  }

  const categoryData = [
    { name: 'Starters', description: 'Crisp appetizers, tandoor bites, and global small plates', displayOrder: 1 },
    { name: 'Main Course', description: 'Signature curries, grills, and hearty international mains', displayOrder: 2 },
    { name: 'Biryani & Rice', description: 'Fragrant dum biryanis, wok-fried rice, and rice bowls', displayOrder: 3 },
    { name: 'Pizza', description: 'Hand-stretched stone-baked artisan pizzas', displayOrder: 4 },
    { name: 'Pasta', description: 'Classic Italian sauces tossed with fresh pasta', displayOrder: 5 },
    { name: 'Burgers & Sandwiches', description: 'Gourmet burgers, quesadillas, and toasted club sandwiches', displayOrder: 6 },
    { name: 'Noodles', description: 'Wok-tossed noodles, ramen, and street-style pad thai', displayOrder: 7 },
    { name: 'Soups', description: 'Warm broths and comforting international soups', displayOrder: 8 },
    { name: 'Salads', description: 'Crisp garden greens, dressings, and fresh bowls', displayOrder: 9 },
    { name: 'Desserts', description: 'Traditional Indian sweets and decadent baked classics', displayOrder: 10 },
    { name: 'Beverages', description: 'Craft coolers, lassis, teas, and specialty brews', displayOrder: 11 },
  ];

  const categoryMap = {};
  for (const cat of categoryData) {
    let existing = await Category.findOne({ name: cat.name });
    if (!existing) {
      existing = await Category.create(cat);
      console.log(`[Seed] Created category: ${cat.name}`);
    } else {
      existing.displayOrder = cat.displayOrder;
      existing.description = cat.description;
      await existing.save();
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

  // 4. Seed 36 International Menu Items across 8 Cuisines & 11 Categories with Realistic ₹ Pricing & Unique Verified Photos
  const menuData = [
    // INDIAN
    {
      name: 'Charred Paneer Tikka',
      cuisine: 'Indian',
      category: categoryMap['Starters']._id,
      price: 249,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'Medium',
      preparationTime: 15,
      description: 'Cottage cheese marinated in yogurt, Kashmiri chili, and roasted in a clay tandoor.',
      image: wmPhoto('Paneer_tikka_.jpg'),
      tags: ['tandoor', 'paneer', 'bestseller'],
      ingredients: [{ inventoryItem: invMap['Fresh Paneer']._id, quantityUsed: 0.2 }],
    },
    {
      name: 'Crispy Punjabi Samosa',
      cuisine: 'Indian',
      category: categoryMap['Starters']._id,
      price: 119,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Medium',
      preparationTime: 10,
      description: 'Golden pastry pockets stuffed with spiced potatoes, green peas, and mint chutney.',
      image: wmPhoto('Samosa_1.jpg'),
      tags: ['street-food', 'crispy', 'snack'],
    },
    {
      name: 'Royal Butter Chicken',
      cuisine: 'Indian',
      category: categoryMap['Main Course']._id,
      price: 329,
      isVeg: false,
      isPopular: true,
      spiceLevel: 'Mild',
      preparationTime: 20,
      description: 'Tender tandoori chicken simmered in rich tomato, butter, and kasuri methi gravy.',
      image: wmPhoto('Butter_Chicken.jpg'),
      tags: ['curry', 'chef-special', 'bestseller'],
      ingredients: [{ inventoryItem: invMap['Chicken Breast']._id, quantityUsed: 0.25 }],
    },
    {
      name: 'Classic Masala Dosa',
      cuisine: 'Indian',
      category: categoryMap['Main Course']._id,
      price: 169,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'Medium',
      preparationTime: 12,
      description: 'Crisp fermented rice crepe filled with tempered potato masala, sambar, and coconut chutney.',
      image: wmPhoto('Masala_dosa.jpg'),
      tags: ['south-indian', 'crispy', 'breakfast'],
    },
    {
      name: 'Butter Garlic Naan',
      cuisine: 'Indian',
      category: categoryMap['Main Course']._id,
      price: 79,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'None',
      preparationTime: 8,
      description: 'Fluffy tandoor-baked flatbread brushed with roasted garlic and salted butter.',
      image: wmPhoto('Garlic_Naan.JPG'),
      tags: ['bread', 'tandoor'],
    },
    {
      name: 'Hyderabadi Dum Biryani',
      cuisine: 'Indian',
      category: categoryMap['Biryani & Rice']._id,
      price: 299,
      isVeg: false,
      isPopular: true,
      spiceLevel: 'Spicy',
      preparationTime: 22,
      description: 'Long-grain saffron basmati rice slow-cooked with spiced chicken, caramelized onions, and raita.',
      image: wmPhoto('Hyderabadi_Biryani.jpg'),
      tags: ['biryani', 'dum', 'bestseller'],
      ingredients: [{ inventoryItem: invMap['Basmati Rice']._id, quantityUsed: 0.25 }],
    },
    {
      name: 'Saffron Mango Lassi',
      cuisine: 'Indian',
      category: categoryMap['Beverages']._id,
      price: 119,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'None',
      preparationTime: 5,
      description: 'Chilled Alphonso mango yogurt smoothie topped with saffron strands and crushed pistachios.',
      image: wmPhoto('Mango_Lassi_.jpg'),
      tags: ['drink', 'mango', 'refreshing'],
      ingredients: [{ inventoryItem: invMap['Alphonso Mango Pulp']._id, quantityUsed: 0.2 }],
    },
    {
      name: 'Spiced Masala Chai',
      cuisine: 'Indian',
      category: categoryMap['Beverages']._id,
      price: 79,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'None',
      preparationTime: 6,
      description: 'Assam black tea brewed with crushed cardamom, fresh ginger, and cinnamon.',
      image: wmPhoto('Masala_Chai.JPG'),
      tags: ['tea', 'hot', 'indian'],
    },
    {
      name: 'Warm Gulab Jamun',
      cuisine: 'Indian',
      category: categoryMap['Desserts']._id,
      price: 119,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'None',
      preparationTime: 8,
      description: 'Soft khoya dumplings soaked in warm cardamom and rosewater sugar syrup.',
      image: wmPhoto('1_Gulab_Jamun_Mithai_Sweets_of_India.jpg'),
      tags: ['sweet', 'dessert', 'traditional'],
    },

    // ITALIAN
    {
      name: 'Crispy Spiced Calamari',
      cuisine: 'Italian',
      category: categoryMap['Starters']._id,
      price: 289,
      isVeg: false,
      isPopular: false,
      spiceLevel: 'Medium',
      preparationTime: 14,
      description: 'Lightly battered calamari rings served crisp with zesty garlic lemon aioli.',
      image: wmPhoto('Fried_calamari.jpg'),
      tags: ['seafood', 'crispy', 'calamari'],
    },
    {
      name: 'Tomato Basil Bruschetta',
      cuisine: 'Italian',
      category: categoryMap['Starters']._id,
      price: 199,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'None',
      preparationTime: 10,
      description: 'Grilled sourdough slices topped with marinated vine tomatoes, basil, and extra-virgin olive oil.',
      image: wmPhoto('Tomato_and_basil_bruschetta_(4925749658).jpg'),
      tags: ['antipasti', 'garlic-bread', 'starter'],
    },
    {
      name: 'Wood-Fired Margherita Pizza',
      cuisine: 'Italian',
      category: categoryMap['Pizza']._id,
      price: 279,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'None',
      preparationTime: 16,
      description: 'Thin Neapolitan crust with San Marzano tomato sauce, fresh mozzarella, and sweet basil.',
      image: wmPhoto('Pizza_Margherita_().JPG'),
      tags: ['pizza', 'cheese', 'bestseller'],
      ingredients: [{ inventoryItem: invMap['Mozzarella Cheese']._id, quantityUsed: 0.15 }],
    },
    {
      name: 'Smoked Pepperoni Pizza',
      cuisine: 'Italian',
      category: categoryMap['Pizza']._id,
      price: 349,
      isVeg: false,
      isPopular: true,
      spiceLevel: 'Medium',
      preparationTime: 18,
      description: 'Stone-baked pizza loaded with spiced pepperoni slices, melted mozzarella, and oregano.',
      image: wmPhoto('Pepperoni_pizza_with_basil.jpg'),
      tags: ['pizza', 'pepperoni'],
    },
    {
      name: 'Creamy Mushroom Alfredo',
      cuisine: 'Italian',
      category: categoryMap['Pasta']._id,
      price: 289,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'None',
      preparationTime: 16,
      description: 'Fettuccine ribbons tossed in parmesan garlic cream sauce with sautéed mushrooms.',
      image: wmPhoto('Fettuccine_Alfredo_originals.jpg'),
      tags: ['pasta', 'creamy', 'white-sauce'],
      ingredients: [{ inventoryItem: invMap['Truffle Oil']._id, quantityUsed: 0.02 }],
    },
    {
      name: 'Spicy Penne Arrabbiata',
      cuisine: 'Italian',
      category: categoryMap['Pasta']._id,
      price: 259,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Spicy',
      preparationTime: 15,
      description: 'Al dente penne pasta in fiery garlic-chili plum tomato sauce finished with olive oil.',
      image: wmPhoto('Penne_Arrabbiata.jpg'),
      tags: ['pasta', 'red-sauce', 'spicy'],
    },
    {
      name: 'Classic Minestrone Soup',
      cuisine: 'Italian',
      category: categoryMap['Soups']._id,
      price: 159,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Mild',
      preparationTime: 12,
      description: 'Hearty Italian tomato-herb broth simmered with seasonal vegetables, beans, and pasta.',
      image: wmPhoto('Minestrone_soup_(2).jpg'),
      tags: ['soup', 'healthy', 'warm'],
    },
    {
      name: 'Mediterranean Greek Salad',
      cuisine: 'Italian',
      category: categoryMap['Salads']._id,
      price: 219,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'None',
      preparationTime: 10,
      description: 'Crisp cucumbers, tomatoes, Kalamata olives, and feta cubes dressed in lemon herb vinaigrette.',
      image: wmPhoto('Greek_Salad.jpg'),
      tags: ['salad', 'feta', 'healthy'],
    },
    {
      name: 'Classic Espresso Tiramisu',
      cuisine: 'Italian',
      category: categoryMap['Desserts']._id,
      price: 199,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'None',
      preparationTime: 7,
      description: 'Whipped mascarpone cream layered over espresso-soaked ladyfingers dusted with cocoa.',
      image: wmPhoto('Classic_Italian_Tiramisu-3_(29989504485).jpg'),
      tags: ['dessert', 'coffee', 'italian'],
    },

    // CHINESE
    {
      name: 'Crispy Veg Spring Rolls',
      cuisine: 'Chinese',
      category: categoryMap['Starters']._id,
      price: 179,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Mild',
      preparationTime: 12,
      description: 'Crunchy golden rolls filled with shredded cabbage, carrots, glass noodles, and sweet chili dip.',
      image: wmPhoto('Spring_Rolls_(3357696061).jpg'),
      tags: ['crispy', 'starter', 'chinese'],
    },
    {
      name: 'Crispy Gobi Manchurian',
      cuisine: 'Chinese',
      category: categoryMap['Starters']._id,
      price: 199,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'Spicy',
      preparationTime: 14,
      description: 'Crispy cauliflower florets tossed in tangy soy-garlic-ginger Indo-Chinese glaze.',
      image: wmPhoto('Gobi_Manchurian.jpg'),
      tags: ['indo-chinese', 'spicy', 'bestseller'],
    },
    {
      name: 'Kung Pao Chicken',
      cuisine: 'Chinese',
      category: categoryMap['Main Course']._id,
      price: 299,
      isVeg: false,
      isPopular: true,
      spiceLevel: 'Spicy',
      preparationTime: 18,
      description: 'Wok-seared chicken diced with roasted peanuts, bell peppers, and Sichuan chili sauce.',
      image: wmPhoto('Kung_Pao_Chicken,_Ji_Bai_He,_Paris_001.jpg'),
      tags: ['wok', 'peanuts', 'spicy'],
    },
    {
      name: 'Wok-Tossed Hakka Noodles',
      cuisine: 'Chinese',
      category: categoryMap['Noodles']._id,
      price: 199,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'Medium',
      preparationTime: 14,
      description: 'Smoky street-style noodles stir-fried with julienned veggies, scallions, and light soy.',
      image: wmPhoto('Hakka_Noodles.JPG'),
      tags: ['noodles', 'wok', 'popular'],
    },
    {
      name: 'Burnt Garlic Fried Rice',
      cuisine: 'Chinese',
      category: categoryMap['Biryani & Rice']._id,
      price: 189,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Mild',
      preparationTime: 14,
      description: 'Fragrant wok-tossed rice infused with crispy golden garlic, sweet corn, and spring onions.',
      image: wmPhoto('Fried_rice_(Unsplash).jpg'),
      tags: ['rice', 'garlic', 'wok'],
    },
    {
      name: 'Hot & Sour Veg Soup',
      cuisine: 'Chinese',
      category: categoryMap['Soups']._id,
      price: 139,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Spicy',
      preparationTime: 10,
      description: 'Peppery soy-vinegar broth loaded with mushrooms, bamboo shoots, tofu, and scallions.',
      image: wmPhoto('AmericanChineseHotsourSoup.jpg'),
      tags: ['soup', 'spicy', 'starter'],
    },

    // MEXICAN
    {
      name: 'Street-Style Fiesta Tacos',
      cuisine: 'Mexican',
      category: categoryMap['Starters']._id,
      price: 249,
      isVeg: false,
      isPopular: true,
      spiceLevel: 'Medium',
      preparationTime: 14,
      description: 'Soft warm corn tortillas filled with grilled spiced meat, cilantro, lime, and salsa.',
      image: wmPhoto('Tacos_al_pastor.jpg'),
      tags: ['tacos', 'mexican', 'popular'],
    },
    {
      name: 'Loaded Salsa Cheese Nachos',
      cuisine: 'Mexican',
      category: categoryMap['Starters']._id,
      price: 219,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Medium',
      preparationTime: 10,
      description: 'Crisp corn tortilla chips layered with melted cheddar queso, jalapenos, and fresh salsa.',
      image: wmPhoto('Nachos-cheese.jpg'),
      tags: ['nachos', 'cheese', 'sharing'],
    },
    {
      name: 'Cheesy Bean Quesadilla',
      cuisine: 'Mexican',
      category: categoryMap['Burgers & Sandwiches']._id,
      price: 229,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Mild',
      preparationTime: 12,
      description: 'Toasted flour tortilla stuffed with spiced black beans, sweet corn, and molten cheese.',
      image: wmPhoto('Quesadilla.jpg'),
      tags: ['quesadilla', 'cheese', 'grill'],
    },
    {
      name: 'Loaded Mexican Burrito',
      cuisine: 'Mexican',
      category: categoryMap['Main Course']._id,
      price: 269,
      isVeg: false,
      isPopular: true,
      spiceLevel: 'Medium',
      preparationTime: 15,
      description: 'Hearty wrapped burrito packed with cilantro rice, seasoned chicken, beans, and sour cream.',
      image: wmPhoto('Burrito.JPG'),
      tags: ['burrito', 'filling', 'mexican'],
    },
    {
      name: 'Fresh Avocado Guacamole Salad',
      cuisine: 'Mexican',
      category: categoryMap['Salads']._id,
      price: 229,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Mild',
      preparationTime: 8,
      description: 'Creamy hand-mashed Hass avocado with tomatoes, red onion, lime, and crisp tortilla strips.',
      image: wmPhoto('Guacamole_tradicional.jpg'),
      tags: ['avocado', 'fresh', 'healthy'],
    },

    // JAPANESE
    {
      name: 'Pan-Seared Veg Gyoza',
      cuisine: 'Japanese',
      category: categoryMap['Starters']._id,
      price: 219,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Mild',
      preparationTime: 12,
      description: 'Crispy-bottom Japanese dumplings filled with cabbage, shiitake, and soy-sesame dip.',
      image: wmPhoto('Gyoza.jpeg'),
      tags: ['dumplings', 'gyoza', 'japanese'],
    },
    {
      name: 'Tokyo Shoyu Ramen',
      cuisine: 'Japanese',
      category: categoryMap['Noodles']._id,
      price: 319,
      isVeg: false,
      isPopular: true,
      spiceLevel: 'Mild',
      preparationTime: 18,
      description: 'Umami soy broth with springy wheat noodles, soft-boiled egg, nori, and scallions.',
      image: wmPhoto('Ramen,_sopa_de_fideus.jpg'),
      tags: ['ramen', 'noodles', 'broth'],
    },
    {
      name: 'Signature Maki Sushi Platter',
      cuisine: 'Japanese',
      category: categoryMap['Main Course']._id,
      price: 379,
      isVeg: false,
      isPopular: true,
      spiceLevel: 'None',
      preparationTime: 16,
      description: 'Assorted fresh salmon and cucumber maki rolls served with wasabi, pickled ginger, and soy.',
      image: wmPhoto('Sushi_platter.jpg'),
      tags: ['sushi', 'maki', 'chef-special'],
    },
    {
      name: 'Traditional Tofu Miso Soup',
      cuisine: 'Japanese',
      category: categoryMap['Soups']._id,
      price: 149,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'None',
      preparationTime: 8,
      description: 'Delicate dashi and white miso broth with silky tofu cubes, wakame seaweed, and scallions.',
      image: wmPhoto('Miso_Soup_001.jpg'),
      tags: ['miso', 'light', 'soup'],
    },
    {
      name: 'Glazed Teriyaki Chicken Bowl',
      cuisine: 'Japanese',
      category: categoryMap['Biryani & Rice']._id,
      price: 299,
      isVeg: false,
      isPopular: false,
      spiceLevel: 'None',
      preparationTime: 16,
      description: 'Char-grilled chicken glazed in sweet-savory teriyaki sauce over steamed rice and sesame.',
      image: wmPhoto('Chicken_teriyaki.jpg'),
      tags: ['teriyaki', 'rice-bowl', 'japanese'],
    },
    {
      name: 'Iced Matcha Green Latte',
      cuisine: 'Japanese',
      category: categoryMap['Beverages']._id,
      price: 149,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'None',
      preparationTime: 5,
      description: 'Ceremonial-grade Uji matcha whisked over chilled milk and crystal ice.',
      image: wmPhoto('Matchalatte.jpg'),
      tags: ['matcha', 'green-tea', 'cold'],
    },

    // THAI
    {
      name: 'Classic Veg Pad Thai',
      cuisine: 'Thai',
      category: categoryMap['Noodles']._id,
      price: 259,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'Medium',
      preparationTime: 15,
      description: 'Flat rice noodles stir-fried in tangy tamarind glaze with tofu, bean sprouts, and peanuts.',
      image: wmPhoto('Pad_Thai.JPG'),
      tags: ['pad-thai', 'noodles', 'bestseller'],
    },
    {
      name: 'Thai Green Curry & Rice',
      cuisine: 'Thai',
      category: categoryMap['Main Course']._id,
      price: 319,
      isVeg: false,
      isPopular: true,
      spiceLevel: 'Spicy',
      preparationTime: 18,
      description: 'Fragrant coconut milk curry simmered with Thai basil, bamboo shoots, and jasmine rice.',
      image: wmPhoto('Thai_Green_Curry_with_Rice.jpg'),
      tags: ['curry', 'coconut', 'thai'],
    },
    {
      name: 'Spicy Tom Yum Soup',
      cuisine: 'Thai',
      category: categoryMap['Soups']._id,
      price: 179,
      isVeg: false,
      isPopular: false,
      spiceLevel: 'Spicy',
      preparationTime: 12,
      description: 'Hot and sour lemongrass-kaffir lime broth with prawns, mushrooms, and chili oil.',
      image: wmPhoto('Tom_yum.jpg'),
      tags: ['tom-yum', 'lemongrass', 'soup'],
    },
    {
      name: 'Chilled Thai Iced Tea',
      cuisine: 'Thai',
      category: categoryMap['Beverages']._id,
      price: 129,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'None',
      preparationTime: 5,
      description: 'Spiced black tea poured over ice and finished with creamy condensed milk.',
      image: wmPhoto('Thai_iced_tea.jpg'),
      tags: ['tea', 'iced', 'sweet'],
    },

    // AMERICAN
    {
      name: 'Herb-Crusted Salmon Steak',
      cuisine: 'American',
      category: categoryMap['Main Course']._id,
      price: 379,
      isVeg: false,
      isPopular: true,
      spiceLevel: 'Mild',
      preparationTime: 20,
      description: 'Pan-seared salmon fillet with lemon butter herb glaze and roasted greens.',
      image: wmPhoto('Grilled_salmon.jpg'),
      tags: ['salmon', 'seafood', 'high-protein'],
      ingredients: [{ inventoryItem: invMap['Atlantic Salmon']._id, quantityUsed: 0.22 }],
    },
    {
      name: 'Peri-Peri Crispy Fries',
      cuisine: 'American',
      category: categoryMap['Starters']._id,
      price: 129,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Medium',
      preparationTime: 10,
      description: 'Hand-cut crispy golden potato fries dusted with zesty peri-peri spice blend.',
      image: wmPhoto('Fries_2.jpg'),
      tags: ['fries', 'snack', 'crispy'],
    },
    {
      name: 'Double Smash Cheeseburger',
      cuisine: 'American',
      category: categoryMap['Burgers & Sandwiches']._id,
      price: 259,
      isVeg: false,
      isPopular: true,
      spiceLevel: 'Mild',
      preparationTime: 15,
      description: 'Juicy double-seared patty with melted cheddar, pickles, and house burger sauce in brioche.',
      image: wmPhoto('Cheeseburger.jpg'),
      tags: ['burger', 'cheese', 'bestseller'],
    },
    {
      name: 'Toasted Triple Club Sandwich',
      cuisine: 'American',
      category: categoryMap['Burgers & Sandwiches']._id,
      price: 219,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Mild',
      preparationTime: 12,
      description: 'Three-tier toasted sandwich stacked with grilled veggies, cheese, crisp lettuce, and herb mayo.',
      image: wmPhoto('Club-sandwich.jpg'),
      tags: ['sandwich', 'club', 'cafe'],
    },
    {
      name: 'Classic Caesar Salad',
      cuisine: 'American',
      category: categoryMap['Salads']._id,
      price: 209,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'None',
      preparationTime: 9,
      description: 'Crisp romaine hearts tossed in creamy Caesar dressing with garlic croutons and parmesan.',
      image: wmPhoto('Caesar_salad_(2).jpg'),
      tags: ['salad', 'caesar', 'fresh'],
    },
    {
      name: 'Molten Choco Lava Cake',
      cuisine: 'American',
      category: categoryMap['Desserts']._id,
      price: 169,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'None',
      preparationTime: 12,
      description: 'Warm dark chocolate cake baked to order with a flowing molten ganache center.',
      image: wmPhoto('Coulant_with_chocolate.JPG'),
      tags: ['chocolate', 'dessert', 'hot'],
    },
    {
      name: 'Walnut Fudge Brownie',
      cuisine: 'American',
      category: categoryMap['Desserts']._id,
      price: 149,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'None',
      preparationTime: 8,
      description: 'Rich gooey cocoa brownie studded with toasted walnuts and dark chocolate chunks.',
      image: wmPhoto('Chocolatebrownie.JPG'),
      tags: ['brownie', 'dessert', 'chocolate'],
    },
    {
      name: 'Fresh Mint Virgin Mojito',
      cuisine: 'American',
      category: categoryMap['Beverages']._id,
      price: 119,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'None',
      preparationTime: 5,
      description: 'Crushed garden mint muddled with fresh lime juice, cane sugar, and sparkling soda.',
      image: wmPhoto('MojitoReydelmojito.jpg'),
      tags: ['mocktail', 'mint', 'refreshing'],
    },
    {
      name: 'Artisan Cold Brew Coffee',
      cuisine: 'American',
      category: categoryMap['Beverages']._id,
      price: 139,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'None',
      preparationTime: 5,
      description: 'Slow-steeped 18-hour single-origin Arabica cold brew served crisp over ice.',
      image: wmPhoto('Toddy_coffee_system.jpg'),
      tags: ['coffee', 'cold-brew', 'caffeine'],
      ingredients: [{ inventoryItem: invMap['Arabica Coffee Beans']._id, quantityUsed: 0.04 }],
    },

    // KOREAN
    {
      name: 'Spicy Gochujang Tteokbokki',
      cuisine: 'Korean',
      category: categoryMap['Starters']._id,
      price: 239,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'Spicy',
      preparationTime: 14,
      description: 'Chewy Korean rice cakes simmered in sweet-and-fiery gochujang chili glaze with sesame.',
      image: wmPhoto('Tteokbokki.JPG'),
      tags: ['korean', 'street-food', 'spicy'],
    },
    {
      name: 'Crispy Yangnyeom Korean Chicken',
      cuisine: 'Korean',
      category: categoryMap['Main Course']._id,
      price: 319,
      isVeg: false,
      isPopular: true,
      spiceLevel: 'Medium',
      preparationTime: 18,
      description: 'Double-fried crunchy chicken glazed in sticky garlic-gochujang honey sauce.',
      image: wmPhoto('Yangnyeom_Chicken_Korean_fried_chicken.jpg'),
      tags: ['korean-fried-chicken', 'crispy', 'bestseller'],
    },
    {
      name: 'Sizzling Veg Bibimbap Bowl',
      cuisine: 'Korean',
      category: categoryMap['Biryani & Rice']._id,
      price: 279,
      isVeg: true,
      isPopular: true,
      spiceLevel: 'Medium',
      preparationTime: 16,
      description: 'Warm rice topped with seasoned spinach, carrots, mushrooms, sunny egg, and gochujang.',
      image: wmPhoto('Dolsot-bibimbap.jpg'),
      tags: ['bibimbap', 'rice-bowl', 'korean'],
    },
    {
      name: 'Kimchi Fried Rice',
      cuisine: 'Korean',
      category: categoryMap['Biryani & Rice']._id,
      price: 249,
      isVeg: true,
      isPopular: false,
      spiceLevel: 'Spicy',
      preparationTime: 14,
      description: 'Savory wok-fried rice tossed with aged kimchi, toasted sesame oil, and nori strips.',
      image: wmPhoto('Korean_Kimchi_fried_rice.jpg'),
      tags: ['kimchi', 'fried-rice', 'korean'],
    },
  ];

  // Safely insert new dishes, and upgrade legacy Milestone-1 placeholder items without deleting user items
  const legacyNamesMap = {
    'Truffle Tomato Bruschetta': 'Tomato Basil Bruschetta',
    'Wild Mushroom Truffle Alfredo': 'Creamy Mushroom Alfredo',
    'Smoked Espresso Cold Brew': 'Artisan Cold Brew Coffee',
  };

  for (const [oldName, newName] of Object.entries(legacyNamesMap)) {
    const oldItem = await MenuItem.findOne({ name: oldName });
    const newExists = await MenuItem.findOne({ name: newName });
    if (oldItem && !newExists) {
      oldItem.name = newName;
      await oldItem.save();
    }
  }

  // Also retire old merged categories if no longer used
  for (const mergedCatName of ['Wood-Fired & Pasta', 'Beverages & Desserts']) {
    const mergedCat = await Category.findOne({ name: mergedCatName });
    if (mergedCat) {
      mergedCat.isActive = false;
      await mergedCat.save();
    }
  }

  const fs = require('fs');
  const path = require('path');
  const dishesDir = path.join(__dirname, '../uploads/dishes');
  const slugify = (text) =>
    text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  const menuMap = {};
  for (const item of menuData) {
    const localSlugFile = `${slugify(item.name)}.jpg`;
    const hasLocalCached = fs.existsSync(path.join(dishesDir, localSlugFile));
    const resolvedImage = hasLocalCached ? `/uploads/dishes/${localSlugFile}` : item.image;

    let existing = await MenuItem.findOne({ name: item.name });
    if (!existing) {
      existing = await MenuItem.create({ ...item, image: resolvedImage });
      console.log(`[Seed] Created menu item: ${item.name} (${item.cuisine} · ₹${item.price})`);
    } else {
      // Upgrade existing seeded item if it still points to old SVG, failed remote URL, or lacks local cached image
      const needsUpgrade =
        !existing.image ||
        existing.image.startsWith('/uploads/seed/') ||
        existing.image.includes('Gobi_Manchurian_(Indo-Chinese_dish)') ||
        existing.image.includes('Tacos_de_Asada') ||
        existing.image.includes('Bibimbap_(2)') ||
        (hasLocalCached && existing.image.startsWith('http'));

      if (needsUpgrade || !existing.cuisine) {
        existing.cuisine = item.cuisine;
        existing.category = item.category;
        existing.price = item.price;
        existing.description = item.description;
        existing.isPopular = item.isPopular;
        existing.spiceLevel = item.spiceLevel;
        if (needsUpgrade) {
          existing.image = resolvedImage;
        }
        await existing.save();
        console.log(`[Seed] Upgraded seeded item: ${item.name}`);
      }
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
