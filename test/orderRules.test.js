const test = require('node:test');
const assert = require('node:assert/strict');
const { canTransition, validateQuantity, validateCheckoutRequest } = require('../lib/orderRules');

test('checkout rejects malformed carts and unsupported payment methods', () => {
  const validId = '507f1f77bcf86cd799439011';
  assert.equal(validateCheckoutRequest([], 'cod'), 'Your cart must contain between 1 and 30 items.');
  assert.match(validateCheckoutRequest([{ productId: validId, quantity: 1 }], 'card'), /Choose simulated/);
  assert.match(validateCheckoutRequest([{ productId: 'not-an-id', quantity: 1 }], 'cod'), /invalid item/);
  assert.match(validateCheckoutRequest([{ productId: validId, quantity: 51 }], 'cod'), /invalid item/);
  assert.match(validateCheckoutRequest([
    { productId: validId, quantity: 30 }, { productId: validId, quantity: 21 }
  ], 'cod'), /Maximum quantity/);
  assert.equal(validateCheckoutRequest([{ productId: validId, quantity: 2 }], 'simulated-online'), null);
});

test('quantity bounds are integers between one and fifty', () => {
  assert.equal(validateQuantity(1), true);
  assert.equal(validateQuantity(50), true);
  assert.equal(validateQuantity(0), false);
  assert.equal(validateQuantity(1.5), false);
  assert.equal(validateQuantity(51), false);
});

test('order status transitions follow the kitchen workflow', () => {
  assert.equal(canTransition('Placed', 'Preparing'), true);
  assert.equal(canTransition('Preparing', 'Ready for Pickup'), true);
  assert.equal(canTransition('Ready for Pickup', 'Delivered'), true);
  assert.equal(canTransition('Placed', 'Delivered'), false);
  assert.equal(canTransition('Delivered', 'Preparing'), false);
  assert.equal(canTransition('Rejected', 'Preparing'), false);
});
