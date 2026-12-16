require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const MenuItem = require('../models/MenuItem');
const { MENU_ITEMS } = require('./internationalMenuCatalog');

const dishesDir = path.join(__dirname, '../uploads/dishes');
const seedDir = path.join(__dirname, '../uploads/seed');

const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HEADERS = { 'User-Agent': 'DineFlowAcademicProject/1.0 (student-mern-demo)' };
const BLOCKED_WORDS = ['logo', 'icon', 'flag', 'map', 'diagram', 'chart', 'coat_of_arms', 'seal', 'symbol', 'emblem'];

// Wikipedia article titles for exact dish-matched photographs
const WIKI_TITLES = {
  'Tomato Dhaniya Shorba': ['Tomato soup', 'Shorba'],
  'Sweet Corn Veg Soup': ['Corn soup', 'Sweet corn soup'],
  'Fresh Kachumber Salad': ['Kachumber', 'Israeli salad'],
  'Paneer Butter Masala': ['Paneer makhani', 'Shahi paneer'],
  'Slow-Simmered Dal Makhani': ['Dal makhani'],
  'Subz Veg Dum Biryani': ['Biryani', 'Tehri (dish)'],
  'Saffron Pistachio Rasmalai': ['Ras malai'],
  'Farmhouse Garden Pizza': ['Pizza', 'Vegetarian pizza'],
  'Spinach & Ricotta Ravioli': ['Ravioli'],
  'Classic Baked Veg Lasagna': ['Lasagna'],
  'Herb Roasted Chicken Milanese': ['Chicken milanese', 'Cotoletta'],
  'Cheesy Garlic Focaccia': ['Focaccia'],
  'Vanilla Bean Panna Cotta': ['Panna cotta'],
  'Blood Orange Italian Soda': ['Italian soda', 'Aranciata'],
  'Honey Chilli Crispy Potato': ['Chilli potato', 'Patatas bravas'],
  'Sweet Corn Chicken Soup': ['Egg drop soup', 'Chicken soup'],
  'Chilli Paneer Gravy': ['Chilli paneer'],
  'Schezwan Tofu Stir-Fry': ['Mapo tofu'],
  'Schezwan Chicken Fried Rice': ['Yangzhou fried rice', 'Fried rice'],
  'Chilli Garlic Chicken Noodles': ['Chow mein', 'Lo mein'],
  'Sichuan Dan Dan Noodles': ['Dandan noodles'],
  'Garlic Butter Crispy Prawns': ['Shrimp scampi', 'Prawn'],
  'Crispy Sesame Date Pancake': ['Sesame ball', 'Jian dui'],
  'Jasmine Lychee Iced Tea': ['Jasmine tea', 'Iced tea'],
  'Crispy Baja Fish Tacos': ['Fish taco', 'Taco'],
  'Mexican Tortilla Soup': ['Tortilla soup'],
  'Southwest Corn & Bean Salad': ['Three bean salad', 'Bean salad'],
  'Baked Vegetable Enchiladas': ['Enchilada'],
  'Sizzling Chicken Fajita Platter': ['Fajita'],
  'Cilantro Lime Burrito Bowl': ['Rice and beans', 'Burrito bowl'],
  'Chipotle Chicken Torta Sandwich': ['Torta', 'Cemita'],
  'Mexican Street Corn (Elote)': ['Elote', 'Corn on the cob'],
  'Crispy Jalapeno Cheese Poppers': ['Jalapeño popper'],
  'Cinnamon Sugar Churros': ['Churro'],
  'Classic Lime Agua Fresca': ['Agua fresca', 'Limeade'],
  'Crispy Vegetable Tempura': ['Tempura'],
  'Crispy Chicken Karaage': ['Karaage'],
  'Clear Shiitake Mushroom Broth': ['Dashi', 'Mushroom soup'],
  'Sesame Seaweed Wakame Salad': ['Wakame', 'Goma-ae'],
  'Golden Chicken Katsu Curry': ['Katsu curry', 'Japanese curry'],
  'Grilled Teriyaki Tofu Steak': ['Agedashi dōfu', 'Tofu'],
  'Crispy Tofu & Avocado Rice Bowl': ['Poke (dish)', 'Donburi'],
  'Stir-Fried Veg Yaki Udon': ['Yaki udon'],
  'Teriyaki Glazed Salmon Fillet': ['Teriyaki', 'Salmon as food'],
  'Matcha Mochi Ice Cream': ['Mochi ice cream', 'Daifuku'],
  'Grilled Peanut Tofu Satay': ['Satay', 'Tahu goreng'],
  'Thai Chicken Satay Skewers': ['Satay'],
  'Spicy Tom Yum Prawn Soup': ['Tom yum'],
  'Coconut Tom Kha Veg Soup': ['Tom kha kai'],
  'Som Tum Green Papaya Salad': ['Green papaya salad'],
  'Thai Glass Noodle Salad': ['Yam wun sen', 'Cellophane noodles'],
  'Thai Red Paneer & Veggie Curry': ['Red curry', 'Thai curry'],
  'Basil Stir-Fry (Pad Kra Pao)': ['Phat kaphrao'],
  'Thai Pineapple Cashew Rice': ['Khao phat', 'Pineapple fried rice'],
  'Thai Basil Spicy Fried Rice': ['Thai fried rice', 'Khao phat'],
  'Spicy Drunken Kee Mao Noodles': ['Pad see ew', 'Drunken noodles'],
  'Chili Tamarind Tiger Prawns': ['Phat thai', 'Kung pao'],
  'Sweet Mango Sticky Rice': ['Mango sticky rice'],
  'Crispy Paneer Crunch Burger': ['Veggie burger', 'Chicken burger'],
  'Smoky BBQ Chicken Sandwich': ['Pulled pork', 'Barbecue sandwich'],
  'Smoky BBQ Grilled Chicken': ['Barbecue chicken'],
  'Classic Baked Mac & Cheese': ['Macaroni and cheese'],
  'Crispy Beer-Battered Onion Rings': ['Onion ring'],
  'Crispy Kimchi Pancake (Kimchijeon)': ['Kimchijeon', 'Jeon (food)'],
  'Steamed Korean Veg Mandu': ['Mandu (food)'],
  'Kimchi Jjigae Tofu Stew': ['Kimchi-jjigae'],
  'Korean Seaweed Egg Soup': ['Miyeok-guk'],
  'Sesame Cucumber Salad (Oi Muchim)': ['Oi-sobagi', 'Namul'],
  'Soy Garlic Beefless Bulgogi Bowl': ['Bulgogi'],
  'Gochujang Crispy Tofu Bowl': ['Dubu-kimchi', 'Gochujang'],
  'Stir-Fried Japchae Glass Noodles': ['Japchae'],
  'Creamy Buldak Fire Noodles': ['Buldak', 'Ramyeon'],
  'Korean Corn Cheese Fries': ['Corn cheese'],
  'Sweet Hotteok Cinnamon Pancake': ['Hotteok'],
  'Iced Yuja Honey Citron Tea': ['Yuja-cha'],
};

async function fetchFromWikipedia(title, usedUrls) {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) return null;
  const data = await res.json();
  const imgUrl = data?.thumbnail?.source || data?.originalimage?.source;
  if (!imgUrl) return null;
  const lower = imgUrl.toLowerCase();
  if (lower.endsWith('.svg') || BLOCKED_WORDS.some((w) => lower.includes(w))) return null;
  if (usedUrls.has(imgUrl)) return null;
  usedUrls.add(imgUrl);
  return imgUrl;
}

async function fetchFromWikimediaSearch(query, usedUrls) {
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6` +
    `&gsrsearch=${encodeURIComponent(query)}&gsrlimit=8&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=720&format=json`;
  const res = await fetch(url, { headers: HEADERS });
  if (res.status === 429) {
    await sleep(2500);
    return null;
  }
  if (!res.ok) return null;
  const json = await res.json();
  const pages = Object.values(json?.query?.pages || {});
  for (const p of pages) {
    const titleLower = (p.title || '').toLowerCase();
    const info = p.imageinfo?.[0];
    if (!info) continue;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(info.mime)) continue;
    if ((info.width || 0) < 400) continue;
    if (BLOCKED_WORDS.some((w) => titleLower.includes(w))) continue;
    const candidate = info.thumburl || info.url;
    if (usedUrls.has(candidate)) continue;
    usedUrls.add(candidate);
    return candidate;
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

async function runImageCache() {
  if (!fs.existsSync(dishesDir)) fs.mkdirSync(dishesDir, { recursive: true });
  if (!fs.existsSync(seedDir)) fs.mkdirSync(seedDir, { recursive: true });

  await connectDB({ exitOnFail: true });
  const usedUrls = new Set();

  // Cache restaurant interior photo for Reservations page
  const interiorPath = path.join(seedDir, 'restaurant-interior.jpg');
  if (!fs.existsSync(interiorPath)) {
    const interiorUrl =
      (await fetchFromWikipedia('Fine dining', usedUrls)) ||
      (await fetchFromWikimediaSearch('restaurant dining room warm lighting', usedUrls));
    if (interiorUrl) {
      const bytes = await downloadFile(interiorUrl, interiorPath);
      if (bytes) console.log(`[OK] Cached restaurant interior photo (${Math.round(bytes / 1024)} KB)`);
    }
  }

  const queryMap = new Map(MENU_ITEMS.map((m) => [m.name, m.photoQuery || m.name]));
  const items = await MenuItem.find();

  let cached = 0;
  let skipped = 0;
  let failed = 0;

  for (const item of items) {
    const slug = slugify(item.name);
    const localRelPath = `/uploads/dishes/${slug}.jpg`;
    const localAbsPath = path.join(dishesDir, `${slug}.jpg`);

    if (fs.existsSync(localAbsPath) && fs.statSync(localAbsPath).size > 3000) {
      if (item.image !== localRelPath) {
        item.image = localRelPath;
        await item.save();
      }
      skipped++;
      continue;
    }

    try {
      let targetUrl = null;
      const titles = WIKI_TITLES[item.name] || [];
      for (const title of titles) {
        targetUrl = await fetchFromWikipedia(title, usedUrls);
        if (targetUrl) break;
        await sleep(120);
      }

      if (!targetUrl) {
        const query = queryMap.get(item.name) || item.name;
        targetUrl = await fetchFromWikimediaSearch(query, usedUrls);
      }

      if (!targetUrl) {
        // Second relaxed Wikipedia attempt using base words of dish name
        const relaxed = item.name.split(' ').slice(-2).join(' ');
        targetUrl = await fetchFromWikipedia(relaxed, usedUrls);
      }

      if (!targetUrl) {
        console.warn(`[WARN] No photo found for ${item.name}`);
        failed++;
        continue;
      }

      const bytes = await downloadFile(targetUrl, localAbsPath);
      if (!bytes) {
        console.warn(`[WARN] Download failed for ${item.name} (${targetUrl})`);
        failed++;
        continue;
      }

      item.image = localRelPath;
      await item.save();
      cached++;
      console.log(`[OK] Cached ${item.name} -> ${localRelPath} (${Math.round(bytes / 1024)} KB)`);
      await sleep(200);
    } catch (err) {
      console.warn(`[WARN] Error for ${item.name}: ${err.message}`);
      failed++;
    }
  }

  console.log(`Image caching complete! Newly cached: ${cached}, Already local: ${skipped}, Failed: ${failed}`);
  await mongoose.disconnect();
}

runImageCache().catch((e) => {
  console.error(e);
  process.exit(1);
});
