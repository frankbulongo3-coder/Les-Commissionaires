const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const {
  applyLiveAccountsProvisioning,
  LIVE_ACCOUNTS_BOOTSTRAP_KEY,
  LIVE_ACCOUNT_EMAILS
} = require('../dist/utils/accountProvisioning.js');

const timestamp = '2026-12-15T12:00:00.000Z';

const makeUser = (id, email, roles) => ({
  id,
  email,
  phone: '',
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
  const legacyAdmin = makeUser('usr-admin-01', 'admin@lescommissionaires.cd', ['admin', 'super_admin']);
  const legacyAgent = makeUser('usr-agent-01', 'agent.goma@lescommissionaires.cd',
    ['commissionaire', 'real_estate_agent', 'automotive_agent']);
  const secondLegacyAgent = makeUser('usr-agent-02', 'agent.kinshasa@lescommissionaires.cd',
    ['commissionaire', 'real_estate_agent', 'automotive_agent']);
  const legacyOwner = makeUser('usr-owner-01', 'proprietaire@example.cd', ['property_owner', 'vehicle_seller']);
  const legacyClient = makeUser('usr-client-01', 'client@example.cd', ['customer']);
  const testClient = makeUser('test-client-1', 'client.test.123456@example.cd', ['customer']);
  const realUser = makeUser('real-user-1', 'real@example.cd', ['customer']);
  const propX = {
    id: 'prop-001', owner_id: legacyOwner.id, assigned_agent_id: legacyAgent.id,
    title: 'Seed property', created_at: timestamp, updated_at: timestamp
  };
  const propY = {
    id: 'prop-002', owner_id: testClient.id, assigned_agent_id: secondLegacyAgent.id,
    title: 'Test property', created_at: timestamp, updated_at: timestamp
  };
  const propZ = {
    id: 'prop-003', owner_id: realUser.id, assigned_agent_id: legacyAgent.id,
    title: 'Real property', created_at: timestamp, updated_at: timestamp
  };
  return {
    users: [legacyAdmin, legacyAgent, secondLegacyAgent, legacyOwner, legacyClient, testClient, realUser],
    cities: [], neighborhoods: [],
    properties: [propX, propY, propZ],
    vehicles: [{
      id: 'veh-001', seller_id: legacyOwner.id, assigned_agent_id: legacyAgent.id,
      title: 'Legacy vehicle', created_at: timestamp, updated_at: timestamp
    }, {
      id: 'veh-002', seller_id: testClient.id, assigned_agent_id: secondLegacyAgent.id,
      title: 'Test vehicle', created_at: timestamp, updated_at: timestamp
    }],
    bookings: [
      { id: 'book-001', customer_id: legacyClient.id, agent_id: legacyAgent.id, owner_id: legacyOwner.id,
        customer_name: 'Legacy Client', customer_phone: '+243000', agent_name: 'Legacy Agent',
        owner_name: 'Legacy Owner', created_at: timestamp, updated_at: timestamp },
      { id: 'book-002', customer_id: testClient.id, agent_id: secondLegacyAgent.id, owner_id: legacyOwner.id,
        customer_name: 'Test Client', customer_phone: '+243111', agent_name: 'Legacy Agent 2',
        owner_name: 'Legacy Owner', created_at: timestamp, updated_at: timestamp },
      { id: 'book-003', customer_id: realUser.id, agent_id: legacyAgent.id, owner_id: realUser.id,
        customer_name: 'Real Client', customer_phone: '+243222', agent_name: 'Legacy Agent',
        owner_name: 'Real Client', created_at: timestamp, updated_at: timestamp }
    ],
    payments: [
      { id: 'pay-001', user_id: legacyClient.id, customer_phone: '+243000' },
      { id: 'pay-002', user_id: testClient.id, customer_phone: '+243111' },
      { id: 'pay-003', user_id: realUser.id, customer_phone: '+243222' }
    ],
    commissions: [
      { id: 'comm-001', agent_id: legacyAgent.id, agent_name: 'Legacy Agent' },
      { id: 'comm-002', agent_id: secondLegacyAgent.id, agent_name: 'Legacy Agent 2' }
    ],
    conversations: [
      { id: 'conv-001', participant1_id: legacyClient.id, participant1_name: 'Legacy Client',
        participant2_id: legacyAgent.id, participant2_name: 'Legacy Agent', listing_type: 'property' },
      { id: 'conv-002', participant1_id: testClient.id, participant1_name: 'Test Client',
        participant2_id: legacyOwner.id, participant2_name: 'Legacy Owner', listing_type: 'property' },
      { id: 'conv-003', participant1_id: realUser.id, participant1_name: 'Real Client',
        participant2_id: legacyAgent.id, participant2_name: 'Legacy Agent', listing_type: 'property' },
      { id: 'conv-004', participant1_id: secondLegacyAgent.id, participant1_name: 'Legacy Agent 2',
        participant2_id: legacyAgent.id, participant2_name: 'Legacy Agent', listing_type: 'property' }
    ],
    messages: [
      { id: 'msg-001', conversation_id: 'conv-001', sender_id: legacyClient.id, sender_name: 'Legacy Client' },
      { id: 'msg-002', conversation_id: 'conv-001', sender_id: legacyAgent.id, sender_name: 'Legacy Agent' },
      { id: 'msg-003', conversation_id: 'conv-002', sender_id: testClient.id, sender_name: 'Test Client' },
      { id: 'msg-004', conversation_id: 'conv-003', sender_id: realUser.id, sender_name: 'Real Client' },
      { id: 'msg-005', conversation_id: 'conv-004', sender_id: secondLegacyAgent.id, sender_name: 'Legacy Agent 2' }
    ],
    offers: [
      { id: 'offer-001', buyer_id: legacyClient.id, seller_id: legacyOwner.id, agent_id: legacyAgent.id,
        buyer_name: 'Legacy Client', seller_name: 'Legacy Owner', agent_name: 'Legacy Agent' },
      { id: 'offer-002', buyer_id: testClient.id, seller_id: legacyOwner.id, agent_id: secondLegacyAgent.id,
        buyer_name: 'Test Client', seller_name: 'Legacy Owner', agent_name: 'Legacy Agent 2' }
    ],
    favorites: [
      { user_id: legacyClient.id, listing_type: 'property', listing_id: 'prop-001' },
      { user_id: testClient.id, listing_type: 'property', listing_id: 'prop-001' },
      { user_id: realUser.id, listing_type: 'property', listing_id: 'prop-003' }
    ],
    notifications: [
      { id: 'notif-001', user_id: legacyClient.id },
      { id: 'notif-002', user_id: legacyAdmin.id },
      { id: 'notif-003', user_id: realUser.id }
    ],
    ratings: [
      { id: 'rate-001', target_type: 'broker', target_id: legacyAgent.id,
        rater_id: legacyClient.id, rater_name: 'Legacy Client' },
      { id: 'rate-002', target_type: 'owner', target_id: legacyOwner.id,
        rater_id: testClient.id, rater_name: 'Test Client' },
      { id: 'rate-003', target_type: 'property', target_id: 'prop-003',
        rater_id: realUser.id, rater_name: 'Real Client' }
    ],
    verification_documents: [
      { id: 'doc-001', user_id: legacyOwner.id, user_name: 'Legacy Owner', reviewed_by: legacyAdmin.id },
      { id: 'doc-002', user_id: testClient.id, user_name: 'Test Client', reviewed_by: legacyAdmin.id }
    ],
    audit_logs: [
      { id: 'log-001', user_id: legacyAdmin.id, user_name: 'Legacy Admin' },
      { id: 'log-002', user_id: realUser.id, user_name: 'Real Client' },
      { id: 'log-003', action: 'SYSTEM_EVENT' }
    ],
    settings: {
      admin_support_email: 'admin@lescommissionaires.cd'
    }
  };
}

test('provisioning removes demo/test accounts, adds live accounts and reassigns all references', () => {
  const data = makeFixture();
  const result = applyLiveAccountsProvisioning(data);

  assert.equal(result.applied, true);
  assert.equal(result.removedUsers, 6);
  assert.ok(result.reassignedReferences > 0);
  assert.equal(data.settings[LIVE_ACCOUNTS_BOOTSTRAP_KEY], true);
  assert.equal(data.settings.admin_setup_completed, true);
  assert.equal(data.settings.admin_support_email, 'admin@commissionaires243.store');

  const liveByEmail = new Map(data.users.map(user => [user.email.toLowerCase(), user]));
  for (const email of LIVE_ACCOUNT_EMAILS) assert.ok(liveByEmail.has(email), `${email} exists`);
  assert.equal(liveByEmail.get('real@example.cd').id, 'real-user-1');
  assert.equal(data.users.length, 5);
  assert.equal(data.users.some(user => user.id.startsWith('usr-') || user.email.includes('client.test.')), false);

  const admin = liveByEmail.get('admin@commissionaires243.store');
  const agent = liveByEmail.get('commissionnaire@commissionaires243.store');
  const owner = liveByEmail.get('proprietaire@commissionaires243.store');
  const client = liveByEmail.get('client@commissionaires243.store');
  assert.ok(admin.roles.includes('super_admin'));
  assert.ok(agent.roles.includes('commissionaire'));
  assert.ok(owner.roles.includes('property_owner'));
  assert.ok(client.roles.includes('customer'));

  const property = id => data.properties.find(item => item.id === id);
  assert.equal(property('prop-001').owner_id, owner.id);
  assert.equal(property('prop-001').assigned_agent_id, agent.id);
  assert.equal(property('prop-002').owner_id, owner.id);
  assert.equal(property('prop-002').assigned_agent_id, agent.id);
  assert.equal(property('prop-003').owner_id, 'real-user-1');
  assert.equal(property('prop-003').assigned_agent_id, agent.id);
  assert.equal(data.vehicles[0].seller_id, owner.id);
  assert.equal(data.vehicles[1].seller_id, owner.id);

  const booking = id => data.bookings.find(item => item.id === id);
  assert.equal(booking('book-001').customer_id, client.id);
  assert.equal(booking('book-001').customer_name, 'Client Principal');
  assert.equal(booking('book-001').agent_id, agent.id);
  assert.equal(booking('book-001').owner_id, owner.id);
  assert.equal(booking('book-002').customer_id, client.id);
  assert.equal(booking('book-002').customer_name, 'Client Principal');
  assert.equal(booking('book-003').customer_id, 'real-user-1');
  assert.equal(booking('book-003').owner_id, 'real-user-1');
  assert.equal(booking('book-003').agent_id, agent.id);

  assert.equal(data.payments[0].user_id, client.id);
  assert.equal(data.payments[1].user_id, client.id);
  assert.equal(data.payments[2].user_id, 'real-user-1');
  assert.ok(data.commissions.every(item => item.agent_id === agent.id));
  assert.equal(data.commissions[0].agent_name, 'Commissionnaire Principal');

  const conversation = id => data.conversations.find(item => item.id === id);
  assert.equal(conversation('conv-001').participant1_id, client.id);
  assert.equal(conversation('conv-001').participant2_id, agent.id);
  assert.equal(conversation('conv-002').participant1_id, client.id);
  assert.equal(conversation('conv-002').participant2_id, owner.id);
  assert.equal(conversation('conv-003').participant1_id, 'real-user-1');
  assert.equal(conversation('conv-003').participant2_id, agent.id);
  assert.equal(conversation('conv-004'), undefined, 'a conversation mapped to one account is removed');
  assert.equal(data.messages[0].sender_id, client.id);
  assert.equal(data.messages[1].sender_id, agent.id);
  assert.equal(data.messages[2].sender_id, client.id);
  assert.equal(data.messages[3].sender_id, 'real-user-1');
  assert.equal(data.messages.some(item => item.id === 'msg-005'), false);

  assert.equal(data.offers[0].buyer_id, client.id);
  assert.equal(data.offers[0].seller_id, owner.id);
  assert.equal(data.offers[0].agent_id, agent.id);
  assert.equal(data.offers[1].buyer_id, client.id);
  assert.equal(data.offers[1].seller_id, owner.id);
  assert.equal(data.offers[1].agent_id, agent.id);
  assert.equal(data.offers[1].buyer_name, 'Client Principal');

  assert.equal(data.favorites.length, 2, 'mapped duplicate favorites are removed');
  assert.equal(data.favorites[0].user_id, client.id);
  assert.equal(data.favorites[1].user_id, 'real-user-1');
  assert.equal(data.notifications[0].user_id, client.id);
  assert.equal(data.notifications[1].user_id, admin.id);
  assert.equal(data.notifications[2].user_id, 'real-user-1');

  assert.equal(data.ratings[0].target_id, agent.id);
  assert.equal(data.ratings[0].rater_id, client.id);
  assert.equal(data.ratings[1].target_id, owner.id);
  assert.equal(data.ratings[1].rater_id, client.id);
  assert.equal(data.ratings[2].target_id, 'prop-003');
  assert.equal(data.ratings[2].rater_id, 'real-user-1');

  assert.equal(data.verification_documents[0].user_id, owner.id);
  assert.equal(data.verification_documents[0].user_name, 'Propriétaire Principal');
  assert.equal(data.verification_documents[0].reviewed_by, admin.id);
  assert.equal(data.verification_documents[1].user_id, client.id);
  assert.equal(data.verification_documents[1].reviewed_by, admin.id);
  assert.equal(data.audit_logs.find(item => item.id === 'log-001').user_id, admin.id);
  assert.equal(data.audit_logs.find(item => item.id === 'log-002').user_id, 'real-user-1');
  assert.equal(data.audit_logs.find(item => item.id === 'log-003').user_id, undefined);

  const snapshot = JSON.stringify(data);
  const secondRun = applyLiveAccountsProvisioning(data);
  assert.equal(secondRun.applied, false);
  assert.equal(JSON.stringify(data), snapshot, 'provisioning is idempotent after the marker');
});

test('database initialization provisions a legacy JSON state exactly once', async () => {
  const originalCwd = process.cwd();
  const originalNodePath = process.env.NODE_PATH;
  const envKeys = [
    'NODE_ENV', 'JWT_SECRET', 'MYSQL_HOST', 'MYSQL_PORT', 'MYSQL_DATABASE',
    'MYSQL_USER', 'MYSQL_PASSWORD', 'DATABASE_URL', 'PORT'
  ];
  const originalEnv = new Map(envKeys.map(key => [key, process.env[key]]));
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lc-account-provisioning-'));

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
    process.env.JWT_SECRET = 'test-jwt-secret-for-account-provisioning';
    process.env.MYSQL_HOST = '';
    process.env.MYSQL_PORT = '';
    process.env.MYSQL_DATABASE = '';
    process.env.MYSQL_USER = '';
    process.env.MYSQL_PASSWORD = '';
    process.env.DATABASE_URL = '';
    process.env.PORT = '6001';
    process.env.NODE_PATH = path.resolve(__dirname, '../node_modules');
    Module._initPaths();

    const { db } = require(path.join(tempDist, 'db', 'index.js'));
    await db.init();

    assert.equal(db.getStatus().mode, 'json');
    assert.equal(db.getData().users.some(user => user.id.startsWith('usr-')), false);
    assert.equal(db.getData().users.length, 5);
    assert.equal(db.getData().settings[LIVE_ACCOUNTS_BOOTSTRAP_KEY], true);

    const persisted = JSON.parse(fs.readFileSync(path.join(tempData, 'database.json'), 'utf8'));
    assert.equal(persisted.settings[LIVE_ACCOUNTS_BOOTSTRAP_KEY], true);
    assert.equal(persisted.users.some(user => user.id === 'usr-admin-01'), false);
    assert.equal(persisted.users.length, 5);

    await db.init();
    assert.equal(db.getData().users.length, 5);
  } finally {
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
