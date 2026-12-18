const assert = require('node:assert/strict');
const { test } = require('node:test');
const { db } = require('../dist/db/index.js');
const { BookingController } = require('../dist/controllers/bookingController.js');

const timestamp = '2026-12-15T12:00:00.000Z';

const makeUser = (id, roles) => ({
  id,
  email: `${id}@example.cd`,
  phone: '+243999228985',
  password_hash: 'x',
  full_name: id,
  city: 'Goma',
  preferred_language: 'fr',
  preferred_currency: 'USD',
  kyc_status: 'verified',
  is_active: true,
  roles,
  created_at: timestamp,
  updated_at: timestamp
});

const makeBooking = (overrides = {}) => ({
  id: 'book-1',
  booking_type: 'property_visit',
  listing_type: 'property',
  listing_id: 'prop-1',
  customer_id: 'customer-1',
  agent_id: 'agent-1',
  owner_id: 'owner-1',
  scheduled_date: '2026-12-16',
  scheduled_time_slot: '14:00 - 15:00',
  fee_amount: 10,
  currency: 'USD',
  payment_status: 'confirmed',
  booking_status: 'pending',
  location_disclosed: false,
  listing_title: 'Maison test',
  customer_name: 'Client Test',
  ...overrides
});

const makeFixture = (booking = makeBooking()) => ({
  users: [
    makeUser('admin-1', ['admin', 'super_admin']),
    makeUser('agent-1', ['commissionaire', 'real_estate_agent']),
    makeUser('customer-1', ['customer']),
    makeUser('owner-1', ['property_owner'])
  ],
  bookings: [booking],
  commissions: [],
  notifications: [],
  audit_logs: [],
  settings: {}
});

const makeResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

function withFixture(fn, booking) {
  const originalData = db.getData();
  const originalSave = db.save;
  db.save = () => {};
  try {
    db.data = makeFixture(booking);
    fn();
  } finally {
    db.data = originalData;
    db.save = originalSave;
  }
}

function validateAs(user, bookingId = 'book-1') {
  const response = makeResponse();
  BookingController.updateStatus({
    user,
    params: { id: bookingId },
    body: { booking_status: 'confirmed' }
  }, response);
  return response;
}

test('the assigned commissionnaire can validate a paid visit, unlock location and create commission', () => {
  withFixture(() => {
    const agent = db.getData().users.find(user => user.id === 'agent-1');
    const response = validateAs(agent);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.success, true);

    const booking = db.getData().bookings[0];
    assert.equal(booking.booking_status, 'confirmed');
    assert.equal(booking.location_disclosed, true);
    assert.equal(db.getData().commissions.filter(item => item.booking_id === booking.id).length, 1);
  });
});

test('an administrator can validate a paid visit', () => {
  withFixture(() => {
    const admin = db.getData().users.find(user => user.id === 'admin-1');
    const response = validateAs(admin);
    assert.equal(response.statusCode, 200);
    assert.equal(db.getData().bookings[0].booking_status, 'confirmed');
    assert.equal(db.getData().bookings[0].location_disclosed, true);
  });
});

test('a visit cannot be validated until payment is confirmed', () => {
  withFixture(() => {
    const agent = db.getData().users.find(user => user.id === 'agent-1');
    const response = validateAs(agent);
    assert.equal(response.statusCode, 400);
    assert.match(response.body.error, /paiement/i);
    assert.equal(db.getData().bookings[0].booking_status, 'pending');
  }, makeBooking({ payment_status: 'pending' }));
});

test('a property owner cannot validate the visit', () => {
  withFixture(() => {
    const owner = db.getData().users.find(user => user.id === 'owner-1');
    const response = validateAs(owner);
    assert.equal(response.statusCode, 403);
    assert.equal(db.getData().bookings[0].booking_status, 'pending');
  });
});
