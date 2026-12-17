import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Optional HTTPS configuration for testing mobile camera getUserMedia over LAN.
 * Enable by setting VITE_HTTPS=true and placing key.pem/cert.pem in frontend/certs/
 * or setting VITE_HTTPS_KEY / VITE_HTTPS_CERT paths.
 */
function resolveHttpsConfig() {
  if (process.env.VITE_HTTPS !== 'true' && !process.env.VITE_HTTPS_CERT) {
    return false;
  }
  const keyPath = process.env.VITE_HTTPS_KEY || path.resolve(__dirname, 'certs/key.pem');
  const certPath = process.env.VITE_HTTPS_CERT || path.resolve(__dirname, 'certs/cert.pem');
  if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
    return {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath),
    };
  }
  return false;
}

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: parseInt(process.env.VITE_PORT, 10) || 5173,
    https: resolveHttpsConfig(),
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
