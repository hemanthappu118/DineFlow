require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const MenuItem = require('../models/MenuItem');

const dishesDir = path.join(__dirname, '../uploads/dishes');
const seedDir = path.join(__dirname, '../uploads/seed');
const HEADERS = { 'User-Agent': 'DineFlowAcademicProject/1.0 (student-mern-demo)' };
const BLOCKED_WORDS = ['logo', 'icon', 'flag', 'map', 'diagram', 'chart', 'coat_of_arms', 'seal', 'symbol', 'emblem'];

const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Curated fallback Wikipedia / TheMealDB search terms for tricky dish names
const SEARCH_FALLBACKS = {
  'Vanilla Bean Panna Cotta': ['Panna cotta', 'Custard'],
  'Honey Chilli Crispy Potato': ['Chili crisp', 'French fries'],
  'Sweet Corn Chicken Soup': ['Corn chowder', 'Chicken soup'],
  'Chilli Paneer Gravy': ['Paneer', 'Kadai paneer'],
  'Schezwan Tofu Stir-Fry': ['Tofu', 'Stir frying'],
  'Cilantro Lime Burrito Bowl': ['Burrito', 'Rice and beans'],
  'Chipotle Chicken Torta Sandwich': ['Torta', 'Submarine sandwich'],
  'Crispy Jalapeno Cheese Poppers': ['Jalapeño', 'Cheese fries'],
  'Cinnamon Sugar Churros': ['Churro', 'Doughnut'],
  'Classic Lime Agua Fresca': ['Limeade', 'Lemonade'],
  'Crispy Chicken Karaage': ['Fried chicken', 'Karaage'],
  'Sesame Seaweed Wakame Salad': ['Seaweed salad', 'Wakame'],
  'Grilled Teriyaki Tofu Steak': ['Tofu', 'Teriyaki'],
  'Stir-Fried Veg Yaki Udon': ['Udon', 'Stir-fried noodles'],
  'Teriyaki Glazed Salmon Fillet': ['Salmon', 'Smoked salmon'],
  'Matcha Mochi Ice Cream': ['Mochi', 'Green tea ice cream'],
  'Grilled Peanut Tofu Satay': ['Satay', 'Peanut sauce'],
  'Thai Chicken Satay Skewers': ['Chicken skewer', 'Yakitori'],
  'Spicy Tom Yum Prawn Soup': ['Tom yum', 'Prawn soup'],
  'Coconut Tom Kha Veg Soup': ['Coconut soup', 'Tom kha kai'],
  'Som Tum Green Papaya Salad': ['Papaya salad', 'Thai salad'],
  'Thai Glass Noodle Salad': ['Glass noodles', 'Noodle salad'],
  'Thai Red Paneer & Veggie Curry': ['Red curry', 'Curry'],
  'Basil Stir-Fry (Pad Kra Pao)': ['Thai cuisine', 'Stir fry'],
  'Thai Pineapple Cashew Rice': ['Pineapple', 'Fried rice'],
  'Thai Basil Spicy Fried Rice': ['Fried rice', 'Jasmine rice'],
  'Spicy Drunken Kee Mao Noodles': ['Drunken noodles', 'Rice noodles'],
  'Chili Tamarind Tiger Prawns': ['Prawn', 'Shrimp dish'],
  'Sweet Mango Sticky Rice': ['Mango', 'Sticky rice'],
  'Crispy Paneer Crunch Burger': ['Veggie burger', 'Burger'],
  'Smoky BBQ Chicken Sandwich': ['Chicken sandwich', 'Barbecue'],
  'Smoky BBQ Grilled Chicken': ['Barbecue chicken', 'Roast chicken'],
  'Classic Baked Mac & Cheese': ['Macaroni and cheese', 'Macaroni'],
  'Crispy Beer-Battered Onion Rings': ['Onion ring', 'Fried onion'],
  'Crispy Kimchi Pancake (Kimchijeon)': ['Buchimgae', 'Kimchi'],
  'Steamed Korean Veg Mandu': ['Dumpling', 'Jiaozi'],
  'Kimchi Jjigae Tofu Stew': ['Jjigae', 'Kimchi'],
  'Korean Seaweed Egg Soup': ['Seaweed soup', 'Egg drop soup'],
  'Sesame Cucumber Salad (Oi Muchim)': ['Cucumber salad', 'Korean cuisine'],
  'Soy Garlic Beefless Bulgogi Bowl': ['Bulgogi', 'Korean barbecue'],
  'Gochujang Crispy Tofu Bowl': ['Gochujang', 'Tofu'],
  'Stir-Fried Japchae Glass Noodles': ['Japchae', 'Cellophane noodles'],
  'Creamy Buldak Fire Noodles': ['Ramyeon', 'Instant noodle'],
  'Korean Corn Cheese Fries': ['Corn cheese', 'Cheese fries'],
  'Sweet Hotteok Cinnamon Pancake': ['Hotteok', 'Pancake'],
  'Iced Yuja Honey Citron Tea': ['Yuzu', 'Citron tea'],
};

async function searchWikiSummaryImage(term, usedUrls) {
  // First try direct summary
  const sumRes = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(term.replace(/ /g, '_'))}`,
    { headers: HEADERS }
  );
  if (sumRes.ok) {
    const data = await sumRes.json();
    const img = data?.thumbnail?.source || data?.originalimage?.source;
    if (img && !img.toLowerCase().endsWith('.svg') && !BLOCKED_WORDS.some((w) => img.toLowerCase().includes(w))) {
      if (!usedUrls.has(img)) {
        usedUrls.add(img);
        return img;
      }
    }
  }

  // Fallback: Wikipedia search API -> page summary
  const sRes = await fetch(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(term)}&srlimit=4&format=json`,
    { headers: HEADERS }
  );
  if (sRes.ok) {
    const sJson = await sRes.json();
    for (const hit of sJson?.query?.search || []) {
      const pRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`,
        { headers: HEADERS }
      );
      if (!pRes.ok) continue;
      const pData = await pRes.json();
      const img = pData?.thumbnail?.source || pData?.originalimage?.source;
      if (img && !img.toLowerCase().endsWith('.svg') && !BLOCKED_WORDS.some((w) => img.toLowerCase().includes(w))) {
        if (!usedUrls.has(img)) {
          usedUrls.add(img);
          return img;
        }
      }
    }
  }

  return null;
}

async function searchMealDb(term, usedUrls) {
  const res = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(term)}`);
  if (!res.ok) return null;
  const json = await res.json();
  for (const meal of json?.meals || []) {
    if (meal.strMealThumb && !usedUrls.has(meal.strMealThumb)) {
      usedUrls.add(meal.strMealThumb);
      return meal.strMealThumb;
    }
  }
  return null;
}

async function downloadFile(url, absPath) {
  const res = await fetch(url, { headers: HEADERS, redirect: 'follow' });
  if (!res.ok) return false;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 3000) return false;
  fs.writeFileSync(absPath, buf);
  return buf.length;
}

async function fillMissing() {
  if (!fs.existsSync(dishesDir)) fs.mkdirSync(dishesDir, { recursive: true });
  await connectDB({ exitOnFail: true });
  const usedUrls = new Set();

  // Ensure restaurant interior photo exists
  const interiorPath = path.join(seedDir, 'restaurant-interior.jpg');
  if (!fs.existsSync(interiorPath)) {
    const u = await searchWikiSummaryImage('Restaurant interior dining room', usedUrls);
    if (u) await downloadFile(u, interiorPath);
  }

  const items = await MenuItem.find();
  let fixed = 0;
  let stillMissing = 0;

  for (const item of items) {
    const slug = slugify(item.name);
    const localRelPath = `/uploads/dishes/${slug}.jpg`;
    const localAbsPath = path.join(dishesDir, `${slug}.jpg`);

    if (fs.existsSync(localAbsPath) && fs.statSync(localAbsPath).size > 3000) {
      if (item.image !== localRelPath) {
        item.image = localRelPath;
        await item.save();
      }
      continue;
    }

    const candidates = [
      ...(SEARCH_FALLBACKS[item.name] || []),
      item.name,
      item.name.split(' ').slice(-2).join(' '),
      `${item.cuisine} food`,
    ];

    let imgUrl = null;
    for (const c of candidates) {
      imgUrl = (await searchMealDb(c, usedUrls)) || (await searchWikiSummaryImage(c, usedUrls));
      if (imgUrl) break;
      await sleep(100);
    }

    if (imgUrl) {
      const bytes = await downloadFile(imgUrl, localAbsPath);
      if (bytes) {
        item.image = localRelPath;
        await item.save();
        fixed++;
        console.log(`[OK] Filled ${item.name} -> ${localRelPath} (${Math.round(bytes / 1024)} KB)`);
        await sleep(150);
        continue;
      }
    }

    stillMissing++;
    console.warn(`[MISS] ${item.name}`);
  }

  console.log(`Missing check done! Filled: ${fixed}, Still missing: ${stillMissing}`);
  await mongoose.disconnect();
}

fillMissing().catch((e) => {
  console.error(e);
  process.exit(1);
});
