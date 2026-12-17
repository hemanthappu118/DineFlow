const QRCode = require('qrcode');
const { resolveQrBaseUrl, getLanClientUrl } = require('./networkHelper');

/**
 * Builds the frontend menu URL encoded inside a table's QR code
 * and renders it as a base64 PNG data URL.
 */
const generateTableQrDataUrl = async (qrIdentifier, baseUrlOverride = '') => {
  const baseUrl = resolveQrBaseUrl(baseUrlOverride);
  const menuUrl = `${baseUrl}/scan/${encodeURIComponent(qrIdentifier)}`;
  const qrCodeDataUrl = await QRCode.toDataURL(menuUrl, {
    width: 320,
    margin: 2,
    color: {
      dark: '#0B1120',
      light: '#FFFFFF',
    },
  });
  return { menuUrl, qrCodeDataUrl, qrBaseUrl: baseUrl };
};

/**
 * Generates a dedicated Reservation QR code linking guests directly to the
 * restaurant table reservation workflow.
 */
const generateReservationQrDataUrl = async (baseUrlOverride = '') => {
  const baseUrl = resolveQrBaseUrl(baseUrlOverride);
  const reservationUrl = `${baseUrl}/reserve?source=qr`;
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
    qrBaseUrl: baseUrl,
    lanUrl: getLanClientUrl(),
    qrCodeDataUrl,
  };
};

/**
 * Generates a booking-specific check-in QR code encoding the reservation lookup URL
 * (kept strictly separate from permanent restaurant table ordering QRs).
 */
const generateBookingQrDataUrl = async (reservationCode, baseUrlOverride = '') => {
  const baseUrl = resolveQrBaseUrl(baseUrlOverride);
  const lookupUrl = `${baseUrl}/reservation-lookup?code=${encodeURIComponent(reservationCode)}`;
  const qrCodeDataUrl = await QRCode.toDataURL(lookupUrl, {
    width: 260,
    margin: 2,
    color: {
      dark: '#0B1120',
      light: '#FFFFFF',
    },
  });
  return { lookupUrl, qrCodeDataUrl };
};

module.exports = {
  generateTableQrDataUrl,
  generateReservationQrDataUrl,
  generateBookingQrDataUrl,
};
