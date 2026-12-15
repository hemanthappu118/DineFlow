const fs = require('fs');
const path = require('path');

const seedUploadsDir = path.join(__dirname, '../uploads/seed');

const dishes = [
  { file: 'fallback.svg', title: 'DineFlow Dish', accent: '#f59e0b', bg: '#1e293b', icon: 'plate' },
  { file: 'bruschetta.svg', title: 'Truffle Bruschetta', accent: '#ef4444', bg: '#27171c', icon: 'starter' },
  { file: 'paneer-tikka.svg', title: 'Charred Paneer Tikka', accent: '#f97316', bg: '#2a1810', icon: 'grill' },
  { file: 'crispy-calamari.svg', title: 'Crispy Spiced Calamari', accent: '#eab308', bg: '#252010', icon: 'starter' },
  { file: 'butter-chicken.svg', title: 'Royal Butter Chicken', accent: '#ea580c', bg: '#2b160e', icon: 'curry' },
  { file: 'margherita-pizza.svg', title: 'Wood-Fired Margherita', accent: '#dc2626', bg: '#271316', icon: 'pizza' },
  { file: 'truffle-pasta.svg', title: 'Wild Mushroom Alfredo', accent: '#d97706', bg: '#241c12', icon: 'pasta' },
  { file: 'salmon-steak.svg', title: 'Herb-Crusted Salmon', accent: '#f59e0b', bg: '#12222c', icon: 'grill' },
  { file: 'biryani.svg', title: 'Hyderabadi Dum Biryani', accent: '#f59e0b', bg: '#261b0e', icon: 'curry' },
  { file: 'garlic-naan.svg', title: 'Butter Garlic Naan', accent: '#eab308', bg: '#241e12', icon: 'bread' },
  { file: 'mango-lassi.svg', title: 'Saffron Mango Lassi', accent: '#fbbf24', bg: '#26200f', icon: 'drink' },
  { file: 'espresso-tonic.svg', title: 'Smoked Cold Brew', accent: '#b45309', bg: '#181414', icon: 'drink' },
  { file: 'tiramisu.svg', title: 'Classic Tiramisu', accent: '#d97706', bg: '#1f1713', icon: 'dessert' },
  { file: 'lava-cake.svg', title: 'Molten Choco Lava', accent: '#fb923c', bg: '#1f1215', icon: 'dessert' },
];

const renderDishArtwork = ({ title, accent, bg }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <defs>
    <radialGradient id="glow" cx="50%" cy="45%" r="55%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="${bg}" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f8fafc" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#cbd5e1" stop-opacity="0.75"/>
    </linearGradient>
  </defs>
  <rect width="640" height="420" fill="${bg}"/>
  <rect width="640" height="420" fill="url(#glow)"/>
  <circle cx="320" cy="195" r="128" fill="#0f172a" stroke="url(#rim)" stroke-width="6"/>
  <circle cx="320" cy="195" r="98" fill="#1e293b" stroke="${accent}" stroke-width="2.5" stroke-dasharray="6 5"/>
  <circle cx="290" cy="175" r="34" fill="${accent}" opacity="0.88"/>
  <circle cx="348" cy="198" r="28" fill="#fbbf24" opacity="0.82"/>
  <circle cx="305" cy="222" r="22" fill="#22c55e" opacity="0.78"/>
  <path d="M275 182 Q320 140 365 182" fill="none" stroke="#fef3c7" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
  <rect x="130" y="344" width="380" height="42" rx="21" fill="rgba(11,17,32,0.82)" stroke="rgba(245,158,11,0.4)"/>
  <text x="320" y="371" text-anchor="middle" fill="#f8fafc" font-family="Poppins, Inter, Arial, sans-serif" font-size="18" font-weight="600">${title}</text>
</svg>`;

const ensureSeedFoodImages = () => {
  if (!fs.existsSync(seedUploadsDir)) {
    fs.mkdirSync(seedUploadsDir, { recursive: true });
  }
  for (const dish of dishes) {
    const filePath = path.join(seedUploadsDir, dish.file);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, renderDishArtwork(dish), 'utf8');
    }
  }
};

module.exports = { ensureSeedFoodImages };
