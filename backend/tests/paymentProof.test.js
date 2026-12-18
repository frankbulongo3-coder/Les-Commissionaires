const assert = require('node:assert/strict');
const { test } = require('node:test');
const { db } = require('../dist/db/index.js');
const { PaymentService } = require('../dist/services/paymentService.js');
const { PaymentController } = require('../dist/controllers/paymentController.js');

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

const makeFixture = () => ({
  users: [
    makeUser('client-1', ['customer']),
    makeUser('admin-1', ['admin', 'super_admin'])
  ],
  notifications: [],
  payments: [{
    id: 'pay-1',
    user_id: 'client-1',
    amount: 10,
    currency: 'USD',
    payment_method: 'mpesa',
    provider_reference: 'MPESA-CD-TEST',
    status: 'pending',
    created_at: timestamp
  }],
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

test('a payment screenshot can be submitted without an SMS transaction code', () => {
  const originalData = db.getData();
  const originalSave = db.save;
  db.save = () => {};
  try {
    db.data = makeFixture();
    const result = PaymentService.submitCustomerProof(
      'pay-1',
      'client-1',
      '',
      ['/uploads/proof-shot.png']
    );

    assert.equal(result.success, true);
    assert.equal(result.payment.status, 'processing');
    assert.deepEqual(result.payment.proof_urls, ['/uploads/proof-shot.png']);
    assert.ok(result.payment.proof_submitted_at);
    assert.equal(result.payment.external_tx_id, undefined);
    assert.equal(db.data.notifications.length, 1);
    assert.equal(db.data.notifications[0].user_id, 'admin-1');
    assert.equal(db.data.notifications[0].type, 'payment');
    assert.match(db.data.notifications[0].message, /1 capture/);
  } finally {
    db.data = originalData;
    db.save = originalSave;
  }
});

test('proof URL validation rejects arbitrary remote links and accepts screenshot uploads', () => {
  const originalData = db.getData();
  const originalSave = db.save;
  db.save = () => {};
  try {
    db.data = makeFixture();
    const rejected = PaymentService.submitCustomerProof(
      'pay-1',
      'client-1',
      '',
      ['https://evil.example/proof.png']
    );
    assert.equal(rejected.success, false);

    const response = makeResponse();
    PaymentController.submitProof({
      user: db.data.users[0],
      body: {
        payment_id: 'pay-1',
        proof_image_urls: ['/uploads/proof-2.jpg']
      }
    }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.success, true);
    assert.deepEqual(response.body.payment.proof_urls, ['/uploads/proof-2.jpg']);
  } finally {
    db.data = originalData;
    db.save = originalSave;
  }
});
