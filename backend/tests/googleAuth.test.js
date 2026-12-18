const assert = require('node:assert/strict');
const { test } = require('node:test');
const jwt = require('jsonwebtoken');
const { db } = require('../dist/db/index.js');
const { config } = require('../dist/config/index.js');
const { GoogleAuthController } = require('../dist/controllers/googleAuthController.js');

const timestamp = '2026-12-15T12:00:00.000Z';
const GOOGLE_REDIRECT_URI = 'https://commissionaires243.store/api/v1/auth/google/callback';

const makeUser = (id, email) => ({
  id,
  email,
  phone: '',
  password_hash: 'x',
  full_name: 'Existing User',
  city: 'Goma',
  preferred_language: 'fr',
  preferred_currency: 'USD',
  kyc_status: 'verified',
  is_active: true,
  roles: ['customer'],
  created_at: timestamp,
  updated_at: timestamp
});

const makeFixture = (users = []) => ({
  users,
  audit_logs: []
});

const makeResponse = () => ({
  statusCode: 200,
  body: null,
  cookies: [],
  clearedCookies: [],
  redirects: [],
  headers: {},
  set(name, value) {
    this.headers[name] = value;
    return this;
  },
  cookie(name, value, options) {
    this.cookies.push({ name, value, options });
    return this;
  },
  clearCookie(name, options) {
    this.clearedCookies.push({ name, options });
    return this;
  },
  redirect(status, url) {
    this.statusCode = status;
    this.redirects.push({ status, url });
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

const makeRequest = ({ state, nonce, query, method = 'GET' }) => ({
  method,
  protocol: 'https',
  query: query || {},
  body: undefined,
  headers: nonce ? { cookie: `lc_google_oauth_state=${nonce}` } : {},
  get(name) {
    return name.toLowerCase() === 'host' ? 'commissionaires243.store' : undefined;
  }
});

const withOAuthConfig = async (fn) => {
  const original = { ...config.googleAuth };
  const originalAppUrl = config.appUrl;
  config.appUrl = 'https://commissionaires243.store';
  config.googleAuth.clientId = 'test-client-id';
  config.googleAuth.clientSecret = 'test-client-secret';
  config.googleAuth.redirectUri = GOOGLE_REDIRECT_URI;
  config.googleAuth.enabled = true;
  try {
    return await fn();
  } finally {
    config.googleAuth.clientId = original.clientId;
    config.googleAuth.clientSecret = original.clientSecret;
    config.googleAuth.redirectUri = original.redirectUri;
    config.googleAuth.enabled = original.enabled;
    config.appUrl = originalAppUrl;
  }
};

const makeState = ({ nonce, mode = 'register', role, city, language = 'fr' }) => ({
  scope: 'google_oauth_state',
  nonce,
  mode,
  role,
  city,
  language,
  redirectUri: GOOGLE_REDIRECT_URI
});

const signState = (payload) => jwt.sign(payload, config.jwtSecret, {
  expiresIn: '10m',
  algorithm: 'HS256'
});

test('Google OAuth status reports the configured state', async () => {
  await withOAuthConfig(async () => {
    const configuredResponse = makeResponse();
    GoogleAuthController.status({}, configuredResponse);
    assert.equal(configuredResponse.body.success, true);
    assert.equal(configuredResponse.body.configured, true);
    assert.equal(configuredResponse.body.startUrl, 'https://commissionaires243.store/api/v1/auth/google/start');

    config.googleAuth.enabled = false;
    const disabledResponse = makeResponse();
    GoogleAuthController.status({}, disabledResponse);
    assert.equal(disabledResponse.body.configured, false);
  });
});

test('start redirects to Google with signed state and a short-lived state cookie', async () => {
  await withOAuthConfig(async () => {
    const response = makeResponse();
    GoogleAuthController.start({
      protocol: 'https',
      query: { mode: 'register', role: 'property_owner', city: 'Kinshasa', lang: 'en' },
      headers: {},
      get: name => (name.toLowerCase() === 'host' ? 'commissionaires243.store' : undefined)
    }, response);

    assert.equal(response.statusCode, 302);
    assert.equal(response.redirects.length, 1);
    const authUrl = new URL(response.redirects[0].url);
    assert.equal(authUrl.origin, 'https://accounts.google.com');
    assert.equal(authUrl.searchParams.get('client_id'), 'test-client-id');
    assert.equal(authUrl.searchParams.get('redirect_uri'), GOOGLE_REDIRECT_URI);
    assert.equal(authUrl.searchParams.get('response_type'), 'code');
    assert.match(authUrl.searchParams.get('scope'), /openid/);

    const state = authUrl.searchParams.get('state');
    const statePayload = jwt.verify(state, config.jwtSecret, { algorithms: ['HS256'] });
    assert.equal(statePayload.scope, 'google_oauth_state');
    assert.equal(statePayload.mode, 'register');
    assert.equal(statePayload.role, 'property_owner');
    assert.equal(statePayload.city, 'Kinshasa');
    assert.equal(statePayload.language, 'en');
    assert.equal(statePayload.redirectUri, GOOGLE_REDIRECT_URI);

    assert.equal(response.cookies.length, 1);
    assert.equal(response.cookies[0].name, 'lc_google_oauth_state');
    assert.equal(response.cookies[0].value, statePayload.nonce);
    assert.equal(response.cookies[0].options.httpOnly, true);
    assert.equal(response.cookies[0].options.sameSite, 'lax');
    assert.equal(response.cookies[0].options.path, '/api/v1/auth/google');
  });
});

test('callback creates a new Google account and its exchange code is single-use', async () => {
  const originalData = db.getData();
  const originalSave = db.save;
  const originalFetch = global.fetch;
  db.save = () => {};
  try {
    db.data = makeFixture();
    const fetchCalls = [];
    global.fetch = async (url, init) => {
      fetchCalls.push({ url: String(url), init });
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return {
          ok: true,
          json: async () => ({ access_token: 'google-access-token' })
        };
      }
      if (String(url).includes('openidconnect.googleapis.com/v1/userinfo')) {
        return {
          ok: true,
          json: async () => ({
            sub: 'google-subject-1',
            email: 'new.google.user@gmail.com',
            email_verified: true,
            name: 'Google User'
          })
        };
      }
      throw new Error(`Unexpected Google request: ${url}`);
    };

    const nonce = 'nonce-google-account-creation';
    const statePayload = makeState({
      nonce,
      mode: 'register',
      role: 'property_owner',
      city: 'Kinshasa',
      language: 'en'
    });
    const response = makeResponse();
    await withOAuthConfig(async () => {
      await GoogleAuthController.callback(
        makeRequest({
          nonce,
          query: { code: 'google-auth-code', state: signState(statePayload) }
        }),
        response
      );
    });

    assert.equal(response.statusCode, 302);
    assert.match(response.redirects[0].url, /^https:\/\/commissionaires243\.store\/#\/google-callback\?code=/);
    assert.equal(response.clearedCookies.some(cookie => cookie.name === 'lc_google_oauth_state'), true);

    const callbackHash = new URL(response.redirects[0].url).hash;
    const queryIndex = callbackHash.indexOf('?');
    const callbackParams = new URLSearchParams(callbackHash.slice(queryIndex + 1));
    const exchangeCode = callbackParams.get('code');
    assert.ok(exchangeCode);
    assert.equal(callbackParams.get('new'), '1');

    const user = db.getData().users.find(candidate => candidate.email === 'new.google.user@gmail.com');
    assert.ok(user);
    assert.equal(user.google_id, 'google-subject-1');
    assert.deepEqual(user.roles, ['customer', 'property_owner']);
    assert.equal(user.city, 'Kinshasa');
    assert.equal(user.preferred_language, 'en');
    assert.equal(user.password_hash, undefined);
    assert.equal(db.getData().audit_logs[0].details.method, 'google');

    const tokenRequest = fetchCalls.find(call => call.url.includes('oauth2.googleapis.com/token'));
    assert.ok(tokenRequest);
    const tokenBody = tokenRequest.init.body;
    assert.equal(tokenBody.get('redirect_uri'), GOOGLE_REDIRECT_URI);
    assert.equal(tokenBody.get('grant_type'), 'authorization_code');
    assert.equal(tokenBody.get('code'), 'google-auth-code');

    const exchangeResponse = makeResponse();
    GoogleAuthController.exchange({ body: { code: exchangeCode } }, exchangeResponse);
    assert.equal(exchangeResponse.statusCode, 200);
    assert.equal(exchangeResponse.body.success, true);
    assert.equal(typeof exchangeResponse.body.token, 'string');
    assert.equal(exchangeResponse.body.user.id, user.id);
    assert.equal(exchangeResponse.body.user.password_hash, undefined);

    const replayResponse = makeResponse();
    GoogleAuthController.exchange({ body: { code: exchangeCode } }, replayResponse);
    assert.equal(replayResponse.statusCode, 401);
    assert.equal(replayResponse.body.success, false);
  } finally {
    db.data = originalData;
    db.save = originalSave;
    global.fetch = originalFetch;
  }
});

test('login mode does not create an account for an unknown Google email', async () => {
  const originalData = db.getData();
  const originalSave = db.save;
  const originalFetch = global.fetch;
  db.save = () => {};
  try {
    db.data = makeFixture();
    global.fetch = async (url) => {
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return { ok: true, json: async () => ({ access_token: 'google-access-token' }) };
      }
      if (String(url).includes('openidconnect.googleapis.com/v1/userinfo')) {
        return {
          ok: true,
          json: async () => ({
            sub: 'unknown-subject',
            email: 'unknown.user@gmail.com',
            email_verified: true,
            name: 'Unknown User'
          })
        };
      }
      throw new Error(`Unexpected Google request: ${url}`);
    };

    const nonce = 'nonce-google-login-no-account';
    const response = makeResponse();
    await withOAuthConfig(async () => {
      await GoogleAuthController.callback(
        makeRequest({
          nonce,
          query: {
            code: 'google-auth-code',
            state: signState(makeState({ nonce, mode: 'login' }))
          }
        }),
        response
      );
    });

    assert.equal(response.statusCode, 302);
    assert.match(response.redirects[0].url, /error=no_account$/);
    assert.equal(db.getData().users.length, 0);
  } finally {
    db.data = originalData;
    db.save = originalSave;
    global.fetch = originalFetch;
  }
});

test('callback rejects a state that is not bound to the initiating browser cookie', async () => {
  await withOAuthConfig(async () => {
    const nonce = 'nonce-state-cookie-check';
    const response = makeResponse();
    await GoogleAuthController.callback(
      makeRequest({
        query: {
          code: 'google-auth-code',
          state: signState(makeState({ nonce, mode: 'login' }))
        }
      }),
      response
    );
    assert.equal(response.statusCode, 302);
    assert.match(response.redirects[0].url, /error=invalid_state$/);
  });
});
