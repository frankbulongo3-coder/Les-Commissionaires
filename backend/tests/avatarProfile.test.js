const assert = require('node:assert/strict');
const { test } = require('node:test');
const { db } = require('../dist/db/index.js');
const { AuthController } = require('../dist/controllers/authController.js');

const timestamp = '2026-12-15T12:00:00.000Z';

const makeFixture = () => ({
  users: [{
    id: 'user-avatar-1',
    email: 'avatar@example.cd',
    phone: '+243999228985',
    password_hash: 'x',
    full_name: 'Avatar Test',
    city: 'Goma',
    preferred_language: 'fr',
    preferred_currency: 'USD',
    kyc_status: 'verified',
    is_active: true,
    roles: ['customer'],
    created_at: timestamp,
    updated_at: timestamp
  }]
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

test('a profile picture can be set from an uploaded image and later removed', async () => {
  const originalData = db.getData();
  const originalSave = db.save;
  db.save = () => {};
  try {
    db.data = makeFixture();
    const user = db.getData().users[0];

    const setResponse = makeResponse();
    await AuthController.updateProfile({
      user,
      body: { avatar_url: '/uploads/avatar-upload-1.jpg' }
    }, setResponse);
    assert.equal(setResponse.statusCode, 200);
    assert.equal(setResponse.body.success, true);
    assert.equal(setResponse.body.user.avatar_url, '/uploads/avatar-upload-1.jpg');
    assert.equal(db.getData().users[0].avatar_url, '/uploads/avatar-upload-1.jpg');

    const clearResponse = makeResponse();
    await AuthController.updateProfile({
      user,
      body: { avatar_url: '' }
    }, clearResponse);
    assert.equal(clearResponse.statusCode, 200);
    assert.equal(clearResponse.body.user.avatar_url, undefined);
    assert.equal(db.getData().users[0].avatar_url, undefined);
  } finally {
    db.data = originalData;
    db.save = originalSave;
  }
});

test('unsafe profile picture URLs are rejected', async () => {
  const originalData = db.getData();
  const originalSave = db.save;
  db.save = () => {};
  try {
    db.data = makeFixture();
    const user = db.getData().users[0];
    for (const avatarUrl of ['javascript:alert(1)', 'https://example.com/avatar.jpg']) {
      const response = makeResponse();
      await AuthController.updateProfile({
        user,
        body: { avatar_url: avatarUrl }
      }, response);
      assert.equal(response.statusCode, 400);
      assert.equal(db.getData().users[0].avatar_url, undefined);
    }
  } finally {
    db.data = originalData;
    db.save = originalSave;
  }
});
