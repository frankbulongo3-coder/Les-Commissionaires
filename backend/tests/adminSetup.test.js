const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const getAvailablePort = () => new Promise((resolve, reject) => {
  const listener = net.createServer();
  listener.once('error', reject);
  listener.listen(0, '127.0.0.1', () => {
    const address = listener.address();
    listener.close(error => error ? reject(error) : resolve(address.port));
  });
});

test('one-time setup persists to MySQL before the new administrator can log in', async () => {
  const originalCwd = process.cwd();
  const originalNodePath = process.env.NODE_PATH;
  const envKeys = [
    'NODE_ENV', 'JWT_SECRET', 'ADMIN_SETUP_SECRET', 'PORT', 'MYSQL_HOST', 'MYSQL_PORT',
    'MYSQL_DATABASE', 'MYSQL_USER', 'MYSQL_PASSWORD', 'DATABASE_URL', 'TEMP', 'TMP'
  ];
  const originalEnv = new Map(envKeys.map(key => [key, process.env[key]]));
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lc-admin-setup-'));
  let httpServer;
  let databaseInit;

  try {
    const sourceDist = path.resolve(__dirname, '../dist');
    const tempDist = path.join(tempRoot, 'backend', 'dist');
    fs.mkdirSync(path.dirname(tempDist), { recursive: true });
    fs.cpSync(sourceDist, tempDist, { recursive: true });

    process.chdir(tempRoot);
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'test-jwt-secret-that-is-never-used-outside-this-process';
    process.env.ADMIN_SETUP_SECRET = 'test-admin-setup-secret-that-is-never-used-outside-this-process';
    process.env.PORT = String(await getAvailablePort());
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
    const { AdminController } = require(path.join(tempDist, 'controllers', 'adminController.js'));

    const data = structuredClone(db.getData());
    const legacyDemoAdmin = {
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
    };
    data.users.unshift(legacyDemoAdmin);
    db.normalizeLoaded(data);
    const normalizedLegacyDemoAdmin = data.users.find(user => user.id === 'usr-admin-01');
    assert.ok(normalizedLegacyDemoAdmin, 'the legacy demo admin is present in this test state');
    assert.equal(normalizedLegacyDemoAdmin.is_active, false, 'production disables the legacy demo admin');
    delete data.settings.admin_setup_completed;
    delete data.settings.admin_setup_used_at;
    db.data = data;
    db.dbConnected = true;
    db.dbMode = 'mysql';

    let mysqlState;
    let mysqlWriteCount = 0;
    let failMysqlWrite = false;
    const originalGetStatus = db.getStatus;
    db.getStatus = () => ({ mode: 'mysql', connected: true, detail: 'isolated test database' });
    db.mysqlPool = {
      query: async (sql, params) => {
        assert.match(sql, /INSERT INTO lc_app_state/);
        mysqlWriteCount += 1;
        if (failMysqlWrite) throw Object.assign(new Error('simulated database failure'), { code: 'ER_TEST' });
        mysqlState = JSON.parse(params[1]);
        return [[], []];
      }
    };

    config.isProduction = true;
    config.jwtSecret = process.env.JWT_SECRET;
    config.adminSetupSecret = process.env.ADMIN_SETUP_SECRET;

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

    const setupRequest = {
      body: {
        full_name: 'First Admin Test',
        email: 'Admin@LesCommissionaires.cd',
        phone: '+243000000000',
        city: 'Goma'
      },
      get: header => header.toLowerCase() === 'x-admin-setup-secret'
        ? process.env.ADMIN_SETUP_SECRET
        : undefined
    };

    const setupResponse = makeResponse();
    await AuthController.setupAdminOnce(setupRequest, setupResponse);

    assert.equal(setupResponse.statusCode, 201);
    assert.equal(setupResponse.body.success, true);
    assert.ok(setupResponse.body.token);
    assert.equal(typeof setupResponse.body.temporary_password, 'string');
    assert.ok(setupResponse.body.temporary_password.length >= 32);
    assert.ok(mysqlState, 'MySQL write completed before setup returned');
    assert.equal(mysqlState.settings.admin_setup_completed, true);
    const claimedAdmin = mysqlState.users.find(user => user.email === 'admin@lescommissionaires.cd');
    assert.ok(claimedAdmin);
    assert.notEqual(claimedAdmin.id, legacyDemoAdmin.id);
    assert.equal(claimedAdmin.is_active, true);
    assert.ok(claimedAdmin.roles.includes('super_admin'));
    assert.equal(
      mysqlState.users.filter(user => user.email === 'admin@lescommissionaires.cd').length,
      1,
      'the inactive demo row is replaced, not duplicated'
    );
    assert.notEqual(claimedAdmin.password_hash, setupResponse.body.temporary_password);
    assert.equal(JSON.stringify(mysqlState).includes(setupResponse.body.temporary_password), false);

    const reloaded = db.normalizeLoaded(structuredClone(mysqlState));
    assert.equal(
      reloaded.users.find(user => user.email === 'admin@lescommissionaires.cd').is_active,
      true,
      'a claimed admin stays active when production state is reloaded'
    );

    const loginResponse = makeResponse();
    await AuthController.login({
      body: { email: 'admin@lescommissionaires.cd', password: setupResponse.body.temporary_password }
    }, loginResponse);
    assert.equal(loginResponse.statusCode, 200);
    assert.equal(loginResponse.body.success, true);
    assert.equal(loginResponse.body.user.email, 'admin@lescommissionaires.cd');

    const weakResetResponse = makeResponse();
    await AdminController.resetUserPassword({
      params: { id: claimedAdmin.id },
      body: { new_password: 'short' },
      user: loginResponse.body.user
    }, weakResetResponse);
    assert.equal(weakResetResponse.statusCode, 400);
    assert.equal(mysqlWriteCount, 1, 'weak password changes are rejected before persistence');

    const resetResponse = makeResponse();
    await AdminController.resetUserPassword({
      params: { id: claimedAdmin.id },
      body: { new_password: 'a-new-strong-password-for-admin' },
      user: loginResponse.body.user
    }, resetResponse);
    assert.equal(resetResponse.statusCode, 200);
    const changedPasswordLogin = makeResponse();
    await AuthController.login({
      body: { email: 'admin@lescommissionaires.cd', password: 'a-new-strong-password-for-admin' }
    }, changedPasswordLogin);
    assert.equal(changedPasswordLogin.statusCode, 200);
    const oldPasswordLogin = makeResponse();
    await AuthController.login({
      body: { email: 'admin@lescommissionaires.cd', password: setupResponse.body.temporary_password }
    }, oldPasswordLogin);
    assert.equal(oldPasswordLogin.statusCode, 401);

    const repeatResponse = makeResponse();
    await AuthController.setupAdminOnce(setupRequest, repeatResponse);
    assert.equal(repeatResponse.statusCode, 403);
    assert.equal(repeatResponse.body.success, false);
    assert.equal(mysqlWriteCount, 2, 'repeated setup does not write another administrator');

    const retryData = structuredClone(data);
    delete retryData.settings.admin_setup_completed;
    delete retryData.settings.admin_setup_used_at;
    db.data = retryData;
    failMysqlWrite = true;
    const failedSetupResponse = makeResponse();
    const originalConsoleError = console.error;
    try {
      console.error = () => {};
      await AuthController.setupAdminOnce({
        ...setupRequest,
        body: { ...setupRequest.body, email: 'admin@lescommissionaires.cd' }
      }, failedSetupResponse);
    } finally {
      console.error = originalConsoleError;
    }
    assert.equal(failedSetupResponse.statusCode, 503);
    assert.equal(failedSetupResponse.body.success, false);
    assert.equal(failedSetupResponse.body.temporary_password, undefined);
    assert.equal(db.getData().settings.admin_setup_completed, undefined);
    const unchangedAdminRows = db.getData().users.filter(user => user.email === 'admin@lescommissionaires.cd');
    assert.equal(unchangedAdminRows.length, 1, 'failed MySQL writes do not publish a second admin row');
    assert.equal(unchangedAdminRows[0].id, legacyDemoAdmin.id);
    assert.equal(
      unchangedAdminRows[0].is_active,
      false,
      'a failed claim leaves the original demo account disabled'
    );

    databaseInit = db.init;
    db.init = async () => {};
    const { httpServer: runningServer } = require(path.join(tempDist, 'server.js'));
    httpServer = runningServer;
    const directSetupResponse = await fetch(`http://127.0.0.1:${process.env.PORT}/admin-setup`, {
      redirect: 'manual'
    });
    assert.equal(directSetupResponse.status, 302);
    assert.equal(directSetupResponse.headers.get('location'), '/#/admin-setup');

    db.getStatus = originalGetStatus;
  } finally {
    if (httpServer?.listening) {
      await new Promise((resolve, reject) => {
        httpServer.close(error => error ? reject(error) : resolve());
      });
    }
    if (databaseInit) {
      const { db } = require(path.join(tempRoot, 'backend', 'dist', 'db', 'index.js'));
      db.init = databaseInit;
    }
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
