import fs from 'fs';
import path from 'path';
import { createHash, timingSafeEqual } from 'crypto';

/**
 * One-time admin recovery links are generated on the server by
 * scripts/create-admin-recovery-link.js. Only the SHA-256 hash of the
 * high-entropy token is written to disk; the raw token exists only in the
 * link printed by that script.
 */
export const adminRecoveryTokenFile = path.resolve(__dirname, '../../data/admin-recovery-token.json');

export interface AdminRecoveryRequest {
  created_at: string;
  expires_at: string;
  token_hash: string;
  email?: string;
}

export interface AdminRecoveryValidation {
  valid: boolean;
  request?: AdminRecoveryRequest;
  email?: string;
  expiresAt?: string;
  error?: string;
}

export function hashAdminRecoveryToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function readAdminRecoveryRequest(): AdminRecoveryRequest | null {
  try {
    if (!fs.existsSync(adminRecoveryTokenFile)) return null;
    const parsed = JSON.parse(fs.readFileSync(adminRecoveryTokenFile, 'utf8'));
    if (!parsed || typeof parsed.token_hash !== 'string' || typeof parsed.expires_at !== 'string') {
      return null;
    }
    return {
      created_at: typeof parsed.created_at === 'string' ? parsed.created_at : '',
      expires_at: parsed.expires_at,
      token_hash: parsed.token_hash,
      ...(typeof parsed.email === 'string' && parsed.email.trim()
        ? { email: parsed.email.trim().toLowerCase() }
        : {})
    };
  } catch {
    return null;
  }
}

export function validateAdminRecoveryToken(token: unknown): AdminRecoveryValidation {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{32,}$/.test(token)) {
    return { valid: false, error: 'Lien de récupération invalide.' };
  }

  const request = readAdminRecoveryRequest();
  if (!request) {
    return { valid: false, error: 'Aucun lien de récupération actif. Générez-en un nouveau sur le serveur.' };
  }

  const expected = Buffer.from(request.token_hash, 'hex');
  const actual = Buffer.from(hashAdminRecoveryToken(token), 'hex');
  if (expected.length === 0 || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return { valid: false, error: 'Lien de récupération invalide.' };
  }

  const expiresAt = new Date(request.expires_at).getTime();
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    return { valid: false, error: 'Ce lien de récupération a expiré. Générez-en un nouveau sur le serveur.' };
  }

  return { valid: true, request, email: request.email, expiresAt: request.expires_at };
}

export function revokeAdminRecoveryRequest(): void {
  try {
    if (fs.existsSync(adminRecoveryTokenFile)) fs.unlinkSync(adminRecoveryTokenFile);
  } catch {
    console.error('Unable to remove admin recovery token file after use');
  }
}
