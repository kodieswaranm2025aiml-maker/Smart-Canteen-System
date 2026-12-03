const mongoose = require('mongoose');

const transitions = {
  Placed: ['Preparing', 'Rejected'],
  Preparing: ['Ready for Pickup', 'Rejected'],
  'Ready for Pickup': ['Delivered'],
  Delivered: [],
  Rejected: []
};

function canTransition(from, to) {
  return Boolean(transitions[from] && transitions[from].includes(to));
}

function validateQuantity(value) {
  return Number.isInteger(value) && value > 0 && value <= 50;
}

function validateCheckoutRequest(items, paymentMethod) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) return 'Your cart must contain between 1 and 30 items.';
  if (!['simulated-online', 'cod'].includes(paymentMethod)) return 'Choose simulated online checkout or cash on delivery.';
  for (const item of items) {
    if (!item || !mongoose.isValidObjectId(item.productId) || !validateQuantity(item.quantity)) {
      return 'Cart contains an invalid item or quantity.';
    }
  }
  const totals = new Map();
  for (const item of items) {
    const key = String(item.productId);
    totals.set(key, (totals.get(key) || 0) + item.quantity);
  }
  if ([...totals.values()].some(quantity => !validateQuantity(quantity))) return 'Maximum quantity per item is 50.';
  return null;
}

module.exports = { canTransition, validateQuantity, validateCheckoutRequest };

