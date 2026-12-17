const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');
const { isAllowedOrigin } = require('../utils/networkHelper');

let ioInstance = null;

/**
 * Initializes Socket.IO on the HTTP server with optional JWT authentication.
 * - Authenticated staff join role-specific rooms (role:kitchen, role:waiter, role:admin).
 * - Customers and guests can subscribe to specific order:<id> or table:<id> rooms for live updates.
 */
const initSocket = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isAllowedOrigin(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Socket origin not allowed by CORS'));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  // Handshake middleware: attach user info when a valid JWT is provided
  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (token) {
        const decoded = jwt.verify(token, config.jwtSecret);
        const user = await User.findById(decoded.id).select('_id name role isActive');
        if (user && user.isActive) {
          socket.user = {
            id: user._id.toString(),
            name: user.name,
            role: user.role,
          };
        }
      }
    } catch {
      // Allow anonymous guest connections for QR live order tracking
    }
    next();
  });

  ioInstance.on('connection', (socket) => {
    if (socket.user) {
      socket.join(`user:${socket.user.id}`);
      socket.join(`role:${socket.user.role}`);
      console.log(`[Socket.IO] ${socket.user.role} connected: ${socket.user.name} (${socket.id})`);
    } else {
      console.log(`[Socket.IO] Guest client connected: ${socket.id}`);
    }

    // Allow customer/guest to track a specific order in real time
    socket.on('join:order', (orderId) => {
      if (orderId) {
        socket.join(`order:${orderId}`);
      }
    });

    // Allow table subscribers to listen for table updates
    socket.on('join:table', (tableId) => {
      if (tableId) {
        socket.join(`table:${tableId}`);
      }
    });

    socket.on('disconnect', (reason) => {
      console.log(`[Socket.IO] Client disconnected (${socket.id}): ${reason}`);
    });
  });

  return ioInstance;
};

/**
 * Returns the active Socket.IO instance.
 */
const getIO = () => ioInstance;

/**
 * Safely emits an event to specific rooms or all connected clients.
 */
const emitSocketEvent = (rooms, eventName, payload) => {
  if (!ioInstance) return;

  if (!rooms || (Array.isArray(rooms) && rooms.length === 0)) {
    ioInstance.emit(eventName, payload);
    return;
  }

  const targetRooms = Array.isArray(rooms) ? rooms : [rooms];
  let emitter = ioInstance;
  for (const room of targetRooms) {
    emitter = emitter.to(room);
  }
  emitter.emit(eventName, payload);
};

module.exports = {
  initSocket,
  getIO,
  emitSocketEvent,
};
