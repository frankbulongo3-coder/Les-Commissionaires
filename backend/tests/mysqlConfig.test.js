const assert = require('node:assert/strict');
const { test } = require('node:test');
const { resolveMysqlConfig } = require('../dist/utils/mysqlConfig.js');

const environmentConfig = {
  host: 'localhost',
  port: 3306,
  user: 'cpanel_newuser',
  password: '',
  database: 'cpanel_newdb'
};

const savedConfig = {
  host: 'localhost',
  port: 3306,
  user: 'old-user',
  password: '',
  database: 'old-database'
};

test('cPanel MySQL environment settings take precedence over a saved fallback', () => {
  assert.deepEqual(
    resolveMysqlConfig({ MYSQL_DATABASE: environmentConfig.database }, environmentConfig, savedConfig),
    environmentConfig
  );
});

test('saved MySQL settings remain available when no environment settings are configured', () => {
  assert.deepEqual(resolveMysqlConfig({}, environmentConfig, savedConfig), savedConfig);
});

test('environment settings are returned when no saved configuration exists', () => {
  assert.deepEqual(resolveMysqlConfig({}, environmentConfig, null), environmentConfig);
});
