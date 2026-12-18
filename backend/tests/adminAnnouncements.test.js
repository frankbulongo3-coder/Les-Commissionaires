const assert = require('node:assert/strict');
const { test } = require('node:test');
const { db } = require('../dist/db/index.js');
const { AdminController } = require('../dist/controllers/adminController.js');

const timestamp = '2026-12-15T12:00:00.000Z';

const makeUser = (id, email, roles, active = true) => ({
  id,
  email,
  phone: '',
  password_hash: 'x',
  full_name: id,
  city: 'Goma',
  preferred_language: 'fr',
  preferred_currency: 'USD',
  kyc_status: 'verified',
  is_active: active,
  roles,
  created_at: timestamp,
  updated_at: timestamp
});

const makeResponse = () => ({
  statusCode: 200,
  body: null,
  set() {
    return this;
  },
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

const admin = makeUser('admin-1', 'admin@example.cd', ['admin', 'super_admin']);
const client = makeUser('client-1', 'client@example.cd', ['customer']);
const agent = makeUser('agent-1', 'agent@example.cd', ['commissionaire', 'real_estate_agent']);
const owner = makeUser('owner-1', 'owner@example.cd', ['property_owner', 'vehicle_seller']);
const inactiveClient = makeUser('inactive-1', 'inactive@example.cd', ['customer'], false);

const makeData = () => ({
  users: [admin, client, agent, owner, inactiveClient],
  notifications: [],
  audit_logs: [],
  payments: [],
  bookings: [],
  settings: {}
});

test('admin announcements reach only the selected active audience', () => {
  const originalData = db.getData();
  const originalSave = db.save;
  db.save = () => {};
  try {
    db.data = makeData();
    const clientsResponse = makeResponse();
    AdminController.sendAnnouncement({
      user: admin,
      body: { subject: 'Information', message: 'Message pour les clients', audience: 'clients' }
    }, clientsResponse);

    assert.equal(clientsResponse.statusCode, 201);
    assert.equal(clientsResponse.body.success, true);
    assert.equal(clientsResponse.body.sent_count, 1);
    const clientsData = db.getData();
    assert.equal(clientsData.notifications.length, 1);
    assert.equal(clientsData.notifications[0].user_id, 'client-1');
    assert.equal(clientsData.notifications[0].title, 'Information');
    assert.equal(clientsData.notifications[0].message, 'Message pour les clients');
    assert.equal(clientsData.notifications[0].is_read, false);
    assert.equal(clientsData.audit_logs[0].action, 'ADMIN_ANNOUNCEMENT_SENT');
    assert.equal(clientsData.audit_logs[0].details.recipient_count, 1);

    db.data = makeData();
    const allResponse = makeResponse();
    AdminController.sendAnnouncement({
      user: admin,
      body: { subject: 'Annonce', message: 'Tous les comptes actifs', audience: 'all' }
    }, allResponse);
    assert.equal(allResponse.statusCode, 201);
    assert.equal(allResponse.body.sent_count, 3, 'sender and inactive accounts are excluded');
    assert.deepEqual(
      db.getData().notifications.map(item => item.user_id).sort(),
      ['agent-1', 'client-1', 'owner-1']
    );

    db.data = makeData();
    const directResponse = makeResponse();
    AdminController.sendAnnouncement({
      user: admin,
      body: { subject: 'Direct', message: 'Message individuel', audience: 'user', user_id: 'agent-1' }
    }, directResponse);
    assert.equal(directResponse.statusCode, 201);
    assert.equal(directResponse.body.sent_count, 1);
    assert.equal(db.getData().notifications[0].user_id, 'agent-1');

    db.data = makeData();
    const unauthorizedResponse = makeResponse();
    AdminController.sendAnnouncement({
      user: client,
      body: { subject: 'Interdit', message: 'Ne doit pas passer', audience: 'all' }
    }, unauthorizedResponse);
    assert.equal(unauthorizedResponse.statusCode, 403);
    assert.equal(db.getData().notifications.length, 0);

    db.data = makeData();
    const emptyMessageResponse = makeResponse();
    AdminController.sendAnnouncement({
      user: admin,
      body: { subject: 'Vide', message: '   ', audience: 'all' }
    }, emptyMessageResponse);
    assert.equal(emptyMessageResponse.statusCode, 400);
    assert.equal(db.getData().notifications.length, 0);

    db.data = makeData();
    const missingUserResponse = makeResponse();
    AdminController.sendAnnouncement({
      user: admin,
      body: { subject: 'Cible', message: 'Sans utilisateur', audience: 'user' }
    }, missingUserResponse);
    assert.equal(missingUserResponse.statusCode, 400);
  } finally {
    db.data = originalData;
    db.save = originalSave;
  }
});
