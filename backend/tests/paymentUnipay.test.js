const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const timestamp = '2026-12-15T12:00:00.000Z';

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

const makeUser = (id, email, roles) => ({
  id,
  email,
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

function makeFixture() {
  return {
    users: [
      makeUser('cust-1', 'customer@example.cd', ['customer']),
      makeUser('agent-1', 'agent@example.cd', ['commissionaire', 'real_estate_agent']),
      makeUser('owner-1', 'owner@example.cd', ['property_owner', 'vehicle_seller']),
      makeUser('admin-1', 'admin@example.cd', ['admin', 'super_admin'])
    ],
    cities: [], neighborhoods: [],
    properties: [{
      id: 'prop-1', owner_id: 'owner-1', assigned_agent_id: 'agent-1',
      title: 'Maison test', slug: 'maison-test', description: 'Test', category: 'house',
      transaction_type: 'sale', price: 100000, currency: 'USD', city_id: 'city-goma',
      neighborhood_id: 'neigh-himbi', approximate_address: 'Goma', bedrooms: 3,
      bathrooms: 2, living_rooms: 1, kitchens: 1, property_surface_m2: 100,
      is_furnished: false, has_water: true, has_electricity: true, has_parking: true,
      road_accessibility: 'ok', status: 'published', is_featured: false, is_verified: true,
      visit_fee: 10, views_count: 0, images: [], created_at: timestamp, updated_at: timestamp
    }],
    vehicles: [], favorites: [], conversations: [], messages: [], offers: [],
    verification_documents: [], notifications: [], ratings: [], commissions: [],
    payments: [], audit_logs: [],
    bookings: [{
      id: 'book-1', booking_type: 'property_visit', listing_type: 'property',
      listing_id: 'prop-1', customer_id: 'cust-1', agent_id: 'agent-1', owner_id: 'owner-1',
      scheduled_date: '2026-12-16', scheduled_time_slot: '14:00 - 15:00',
      fee_amount: 10, currency: 'USD', payment_status: 'pending', booking_status: 'pending',
      location_disclosed: false, listing_title: 'Maison test',
      created_at: timestamp, updated_at: timestamp
    }],
    settings: {
      airtel_money_number: '+243999228985',
      mpesa_number: '+243810000001',
      orange_money_number: '+243890000001'
    }
  };
}

test('PaymentService initiates an Airtel collection through UniPayCongo and confirms it by status polling', async () => {
  const originalCwd = process.cwd();
  const originalNodePath = process.env.NODE_PATH;
  const originalFetch = global.fetch;
  const envKeys = [
    'NODE_ENV', 'JWT_SECRET', 'MYSQL_HOST', 'MYSQL_PORT', 'MYSQL_DATABASE',
    'MYSQL_USER', 'MYSQL_PASSWORD', 'DATABASE_URL', 'PORT'
  ];
  const originalEnv = new Map(envKeys.map(key => [key, process.env[key]]));
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lc-payment-unipay-'));

  try {
    const sourceDist = path.resolve(__dirname, '../dist');
    const tempDist = path.join(tempRoot, 'backend', 'dist');
    const tempData = path.join(tempRoot, 'backend', 'data');
    fs.mkdirSync(path.dirname(tempDist), { recursive: true });
    fs.mkdirSync(tempData, { recursive: true });
    fs.cpSync(sourceDist, tempDist, { recursive: true });
    fs.writeFileSync(path.join(tempData, 'database.json'), JSON.stringify(makeFixture(), null, 2), 'utf8');

    process.chdir(tempRoot);
    process.env.NODE_ENV = 'development';
    process.env.JWT_SECRET = 'test-jwt-secret-for-payment-unipay';
    process.env.MYSQL_HOST = '';
    process.env.MYSQL_PORT = '';
    process.env.MYSQL_DATABASE = '';
    process.env.MYSQL_USER = '';
    process.env.MYSQL_PASSWORD = '';
    process.env.DATABASE_URL = '';
    process.env.PORT = '6002';
    process.env.NODE_PATH = path.resolve(__dirname, '../node_modules');
    Module._initPaths();

    const { db } = require(path.join(tempDist, 'db', 'index.js'));
    const { config } = require(path.join(tempDist, 'config', 'index.js'));
    const { PaymentService } = require(path.join(tempDist, 'services', 'paymentService.js'));

    config.payments.unipay = {
      enabled: true,
      apiKey: 'test-api-key',
      baseUrl: 'https://api.unipaycongo.test',
      webhookSecret: '',
      status: 'active'
    };
    config.payments.airtelMoney.enabled = false;
    config.payments.pawapay.apiToken = '';
    config.payments.orangeMoney.enabled = false;

    const requests = [];
    global.fetch = async (url, init) => {
      const parsedBody = init?.body ? JSON.parse(String(init.body)) : null;
      requests.push({
        url: String(url),
        method: init?.method,
        headers: init?.headers,
        body: parsedBody
      });
      const target = String(url);
      if (target.endsWith('/v1/payment/initiate')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            transaction_id: 'tx-1',
            status: 'processing',
            amount: 10,
            fee: 0.5,
            net_amount: 9.5,
            currency: 'USD'
          })
        };
      }
      if (target.endsWith('/v1/payment/tx-1/status')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            transaction_id: 'tx-1',
            status: 'success',
            operator: 'airtel',
            direction: 'collect',
            amount: 10,
            fee: 0.5,
            net_amount: 9.5,
            currency: 'USD',
            phone: '+243999228985',
            reference: requests[0].body.reference
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({ error: 'NOT_FOUND' }) };
    };

    const initiated = await PaymentService.initiatePayment({
      userId: 'cust-1',
      bookingId: 'book-1',
      amount: 10,
      currency: 'USD',
      paymentMethod: 'airtel_money',
      customerPhone: '+243999228985'
    });

    assert.equal(initiated.providerStatus, 'unipay_pending');
    assert.equal(initiated.receiverNumber, undefined);
    assert.match(initiated.instructions, /Airtel Money/);
    assert.equal(initiated.payment.external_tx_id, 'tx-1');
    assert.equal(initiated.payment.metadata.unipay.transaction_id, 'tx-1');
    assert.equal(initiated.payment.metadata.unipay.sandbox, false);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, 'https://api.unipaycongo.test/v1/payment/initiate');
    assert.equal(requests[0].headers['X-API-Key'], 'test-api-key');
    assert.deepEqual(requests[0].body, {
      operator: 'airtel',
      direction: 'collect',
      phone: '+243999228985',
      amount: 10,
      currency: 'USD',
      reference: initiated.payment.provider_reference,
      metadata: {
        payment_id: initiated.payment.id,
        booking_id: 'book-1',
        user_id: 'cust-1',
        platform: 'Les Commissionaires'
      }
    });

    const synced = await PaymentService.syncExternalStatus(initiated.payment.id);
    assert.equal(synced.success, true);
    assert.equal(synced.unipayStatus, 'success');
    assert.equal(synced.payment.status, 'confirmed');
    assert.equal(synced.payment.metadata.unipay.status, 'success');
    assert.equal(requests.length, 2);
    assert.equal(requests[1].url, 'https://api.unipaycongo.test/v1/payment/tx-1/status');
    assert.equal(requests[1].headers['X-API-Key'], 'test-api-key');

    const booking = db.getData().bookings.find(item => item.id === 'book-1');
    assert.equal(booking.payment_status, 'confirmed');
    assert.equal(booking.booking_status, 'pending');
    assert.equal(booking.location_disclosed, false);
    assert.equal(db.getData().commissions.some(item => item.booking_id === 'book-1'), false);

    const { BookingController } = require(path.join(tempDist, 'controllers', 'bookingController.js'));
    const validationResponse = makeResponse();
    BookingController.updateStatus({
      user: db.getData().users.find(user => user.id === 'admin-1'),
      params: { id: 'book-1' },
      body: { booking_status: 'confirmed' }
    }, validationResponse);
    assert.equal(validationResponse.statusCode, 200);
    assert.equal(validationResponse.body.success, true);

    const validatedBooking = db.getData().bookings.find(item => item.id === 'book-1');
    assert.equal(validatedBooking.booking_status, 'confirmed');
    assert.equal(validatedBooking.location_disclosed, true);
    assert.ok(db.getData().commissions.some(item => item.booking_id === 'book-1'));
  } finally {
    global.fetch = originalFetch;
    process.chdir(originalCwd);
    fs.rmSync(tempRoot, { recursive: true, force: true });
    for (const [key, value] of originalEnv) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    if (originalNodePath === undefined) delete process.env.NODE_PATH;
    else process.env.NODE_PATH = originalNodePath;
    Module._initPaths();
  }
});
