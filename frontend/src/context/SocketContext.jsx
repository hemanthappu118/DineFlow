import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuthContext } from './AuthContext';
import { resolveSocketUrl } from '../utils/networkConfig';

const SocketContext = createContext(null);

const SOCKET_URL = resolveSocketUrl();

export function SocketProvider({ children }) {
  const { token } = useAuthContext();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const newSocket = io(SOCKET_URL, {
      auth: token ? { token } : {},
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
    });

    newSocket.on('connect', () => setConnected(true));
    newSocket.on('disconnect', () => setConnected(false));

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, [token]);

  const joinOrderRoom = useCallback(
    (orderId) => {
      if (socket && orderId) {
        socket.emit('join:order', orderId);
      }
    },
    [socket]
  );

  const joinTableRoom = useCallback(
    (tableId) => {
      if (socket && tableId) {
        socket.emit('join:table', tableId);
      }
    },
    [socket]
  );

  return (
    <SocketContext.Provider value={{ socket, connected, joinOrderRoom, joinTableRoom }}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocketContext = () => useContext(SocketContext);
