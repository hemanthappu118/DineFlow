const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from backend/.env
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const config = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dineflow',
  jwtSecret: process.env.JWT_SECRET || 'dineflow_dev_secret_key_change_in_prod_2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  qrBaseUrl: (process.env.QR_BASE_URL || 'auto').trim(),
  corsOrigins: (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  defaultTaxRate: parseFloat(process.env.DEFAULT_TAX_RATE) || 5,
  defaultServiceChargeRate: parseFloat(process.env.DEFAULT_SERVICE_CHARGE_RATE) || 5,
};

module.exports = config;
