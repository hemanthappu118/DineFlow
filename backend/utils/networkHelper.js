const os = require('os');
const config = require('../config/env');

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

/**
 * Returns true if the URL's hostname points to localhost / loopback.
 */
const isLoopbackUrl = (urlStr) => {
  try {
    const parsed = new URL(urlStr);
    return LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
};

/**
 * Detects the host machine's active private LAN IPv4 address (e.g. 192.168.x.x or 10.x.x.x)
 * so mobile devices on the same Wi-Fi network can open QR links.
 */
const getLanIp = () => {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] || []) {
      if (net.family === 'IPv4' && !net.internal && net.address) {
        candidates.push({ name, address: net.address });
      }
    }
  }

  const preferred = candidates.find(
    ({ address }) =>
      address.startsWith('192.168.') ||
      address.startsWith('10.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(address)
  );
  return (preferred || candidates[0] || {}).address || null;
};

/**
 * Extracts the frontend port from CLIENT_URL (defaults to 5173).
 */
const getFrontendPort = () => {
  try {
    const parsed = new URL(config.clientUrl);
    if (parsed.port) return parsed.port;
    return parsed.protocol === 'https:' ? '443' : '80';
  } catch {
    return '5173';
  }
};

/**
 * Builds the LAN-accessible frontend URL if a LAN IP is detected.
 */
const getLanClientUrl = () => {
  const lanIp = getLanIp();
  if (!lanIp) return null;
  const port = getFrontendPort();
  const proto = process.env.FRONTEND_HTTPS === 'true' ? 'https' : 'http';
  return port === '80' || port === '443' ? `${proto}://${lanIp}` : `${proto}://${lanIp}:${port}`;
};

/**
 * Resolves the active frontend base URL used when encoding QR code links.
 * Priority: explicit valid override -> non-'auto' QR_BASE_URL -> non-loopback CLIENT_URL -> LAN URL -> CLIENT_URL.
 */
const resolveQrBaseUrl = (overrideUrl = '') => {
  if (overrideUrl && /^https?:\/\/[^/\s]+/i.test(String(overrideUrl).trim())) {
    return String(overrideUrl).trim().replace(/\/+$/, '');
  }

  if (config.qrBaseUrl && config.qrBaseUrl.toLowerCase() !== 'auto') {
    return config.qrBaseUrl.replace(/\/+$/, '');
  }

  if (!isLoopbackUrl(config.clientUrl)) {
    return config.clientUrl.replace(/\/+$/, '');
  }

  const lanUrl = getLanClientUrl();
  if (lanUrl) {
    return lanUrl;
  }

  return config.clientUrl.replace(/\/+$/, '');
};

/**
 * Checks whether an incoming HTTP/Socket.IO Origin header is permitted.
 * Allows configured origins in all environments plus localhost & LAN IPs in non-production.
 */
const isAllowedOrigin = (origin) => {
  if (!origin) return true; // Non-browser tools, curl, server-to-server

  const allowed = new Set(
    [
      config.clientUrl,
      config.qrBaseUrl && config.qrBaseUrl.toLowerCase() !== 'auto' ? config.qrBaseUrl : null,
      ...config.corsOrigins,
    ]
      .filter(Boolean)
      .map((u) => u.replace(/\/+$/, ''))
  );

  const normalized = origin.replace(/\/+$/, '');
  if (allowed.has(normalized)) return true;

  if (config.nodeEnv !== 'production') {
    try {
      const { protocol, hostname } = new URL(normalized);
      if (protocol !== 'http:' && protocol !== 'https:') return false;
      if (
        LOOPBACK_HOSTS.has(hostname) ||
        hostname.startsWith('192.168.') ||
        hostname.startsWith('10.') ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(hostname)
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
};

module.exports = {
  getLanIp,
  getLanClientUrl,
  resolveQrBaseUrl,
  isAllowedOrigin,
};
