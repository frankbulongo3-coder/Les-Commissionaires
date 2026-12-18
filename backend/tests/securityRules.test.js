const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  canTransitionBooking,
  canTransitionPayment,
  canUpdateBooking,
  isAllowedCorsOrigin,
  isBookingStatus,
  isPaymentStatus,
  matchesSecret,
  pickAllowedFields
} = require('../dist/utils/securityRules.js');

test('payment verification only permits valid forward transitions', () => {
  assert.equal(isPaymentStatus('confirmed'), true);
  assert.equal(isPaymentStatus('complete'), false);
  assert.equal(canTransitionPayment('pending', 'confirmed', 'provider'), true);
  assert.equal(canTransitionPayment('pending', 'failed', 'provider'), true);
  assert.equal(canTransitionPayment('confirmed', 'failed', 'provider'), false);
  assert.equal(canTransitionPayment('confirmed', 'refunded', 'admin'), true);
  assert.equal(canTransitionPayment('pending', 'refunded', 'admin'), false);
});

test('booking transitions reject payment-style bypasses and terminal reversals', () => {
  assert.equal(isBookingStatus('confirmed'), true);
  assert.equal(isBookingStatus('paid'), false);
  assert.equal(canTransitionBooking('pending', 'confirmed'), true);
  assert.equal(canTransitionBooking('cancelled', 'confirmed'), false);
  assert.equal(canTransitionBooking('completed', 'cancelled'), false);
});

test('only booking participants, the assigned agent, or administrators can update', () => {
  const booking = { customer_id: 'customer', owner_id: 'owner', agent_id: 'agent' };
  assert.equal(canUpdateBooking('stranger', ['customer'], booking), false);
  assert.equal(canUpdateBooking('customer', ['customer'], booking), true);
  assert.equal(canUpdateBooking('agent', ['commissionaire'], booking), true);
  assert.equal(canUpdateBooking('agent', ['customer'], booking), false);
  assert.equal(canUpdateBooking('admin', ['admin'], booking), true);
});

test('listing update selection excludes fields outside the explicit allowlist', () => {
  const updates = pickAllowedFields(
    { title: 'Updated', owner_id: 'attacker', assigned_agent_id: 'attacker', status: 'published', is_verified: true },
    ['title', 'description']
  );
  assert.deepEqual(updates, { title: 'Updated' });
});

test('CORS policy accepts only configured or same-origin requests', () => {
  const allowed = ['https://app.example'];
  assert.equal(isAllowedCorsOrigin(undefined, false, allowed), true);
  assert.equal(isAllowedCorsOrigin('https://app.example', false, allowed), true);
  assert.equal(isAllowedCorsOrigin('https://evil.example', false, allowed), false);
  assert.equal(isAllowedCorsOrigin('https://same.example', true, allowed), true);
});

test('secret comparison requires an exact match', () => {
  assert.equal(matchesSecret('configured-secret', 'configured-secret'), true);
  assert.equal(matchesSecret('configured-secret', 'wrong-secret'), false);
  assert.equal(matchesSecret('configured-secret', ''), false);
});
