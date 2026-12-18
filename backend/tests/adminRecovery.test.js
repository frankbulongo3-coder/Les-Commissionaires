const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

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

test('a one-time recovery link claims the legacy admin, resets its password and creates new admins', async () => {
  const originalCwd = process.cwd();
  const originalNodePath = process.env.NODE_PATH;
  const envKeys = [
    'NODE_ENV', 'JWT_SECRET', 'ADMIN_SETUP_SECRET', 'PORT', 'MYSQL_HOST', 'MYSQL_PORT',
    'MYSQL_DATABASE', 'MYSQL_USER', 'MYSQL_PASSWORD', 'DATABASE_URL', 'TEMP', 'TMP'
  ];
  const originalEnv = new Map(envKeys.map(key => [key, process.env[key]]));
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lc-admin-recovery-'));

  try {
    const sourceDist = path.resolve(__dirname, '../dist');
    const tempDist = path.join(tempRoot, 'backend', 'dist');
    fs.mkdirSync(path.dirname(tempDist), { recursive: true });
    fs.cpSync(sourceDist, tempDist, { recursive: true });
    fs.mkdirSync(path.join(tempRoot, 'backend', 'data'), { recursive: true });

    process.chdir(tempRoot);
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'test-jwt-secret-for-admin-recovery-that-is-long-enough';
    process.env.ADMIN_SETUP_SECRET = 'test-admin-setup-secret-for-admin-recovery-long-enough';
    process.env.PORT = '6000';
    process.env.MYSQL_HOST = '';
    process.env.MYSQL_PORT = '';
    process.env.MYSQL_DATABASE = '';
    process.env.MYSQL_USER = '';
    process.env.MYSQL_PASSWORD = '';
    process.env.DATABASE_URL = '';
    process.env.TEMP = tempRoot;
    process.env.TMP = tempRoot;
    process.env.NODE_PATH = path.resolve(__dirname, '../node_modules');
    Module._initPaths();

    const { db } = require(path.join(tempDist, 'db', 'index.js'));
    const { config } = require(path.join(tempDist, 'config', 'index.js'));
    const { AuthController } = require(path.join(tempDist, 'controllers', 'authController.js'));
    config.isProduction = true;
    config.jwtSecret = process.env.JWT_SECRET;
    config.adminSetupSecret = process.env.ADMIN_SETUP_SECRET;
    db.getStatus = () => ({ mode: 'mysql', connected: true, detail: 'isolated test database' });

    let savedState;
    db.saveAndWait = async data => {
      savedState = structuredClone(data);
      db.data = data;
    };

    const tokenFile = path.join(tempRoot, 'backend', 'data', 'admin-recovery-token.json');
    const makeToken = email => {
      const token = crypto.randomBytes(32).toString('base64url');
      const record = {
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        ...(email ? { email } : {}),
        token_hash: crypto.createHash('sha256').update(token, 'utf8').digest('hex')
      };
      fs.writeFileSync(tokenFile, JSON.stringify(record), 'utf8');
      return token;
    };

    const dataWithLegacyDemo = structuredClone(db.getData());
    dataWithLegacyDemo.users.unshift({
      id: 'usr-admin-01',
      email: 'admin@lescommissionaires.cd',
      phone: '+243990000001',
      full_name: 'Legacy Demo Administrator',
      city: 'Goma',
      preferred_language: 'fr',
      preferred_currency: 'USD',
      kyc_status: 'verified',
      is_active: true,
      roles: ['admin', 'super_admin'],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
    db.normalizeLoaded(dataWithLegacyDemo);
    db.data = dataWithLegacyDemo;

    const legacyAdmin = db.getData().users.find(user => user.id === 'usr-admin-01');
    assert.ok(legacyAdmin);
    assert.equal(legacyAdmin.is_active, false, 'production disables the seeded demo admin');

    const firstToken = makeToken('admin@lescommissionaires.cd');
    const validateResponse = makeResponse();
    AuthController.validateAdminRecovery({ body: { token: firstToken } }, validateResponse);
    assert.equal(validateResponse.statusCode, 200);
    assert.equal(validateResponse.body.valid, true);
    assert.equal(validateResponse.body.email, 'admin@lescommissionaires.cd');

    const recoverResponse = makeResponse();
    await AuthController.recoverAdmin({
      body: {
        token: firstToken,
        full_name: 'Recovered Administrator',
        email: 'Admin@LesCommissionaires.cd',
        phone: '+243000000000',
        city: 'Goma'
      }
    }, recoverResponse);
    assert.equal(recoverResponse.statusCode, 201);
    assert.equal(recoverResponse.body.success, true);
    assert.equal(recoverResponse.body.mode, 'created');
    assert.ok(recoverResponse.body.token);
    assert.ok(recoverResponse.body.temporary_password.length >= 32);
    assert.equal(fs.existsSync(tokenFile), false, 'a successful recovery consumes the link');
    assert.ok(savedState);
    assert.equal(savedState.settings.admin_setup_completed, true);
    const claimedAdmin = savedState.users.find(user => user.email === 'admin@lescommissionaires.cd');
    assert.ok(claimedAdmin);
    assert.notEqual(claimedAdmin.id, 'usr-admin-01');
    assert.equal(claimedAdmin.is_active, true);
    assert.ok(claimedAdmin.roles.includes('super_admin'));
    assert.equal(
      JSON.stringify(savedState).includes(recoverResponse.body.temporary_password),
      false,
      'the temporary password is never persisted'
    );

    const loginResponse = makeResponse();
    await AuthController.login({
      body: { email: 'admin@lescommissionaires.cd', password: recoverResponse.body.temporary_password }
    }, loginResponse);
    assert.equal(loginResponse.statusCode, 200);
    assert.equal(loginResponse.body.success, true);

    const oldDemoLogin = makeResponse();
    await AuthController.login({
      body: { email: 'admin@lescommissionaires.cd', password: 'LegacyDemoPassword!' }
    }, oldDemoLogin);
    assert.equal(oldDemoLogin.statusCode, 401, 'the former demo password no longer works');

    const reuseResponse = makeResponse();
    AuthController.validateAdminRecovery({ body: { token: firstToken } }, reuseResponse);
    assert.equal(reuseResponse.statusCode, 400, 'a consumed recovery link is rejected');

    const secondToken = makeToken('admin@lescommissionaires.cd');
    const resetResponse = makeResponse();
    await AuthController.recoverAdmin({
      body: { token: secondToken, full_name: 'Recovered Administrator 2', email: 'admin@lescommissionaires.cd' }
    }, resetResponse);
    assert.equal(resetResponse.statusCode, 201);
    assert.equal(resetResponse.body.mode, 'password_reset');
    assert.equal(
      savedState.users.find(user => user.email === 'admin@lescommissionaires.cd').id,
      claimedAdmin.id,
      'resetting an existing admin keeps the same account'
    );

    const newPasswordLogin = makeResponse();
    await AuthController.login({
      body: { email: 'admin@lescommissionaires.cd', password: resetResponse.body.temporary_password }
    }, newPasswordLogin);
    assert.equal(newPasswordLogin.statusCode, 200);

    const oldPasswordLogin = makeResponse();
    await AuthController.login({
      body: { email: 'admin@lescommissionaires.cd', password: recoverResponse.body.temporary_password }
    }, oldPasswordLogin);
    assert.equal(oldPasswordLogin.statusCode, 401, 'the previous temporary password stops working');

    const thirdToken = makeToken('');
    const newAdminResponse = makeResponse();
    await AuthController.recoverAdmin({
      body: {
        token: thirdToken,
        full_name: 'Second Administrator',
        email: 'second.admin@example.cd',
        city: 'Kinshasa'
      }
    }, newAdminResponse);
    assert.equal(newAdminResponse.statusCode, 201);
    assert.equal(newAdminResponse.body.mode, 'created');
    assert.ok(newAdminResponse.body.user.roles.includes('admin'));
    assert.ok(savedState.users.some(user => user.email === 'second.admin@example.cd' && user.is_active));

    const boundToken = makeToken('bound.admin@example.cd');
    const wrongEmailResponse = makeResponse();
    await AuthController.recoverAdmin({
      body: { token: boundToken, full_name: 'Wrong Email', email: 'someone.else@example.cd' }
    }, wrongEmailResponse);
    assert.equal(wrongEmailResponse.statusCode, 400);
    assert.equal(fs.existsSync(tokenFile), true, 'a rejected email does not consume the link');

    const expired = JSON.parse(fs.readFileSync(tokenFile, 'utf8'));
    expired.expires_at = new Date(Date.now() - 60 * 1000).toISOString();
    fs.writeFileSync(tokenFile, JSON.stringify(expired), 'utf8');
    const expiredResponse = makeResponse();
    await AuthController.recoverAdmin({
      body: { token: boundToken, full_name: 'Expired', email: 'bound.admin@example.cd' }
    }, expiredResponse);
    assert.equal(expiredResponse.statusCode, 401);
    assert.equal(expiredResponse.body.success, false);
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
