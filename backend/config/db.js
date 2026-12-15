const mongoose = require('mongoose');
const config = require('./env');

/**
 * Establishes connection to MongoDB using Mongoose.
 * Exits the process with status code 1 if the initial connection fails.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(config.mongoUri);
    console.log(
      `[MongoDB] Connected successfully -> Host: ${conn.connection.host}, DB: ${conn.connection.name}`
    );
    return conn;
  } catch (error) {
    console.error(`[MongoDB] Connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
