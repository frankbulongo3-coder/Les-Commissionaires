const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const http = require('node:http');
const { test } = require('node:test');
const { UniPayService } = require('../dist/services/unipayService.js');
const { config } = require('../dist/config/index.js');

const listen = server => new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => resolve(server.address().port));
});

test('UniPayCongo phone normalization and webhook signature verification', () => {
  assert.equal(UniPayService.normalizePhone('+243999228985'), '+243999228985');
  assert.equal(UniPayService.normalizePhone('0999228985'), '+243999228985');
  assert.equal(UniPayService.normalizePhone('999228985'), '+243999228985');
  assert.equal(UniPayService.normalizePhone('243 999 228 985'), '+243999228985');
  assert.equal(UniPayService.normalizePhone('12345'), null);

  const rawBody = JSON.stringify({
    event: 'payment.status_update',
    timestamp: '2026-12-15T12:00:00.000Z',
    data: { transaction_id: 'tx-123', reference: 'ORDER-001', status: 'success' }
  });
  const secret = 'whsec_test_secret_for_signature';
  const signature = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
  assert.equal(UniPayService.verifyWebhookSignature(rawBody, signature, secret), true);
  assert.equal(UniPayService.verifyWebhookSignature(rawBody, signature, 'wrong-secret'), false);
  assert.equal(UniPayService.verifyWebhookSignature(rawBody, undefined, secret), false);
  assert.equal(UniPayService.verifyWebhookSignature(rawBody, 'sha256=deadbeef', secret), false);
});

test('UniPayCongo collection initiation and status polling use the v1 API contract', async () => {
  const requests = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      requests.push({
        method: req.method,
        url: req.url,
        apiKey: req.headers['x-api-key'],
        body: body ? JSON.parse(body) : null
      });
      res.setHeader('Content-Type', 'application/json');
      if (req.method === 'POST' && req.url === '/v1/payment/initiate') {
        res.statusCode = 201;
        res.end(JSON.stringify({
          transaction_id: 'tx-123',
          status: 'processing',
          amount: 5000,
          fee: 250,
          net_amount: 4750,
          currency: 'CDF'
        }));
        return;
      }
      if (req.method === 'GET' && req.url === '/v1/payment/tx-123/status') {
        res.statusCode = 200;
        res.end(JSON.stringify({
          transaction_id: 'tx-123',
          status: 'success',
          operator: 'airtel',
          direction: 'collect',
          amount: 5000,
          fee: 250,
          net_amount: 4750,
          currency: 'CDF',
          phone: '+243999228985',
          reference: 'ORDER-001'
        }));
        return;
      }
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'NOT_FOUND' }));
    });
  });

  const unipay = config.payments.unipay;
  const original = { ...unipay };
  const port = await listen(server);
  try {
    unipay.enabled = true;
    unipay.apiKey = 'test-api-key';
    unipay.baseUrl = `http://127.0.0.1:${port}`;

    const initiated = await UniPayService.initiateCollect({
      operator: 'airtel',
      phone: '+243999228985',
      amount: 100,
      currency: 'CDF',
      reference: 'ORDER-001',
      metadata: { booking_id: 'book-123' }
    });
    assert.equal(initiated.ok, true);
    assert.equal(initiated.data.transaction_id, 'tx-123');
    assert.equal(initiated.data.status, 'processing');
    assert.equal(requests.length, 1);
    assert.equal(requests[0].method, 'POST');
    assert.equal(requests[0].url, '/v1/payment/initiate');
    assert.equal(requests[0].apiKey, 'test-api-key');
    assert.deepEqual(requests[0].body, {
      operator: 'airtel',
      direction: 'collect',
      phone: '+243999228985',
      amount: 100,
      currency: 'CDF',
      reference: 'ORDER-001',
      metadata: { booking_id: 'book-123' }
    });

    const status = await UniPayService.getTransactionStatus('tx-123');
    assert.equal(status.ok, true);
    assert.equal(status.data.status, 'success');
    assert.equal(status.data.operator, 'airtel');
    assert.equal(requests.length, 2);
    assert.equal(requests[1].method, 'GET');
    assert.equal(requests[1].url, '/v1/payment/tx-123/status');
    assert.equal(requests[1].apiKey, 'test-api-key');
  } finally {
    Object.assign(unipay, original);
    await new Promise(resolve => server.close(resolve));
  }
});
