const { Server } = require('socket.io');
const config = require('../config/env');

let ioInstance = null;

/**
 * Initializes Socket.IO on the HTTP server.
 * Role-based authentication and rooms will be attached in the real-time milestone.
 */
const initSocket = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: config.clientUrl,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  ioInstance.on('connection', (socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    socket.on('disconnect', (reason) => {
      console.log(`[Socket.IO] Client disconnected (${socket.id}): ${reason}`);
    });
  });

  return ioInstance;
};

/**
 * Returns the active Socket.IO instance so controllers/services can emit events.
 */
const getIO = () => {
  if (!ioInstance) {
    throw new Error('Socket.IO has not been initialized yet.');
  }
  return ioInstance;
};

module.exports = {
  initSocket,
  getIO,
};
