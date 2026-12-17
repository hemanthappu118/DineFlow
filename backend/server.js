const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const config = require('./config/env');
const connectDB = require('./config/db');
const { initSocket } = require('./sockets');
const { isAllowedOrigin } = require('./utils/networkHelper');
const {
  securityHeaders,
  sanitizeMongoInput,
  createRateLimiter,
} = require('./middleware/security');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);
const server = http.createServer(app);

// Initialize Socket.IO with the HTTP server
initSocket(server);

// Middleware: Enable CORS for configured frontend, LAN dev devices, or production origins
app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);

// Middleware: Parse incoming JSON and URL-encoded payloads + sanitize query operators
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeMongoInput);

// API Rate Limiter
app.use('/api', createRateLimiter({ windowMs: 60 * 1000, max: 400 }));

// Static hosting for uploaded menu item images
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Root welcome route
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to DineFlow Smart Restaurant Management System API',
    version: '1.0.0',
  });
});

// Health check route verifying Express and MongoDB status
app.get('/api/health', (req, res) => {
  const readyStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  const dbStateCode = mongoose.connection.readyState;

  res.status(dbStateCode === 1 ? 200 : 503).json({
    success: dbStateCode === 1,
    service: 'DineFlow Backend API',
    environment: config.nodeEnv,
    database: {
      status: readyStates[dbStateCode] || 'unknown',
      name: mongoose.connection.name || null,
      host: mongoose.connection.host || null,
      ...(dbStateCode !== 1 && {
        hint: 'MongoDB is disconnected. Start local mongod on port 27017 or configure MONGODB_URI in backend/.env.',
      }),
    },
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/menu', require('./routes/menuRoutes'));
app.use('/api/tables', require('./routes/tableRoutes'));
app.use('/api/reservations', require('./routes/reservationRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/bills', require('./routes/billingRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

// 404 & global error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Connect to MongoDB and start listening (auto-retries if MongoDB is temporarily offline)
const startServer = async () => {
  await connectDB({ exitOnFail: false });
  server.listen(config.port, () => {
    console.log(
      `[DineFlow Server] Running in ${config.nodeEnv} mode on http://localhost:${config.port}`
    );
  });
};

startServer();
