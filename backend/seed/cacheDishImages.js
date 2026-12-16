require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const MenuItem = require('../models/MenuItem');

const dishesDir = path.join(__dirname, '../uploads/dishes');

const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function downloadDishPhotos() {
  if (!fs.existsSync(dishesDir)) {
    fs.mkdirSync(dishesDir, { recursive: true });
  }

  await connectDB({ exitOnFail: true });
  const items = await MenuItem.find();

  let downloaded = 0;
  let failed = 0;

  for (const item of items) {
    if (!item.image || !item.image.startsWith('http')) continue;

    const slug = slugify(item.name);
    const localRelPath = `/uploads/dishes/${slug}.jpg`;
    const localAbsPath = path.join(dishesDir, `${slug}.jpg`);

    if (fs.existsSync(localAbsPath) && fs.statSync(localAbsPath).size > 2000) {
      item.image = localRelPath;
      await item.save();
      continue;
    }

    try {
      const res = await fetch(item.image, {
        headers: {
          'User-Agent': 'DineFlowAcademicProject/1.0 (student-mern-demo)',
        },
        redirect: 'follow',
      });

      if (!res.ok) {
        console.warn(`[WARN] HTTP ${res.status} for ${item.name}: ${item.image}`);
        failed++;
        await sleep(500);
        continue;
      }

      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 2000) {
        console.warn(`[WARN] Tiny response for ${item.name} (${buf.length} bytes)`);
        failed++;
        continue;
      }

      fs.writeFileSync(localAbsPath, buf);
      item.image = localRelPath;
      await item.save();
      downloaded++;
      console.log(`[OK] Cached ${item.name} -> ${localRelPath} (${Math.round(buf.length / 1024)} KB)`);
      await sleep(300);
    } catch (err) {
      console.warn(`[WARN] Failed ${item.name}: ${err.message}`);
      failed++;
    }
  }

  console.log(`Done! Downloaded: ${downloaded}, Failed: ${failed}`);
  await mongoose.disconnect();
}

downloadDishPhotos().catch((e) => {
  console.error(e);
  process.exit(1);
});
