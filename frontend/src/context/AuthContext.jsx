import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

const readStoredUser = () => {
  try {
    const cached = localStorage.getItem('dineflow_user');
    return cached ? JSON.parse(cached) : null;
  } catch {
    localStorage.removeItem('dineflow_user');
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem('dineflow_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('dineflow_token')));

  const saveSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem('dineflow_token', nextToken);
    localStorage.setItem('dineflow_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('dineflow_token');
    localStorage.removeItem('dineflow_user');
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const verifyToken = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await authService.getMe();
        setUser(res.user);
        localStorage.setItem('dineflow_user', JSON.stringify(res.user));
      } catch {
        logout();
      } finally {
        setLoading(false);
      }
    };
    verifyToken();
  }, [token, logout]);

  const login = async (credentials) => {
    const res = await authService.login(credentials);
    saveSession(res.token, res.user);
    return res.user;
  };

  const register = async (payload) => {
    const res = await authService.register(payload);
    saveSession(res.token, res.user);
    return res.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuthContext = () => useContext(AuthContext);
