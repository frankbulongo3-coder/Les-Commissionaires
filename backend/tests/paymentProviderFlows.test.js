const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { test } = require('node:test');

process.env.NODE_ENV = 'test';
process.env.MYSQL_HOST = '';
process.env.MYSQL_PORT = '';
process.env.MYSQL_DATABASE = '';
process.env.MYSQL_USER = '';
process.env.MYSQL_PASSWORD = '';
process.env.DATABASE_URL = '';

const { db } = require('../dist/db/index.js');
const { config } = require('../dist/config/index.js');
const { PaymentController } = require('../dist/controllers/paymentController.js');
const { BookingController } = require('../dist/controllers/bookingController.js');

const timestamp = '2026-12-15T12:00:00.000Z';

const makeUser = (id, roles = ['customer']) => ({
  id,
  email: `${id}@example.cd`,
  phone: '+243999228985',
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

const makeFixture = (bookingStatus = 'pending') => ({
  users: [
    makeUser('customer-1'),
    makeUser('customer-2'),
    makeUser('agent-1', ['commissionaire']),
    makeUser('admin-1', ['admin', 'super_admin'])
  ],
  bookings: [{
    id: 'book-1',
    booking_type: 'property_visit',
    listing_type: 'property',
    listing_id: 'property-1',
    customer_id: 'customer-1',
    agent_id: 'agent-1',
    owner_id: 'owner-1',
    fee_amount: 10,
    currency: 'USD',
    payment_status: 'pending',
    booking_status: bookingStatus,
    location_disclosed: bookingStatus === 'confirmed',
    listing_title: 'Maison test',
    created_at: timestamp,
    updated_at: timestamp
  }],
  payments: [{
    id: 'pay-1',
    user_id: 'customer-1',
    booking_id: 'book-1',
    amount: 10,
    currency: 'USD',
    payment_method: 'mpesa',
    provider_reference: 'MPESA-CD-12345678',
    status: 'pending',
    created_at: timestamp
  }],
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

async function withFixture(fn, bookingStatus) {
  const originalData = db.getData();
  const originalSave = db.save;
  const originalFetch = global.fetch;
  const originalPawapay = { ...config.payments.pawapay };
  const originalUnipay = { ...config.payments.unipay };
  db.save = () => {};
  db.data = makeFixture(bookingStatus);
  config.payments.pawapay.apiToken = 'test-token';
  config.payments.pawapay.baseUrl = 'https://api.pawapay.test';

  try {
    await fn();
  } finally {
    db.data = originalData;
    db.save = originalSave;
    global.fetch = originalFetch;
    Object.assign(config.payments.pawapay, originalPawapay);
    Object.assign(config.payments.unipay, originalUnipay);
  }
}

const callback = body => {
  const response = makeResponse();
  return PaymentController.pawapayCallback({ body }, response).then(() => response);
};

test('PawaPay callback cannot confirm payments without configured provider verification', async () => {
  await withFixture(async () => {
    config.payments.pawapay.apiToken = '';
    const response = await callback({
      depositId: 'pay-1',
      status: 'COMPLETED',
      providerTransactionId: 'unverified-tx'
    });

    assert.equal(response.statusCode, 503);
    assert.equal(db.getData().payments[0].status, 'pending');
    assert.equal(db.getData().payments[0].external_tx_id, undefined);
  });
});

test('PawaPay callback trusts the queried provider status and processes duplicate success idempotently', async () => {
  await withFixture(async () => {
    const requests = [];
    global.fetch = async (url, init) => {
      requests.push({ url: String(url), init });
      return {
        ok: true,
        status: 200,
        json: async () => [{
          depositId: 'pay-1',
          status: 'COMPLETED',
          amount: '10.00',
          currency: 'USD',
          providerTransactionId: 'provider-tx-1'
        }]
      };
    };

    const first = await callback({
      depositId: 'pay-1',
      status: 'FAILED',
      providerTransactionId: 'untrusted-tx'
    });

    const bookingResponse = makeResponse();
    BookingController.updateStatus({
      user: db.getData().users.find(user => user.id === 'agent-1'),
      params: { id: 'book-1' },
      body: { booking_status: 'confirmed' }
    }, bookingResponse);
    const second = await callback({ depositId: 'pay-1', status: 'COMPLETED' });

    const data = db.getData();
    assert.equal(first.statusCode, 200);
    assert.equal(first.body.payment.status, 'confirmed');
    assert.equal(second.body.payment.status, 'confirmed');
    assert.equal(data.payments[0].external_tx_id, 'provider-tx-1');
    assert.equal(data.bookings[0].payment_status, 'confirmed');
    assert.equal(bookingResponse.statusCode, 200);
    assert.equal(data.bookings[0].booking_status, 'confirmed');
    assert.equal(data.bookings[0].location_disclosed, true);
    assert.equal(data.commissions.filter(commission => commission.booking_id === 'book-1').length, 1);
    assert.equal(data.audit_logs.filter(log => log.action === 'PAYMENT_STATUS_UPDATE').length, 1);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, 'https://api.pawapay.test/deposits/pay-1');
  }, 'pending');
});

test('UniPay webhook rejects a signed success event with a mismatched amount', async () => {
  await withFixture(async () => {
    const secret = 'test-unipay-webhook-secret';
    config.payments.unipay.webhookSecret = secret;
    const rawBody = JSON.stringify({
      event: 'payment.status_update',
      data: {
        reference: 'MPESA-CD-12345678',
        transaction_id: 'unipay-tx-1',
        direction: 'collect',
        status: 'success',
        amount: '100.00',
        currency: 'USD'
      }
    });
    const signature = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    const response = makeResponse();
    PaymentController.unipayWebhook({
      body: JSON.parse(rawBody),
      rawBody: Buffer.from(rawBody),
      get: name => name === 'x-unipay-signature' ? signature : undefined
    }, response);

    assert.equal(response.statusCode, 400);
    assert.equal(db.getData().payments[0].status, 'pending');
    assert.equal(db.getData().bookings[0].payment_status, 'pending');
  });
});

test('PawaPay status mismatch does not confirm or mutate the payment', async () => {
  await withFixture(async () => {
    global.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        depositId: 'pay-1',
        status: 'COMPLETED',
        amount: '100.00',
        currency: 'USD',
        providerTransactionId: 'provider-tx-1'
      })
    });

    const response = await callback({ depositId: 'pay-1', status: 'COMPLETED' });
    assert.equal(response.statusCode, 502);
    assert.equal(db.getData().payments[0].status, 'pending');
    assert.equal(db.getData().payments[0].external_tx_id, undefined);
    assert.equal(db.getData().bookings[0].payment_status, 'pending');
  });
});

test('PawaPay failure is recorded and a later success cannot reverse the terminal state', async () => {
  await withFixture(async () => {
    let providerStatus = 'FAILED';
    global.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        depositId: 'pay-1',
        status: providerStatus,
        amount: '10.00',
        currency: 'USD'
      })
    });

    const failed = await callback({ depositId: 'pay-1', status: 'COMPLETED' });
    assert.equal(failed.statusCode, 200);
    assert.equal(failed.body.payment.status, 'failed');
    assert.equal(db.getData().bookings[0].payment_status, 'pending');

    providerStatus = 'COMPLETED';
    const reversal = await callback({ depositId: 'pay-1', status: 'COMPLETED' });
    assert.equal(reversal.statusCode, 502);
    assert.equal(db.getData().payments[0].status, 'failed');
    assert.equal(db.getData().bookings[0].payment_status, 'pending');
  });
});

test('PawaPay checkout is restricted to the payment owner and permits an owned pending payment', async () => {
  await withFixture(async () => {
    let requestCount = 0;
    global.fetch = async () => {
      requestCount += 1;
      return {
        ok: true,
        status: 201,
        json: async () => ({ redirectUrl: 'https://checkout.pawapay.test/session' })
      };
    };

    const unauthorized = makeResponse();
    await PaymentController.createCheckout({
      user: db.getData().users.find(user => user.id === 'customer-2'),
      body: { payment_id: 'pay-1' }
    }, unauthorized);
    assert.equal(unauthorized.statusCode, 404);
    assert.equal(requestCount, 0);

    const authorized = makeResponse();
    await PaymentController.createCheckout({
      user: db.getData().users.find(user => user.id === 'customer-1'),
      body: { payment_id: 'pay-1' }
    }, authorized);
    assert.equal(authorized.statusCode, 200);
    assert.equal(authorized.body.redirectUrl, 'https://checkout.pawapay.test/session');
    assert.equal(requestCount, 1);

    db.getData().payments[0].status = 'confirmed';
    const alreadyPaid = makeResponse();
    await PaymentController.createCheckout({
      user: db.getData().users.find(user => user.id === 'customer-1'),
      body: { payment_id: 'pay-1' }
    }, alreadyPaid);
    assert.equal(alreadyPaid.statusCode, 409);
    assert.equal(requestCount, 1);
  });
});
