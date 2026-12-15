const QRCode = require('qrcode');
const config = require('../config/env');

/**
 * Builds the frontend menu URL encoded inside a table's QR code
 * and renders it as a base64 PNG data URL.
 */
const generateTableQrDataUrl = async (qrIdentifier) => {
  const menuUrl = `${config.clientUrl.replace(/\/$/, '')}/scan/${encodeURIComponent(qrIdentifier)}`;
  const qrCodeDataUrl = await QRCode.toDataURL(menuUrl, {
    width: 320,
    margin: 2,
    color: {
      dark: '#0B1120',
      light: '#FFFFFF',
    },
  });
  return { menuUrl, qrCodeDataUrl };
};

module.exports = {
  generateTableQrDataUrl,
};
