const crypto = require('crypto');

/**
 * Generates a short alphanumeric suffix for human-readable reference numbers.
 */
const randomSuffix = (length = 6) =>
  crypto.randomBytes(length).toString('hex').slice(0, length).toUpperCase();

const generateReservationCode = () => `RES-${randomSuffix(6)}`;
const generateOrderNumber = () => `ORD-${Date.now().toString().slice(-5)}${randomSuffix(3)}`;
const generateKotNumber = () => `KOT-${Date.now().toString().slice(-5)}${randomSuffix(3)}`;
const generateBillNumber = () => `BILL-${Date.now().toString().slice(-5)}${randomSuffix(3)}`;
const generatePaymentNumber = () => `PAY-${Date.now().toString().slice(-5)}${randomSuffix(3)}`;
const generateQrIdentifier = (tableNumber) =>
  `TBL-${String(tableNumber).replace(/\s+/g, '').toUpperCase()}-${randomSuffix(4)}`;

module.exports = {
  generateReservationCode,
  generateOrderNumber,
  generateKotNumber,
  generateBillNumber,
  generatePaymentNumber,
  generateQrIdentifier,
};
