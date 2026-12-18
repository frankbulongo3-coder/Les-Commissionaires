const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  getFinishedFinanceSummary,
  getUserFinanceSummary
} = require('../dist/utils/financeSummary.js');
const { db } = require('../dist/db/index.js');
const { AdminController } = require('../dist/controllers/adminController.js');

const timestamp = '2026-12-15T12:00:00.000Z';
const admin = {
  id: 'admin-1',
  email: 'admin@example.cd',
  roles: ['admin', 'super_admin'],
  created_at: timestamp
};

const makeFixture = () => ({
  users: [admin],
  properties: [],
  vehicles: [],
  bookings: [
    {
      id: 'b-finished', customer_id: 'client-1', agent_id: 'agent-1', owner_id: 'owner-1',
      booking_status: 'confirmed', payment_status: 'confirmed', fee_amount: 10, currency: 'USD'
    },
    {
      id: 'b-completed', customer_id: 'client-2', agent_id: 'agent-1', owner_id: 'owner-2',
      booking_status: 'completed', payment_status: 'confirmed', fee_amount: 15, currency: 'USD'
    },
    {
      id: 'b-pending-payment', customer_id: 'client-1', agent_id: 'agent-1',
      booking_status: 'confirmed', payment_status: 'pending', fee_amount: 20, currency: 'USD'
    },
    {
      id: 'b-pending-validation', customer_id: 'client-1', agent_id: 'agent-1',
      booking_status: 'pending', payment_status: 'confirmed', fee_amount: 20, currency: 'USD'
    },
    {
      id: 'b-cancelled', customer_id: 'client-1', agent_id: 'agent-1',
      booking_status: 'cancelled', payment_status: 'confirmed', fee_amount: 20, currency: 'USD'
    }
  ],
  payments: [
    { id: 'p1', user_id: 'client-1', booking_id: 'b-finished', status: 'confirmed', amount: 10, currency: 'USD' },
    { id: 'p2', user_id: 'client-2', booking_id: 'b-completed', status: 'confirmed', amount: 42750, currency: 'CDF' },
    { id: 'p3', user_id: 'client-1', booking_id: 'b-pending-payment', status: 'confirmed', amount: 20, currency: 'USD' },
    { id: 'p4', user_id: 'client-1', booking_id: 'b-pending-validation', status: 'confirmed', amount: 20, currency: 'USD' },
    { id: 'p5', user_id: 'client-1', booking_id: 'b-finished', status: 'pending', amount: 10, currency: 'USD' },
    { id: 'p6', user_id: 'client-1', booking_id: 'b-cancelled', status: 'confirmed', amount: 20, currency: 'USD' },
    { id: 'p7', user_id: 'client-1', status: 'confirmed', amount: 50, currency: 'USD' }
  ],
  commissions: [
    {
      id: 'c1', booking_id: 'b-finished', agent_id: 'agent-1', total_commission_amount: 10,
      platform_amount: 3, agent_amount: 7, status: 'approved', currency: 'USD'
    },
    {
      id: 'c2', booking_id: 'b-completed', agent_id: 'agent-1', total_commission_amount: 15,
      platform_amount: 4.5, agent_amount: 10.5, status: 'paid', currency: 'USD'
    },
    {
      id: 'c3', booking_id: 'b-pending-validation', agent_id: 'agent-1', total_commission_amount: 20,
      platform_amount: 6, agent_amount: 14, status: 'approved', currency: 'USD'
    }
  ],
  verification_documents: [],
  settings: { exchange_rate_usd_to_cdf: 2850 }
});

test('finance totals include only finalized deals (confirmed payment + validated/completed visit)', () => {
  const summary = getFinishedFinanceSummary(makeFixture());
  assert.equal(summary.finished_deals, 2);
  assert.equal(summary.total_payments, 2);
  assert.equal(summary.total_revenue, 25);
  assert.equal(summary.total_commissions, 25);
  assert.equal(summary.platform_net_earnings, 7.5);
  assert.equal(summary.agent_payouts, 10.5);
  assert.equal(summary.pending_agent_payouts, 7);
});

test('user finance summary counts only their finalized visits and commissions', () => {
  const data = makeFixture();
  const clientSummary = getUserFinanceSummary(data, 'client-1');
  assert.equal(clientSummary.finished_deals, 1);
  assert.equal(clientSummary.paid_visit_fees, 10);
  assert.equal(clientSummary.commissions_earned, 0);
  assert.equal(clientSummary.activity_total, 10);

  const agentSummary = getUserFinanceSummary(data, 'agent-1');
  assert.equal(agentSummary.finished_deals, 2);
  assert.equal(agentSummary.commissions_earned, 17.5);
  assert.equal(agentSummary.commissions_paid, 10.5);
  assert.equal(agentSummary.pending_commissions, 7);
  assert.equal(agentSummary.activity_total, 17.5);
});

test('admin finance KPIs use the finalized-deal summary', () => {
  const originalData = db.getData();
  try {
    db.data = makeFixture();
    const response = {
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
    };
    AdminController.getStats({ user: admin }, response);
    assert.equal(response.body.success, true);
    assert.equal(response.body.stats.finances.finished_deals, 2);
    assert.equal(response.body.stats.finances.total_revenue, 25);
    assert.equal(response.body.stats.finances.platform_net_earnings, 7.5);
    assert.equal(response.body.stats.finances.agent_payouts, 10.5);
    assert.equal(response.body.stats.finances.pending_agent_payouts, 7);
  } finally {
    db.data = originalData;
  }
});
