const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

const isLoopbackUrl = (urlStr) => {
  if (!urlStr) return false;
  try {
    const parsed = new URL(urlStr, window.location.origin);
    return LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
};

/**
 * Resolves the REST API base URL dynamically:
 * - In production with an explicit non-localhost VITE_API_URL, uses that configured domain.
 * - In Vite dev (localhost or LAN mobile access), uses relative '/api' via Vite proxy so LAN & HTTPS tunnels work seamlessly.
 * - Otherwise matches the current page hostname on port 5000.
 */
export function resolveApiBaseUrl() {
  const configured = import.meta.env.VITE_API_URL;
  if (configured && configured.startsWith('/')) {
    return configured;
  }
  if (configured && !isLoopbackUrl(configured)) {
    return configured;
  }
  if (import.meta.env.DEV) {
    return '/api';
  }
  return `${window.location.protocol}//${window.location.hostname}:5000/api`;
}

/**
 * Resolves the Socket.IO server URL dynamically so LAN phones and localhost both connect without breaking.
 */
export function resolveSocketUrl() {
  const configured = import.meta.env.VITE_SOCKET_URL;
  if (configured && !isLoopbackUrl(configured)) {
    return configured;
  }
  if (import.meta.env.DEV) {
    return window.location.origin;
  }
  return `${window.location.protocol}//${window.location.hostname}:5000`;
}
