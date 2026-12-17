import axios from 'axios';
import { resolveApiBaseUrl } from '../utils/networkConfig';

const API_BASE_URL = resolveApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Attach JWT token automatically if present in localStorage
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('dineflow_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
