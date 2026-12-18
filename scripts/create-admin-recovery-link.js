#!/usr/bin/env node
/**
 * Creates a one-time administrator recovery link.
 *
 * The raw token is only printed in the URL. Only its SHA-256 hash is stored
 * in backend/data/admin-recovery-token.json for the running server to check.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'backend', 'data');
const TOKEN_FILE = path.join(DATA_DIR, 'admin-recovery-token.json');

function readEnvValue(name) {
  try {
    const envPath = path.join(ROOT, '.env');
    if (!fs.existsSync(envPath)) return '';
    const line = fs.readFileSync(envPath, 'utf8').split(/\r?\n/).find(item => {
      return new RegExp(`^\\s*${name}\\s*=`).test(item);
    });
    if (!line) return '';
    return line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '');
  } catch {
    return '';
  }
}

function usage() {
  console.log(`
Usage:
  node scripts/create-admin-recovery-link.js [options]

Options:
  --email <address>     Bind the link to one administrator email (recommended).
  --minutes <n>         Lifetime in minutes (default: 30, maximum: 1440).
  --base-url <url>      Public site URL (default: https://<APP_DOMAIN> or
                        https://commissionaires243.store).
  --revoke              Delete any active recovery link instead of creating one.
  --help                Show this message.

Examples:
  node scripts/create-admin-recovery-link.js --email admin@example.cd
  node scripts/create-admin-recovery-link.js --base-url http://localhost:5000
`);
}

let email = '';
let minutes = 30;
let baseUrl = '';
let revoke = false;

const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--help' || arg === '-h') {
    usage();
    process.exit(0);
  }
  if (arg === '--revoke') {
    revoke = true;
    continue;
  }
  if (arg === '--email' || arg === '--minutes' || arg === '--base-url') {
    const value = args[i + 1];
    if (value === undefined || value.startsWith('--')) {
      console.error(`Missing value for ${arg}.`);
      usage();
      process.exit(1);
    }
    i += 1;
    if (arg === '--email') email = value.trim().toLowerCase();
    if (arg === '--minutes') minutes = Number(value);
    if (arg === '--base-url') baseUrl = value.trim();
    continue;
  }
  console.error(`Unknown option: ${arg}`);
  usage();
  process.exit(1);
}

if (revoke) {
  if (fs.existsSync(TOKEN_FILE)) {
    fs.unlinkSync(TOKEN_FILE);
    console.log('Active administrator recovery link revoked.');
  } else {
    console.log('No active administrator recovery link was found.');
  }
  process.exit(0);
}

if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Invalid --email address.');
  process.exit(1);
}
if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440) {
  console.error('--minutes must be between 1 and 1440.');
  process.exit(1);
}

const domain = baseUrl
  ? baseUrl
  : `https://${process.env.APP_DOMAIN || readEnvValue('APP_DOMAIN') || 'commissionaires243.store'}`;
const siteUrl = domain.replace(/\/+$/, '');

const token = crypto.randomBytes(32).toString('base64url');
const now = new Date();
const expiresAt = new Date(now.getTime() + minutes * 60 * 1000);
const record = {
  created_at: now.toISOString(),
  expires_at: expiresAt.toISOString(),
  ...(email ? { email } : {}),
  token_hash: crypto.createHash('sha256').update(token, 'utf8').digest('hex')
};

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.writeFileSync(TOKEN_FILE, `${JSON.stringify(record, null, 2)}\n`, {
  encoding: 'utf8',
  mode: 0o600
});

const link = `${siteUrl}/#/admin-setup?recovery=${encodeURIComponent(token)}`;

console.log('=====================================================');
console.log('  ONE-TIME ADMIN RECOVERY LINK');
console.log('=====================================================');
console.log(`Expires: ${expiresAt.toISOString()}`);
console.log(`Email:   ${email || '(not bound — choose one in the form)'}`);
console.log('');
console.log(link);
console.log('');
console.log('Open the link, submit the form, then save the temporary password shown once.');
console.log('The link is single-use, is deleted after success, and must stay private.');
console.log(`Token file written for the server: ${TOKEN_FILE}`);
