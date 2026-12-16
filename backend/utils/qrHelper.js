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

/**
 * Generates a dedicated Reservation QR code linking guests directly to the
 * restaurant table reservation workflow.
 */
const generateReservationQrDataUrl = async () => {
  const reservationUrl = `${config.clientUrl.replace(/\/$/, '')}/reserve?source=qr`;
  const qrCodeDataUrl = await QRCode.toDataURL(reservationUrl, {
    width: 320,
    margin: 2,
    color: {
      dark: '#0B1120',
      light: '#FFFFFF',
    },
  });
  return {
    qrIdentifier: 'DINEFLOW-RESERVE',
    reservationUrl,
    qrCodeDataUrl,
  };
};

module.exports = {
  generateTableQrDataUrl,
  generateReservationQrDataUrl,
};
