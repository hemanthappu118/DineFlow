const mongoose = require('mongoose');
const config = require('./env');

const RETRY_INTERVAL_MS = 5000;

/**
 * Establishes connection to MongoDB using Mongoose.
 * Provides clear diagnostics for ECONNREFUSED and retries in background
 * when exitOnFail is false so the backend recovers once MongoDB is started.
 */
const connectDB = async ({ exitOnFail = false } = {}) => {
  try {
    const conn = await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(
      `[MongoDB] Connected successfully -> Host: ${conn.connection.host}, DB: ${conn.connection.name}`
    );
    return conn;
  } catch (error) {
    console.error(`[MongoDB] Connection error: ${error.message}`);
    if (error.message.includes('ECONNREFUSED')) {
      console.error(
        `[MongoDB] Hint: Could not reach MongoDB at ${config.mongoUri}.` +
          '\n          Start local MongoDB with: mongod --dbpath C:\\data\\db --bind_ip 127.0.0.1 --port 27017' +
          '\n          Or configure a MongoDB Atlas URI in backend/.env'
      );
    }

    if (exitOnFail) {
      process.exit(1);
    }

    console.log(`[MongoDB] Retrying connection in ${RETRY_INTERVAL_MS / 1000}s...`);
    setTimeout(() => {
      connectDB({ exitOnFail: false });
    }, RETRY_INTERVAL_MS);
    return null;
  }
};

module.exports = connectDB;
