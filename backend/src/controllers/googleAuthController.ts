import { randomBytes, timingSafeEqual } from 'crypto';
import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { db } from '../db';
import { UserProfile, UserRole } from '../types';
import { uuidv4 } from '../utils/uuid';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
const GOOGLE_STATE_COOKIE = 'lc_google_oauth_state';
const GOOGLE_STATE_TTL_SECONDS = 10 * 60;
const GOOGLE_EXCHANGE_TTL_SECONDS = 5 * 60;

const allowedExtraRoles: UserRole[] = ['property_owner', 'vehicle_seller', 'commissionaire'];
const usedExchangeTokens = new Map<string, number>();

interface GoogleStatePayload {
  scope: 'google_oauth_state';
  nonce: string;
  mode: 'login' | 'register';
  role?: UserRole;
  city?: string;
  language?: 'fr' | 'en' | 'sw';
  redirectUri: string;
}

interface GoogleExchangePayload {
  scope: 'google_oauth_exchange';
  sub: string;
  jti: string;
  exp?: number;
}

interface GoogleTokenResponse {
  access_token?: string;
  id_token?: string;
  error?: string;
}

interface GoogleUserInfo {
  sub?: string;
  email?: string;
  email_verified?: boolean | string;
  name?: string;
}

function getQueryString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function getFrontendBase(req: Request): string {
  if (config.appUrl) return config.appUrl.replace(/\/+$/, '');
  if (config.isProduction) return `https://${config.domain}`.replace(/\/+$/, '');
  const host = req.get('host') || config.domain;
  return `${req.protocol}://${host}`;
}

function getGoogleRedirectUri(req: Request): string {
  return config.googleAuth.redirectUri || `${getFrontendBase(req)}/api/v1/auth/google/callback`;
}

function secureCookies(req: Request): boolean {
  return config.isProduction || getFrontendBase(req).startsWith('https://');
}

function stateCookieOptions(req: Request) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: secureCookies(req),
    path: '/api/v1/auth/google',
    maxAge: GOOGLE_STATE_TTL_SECONDS * 1000
  };
}

function clearStateCookie(req: Request, res: Response): void {
  res.clearCookie(GOOGLE_STATE_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureCookies(req),
    path: '/api/v1/auth/google'
  });
}

function redirectToFrontend(req: Request, res: Response, suffix: string): void {
  res.redirect(302, `${getFrontendBase(req)}/#/google-callback?${suffix}`);
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const cookieName = part.slice(0, separator).trim();
    if (cookieName !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 15000): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

function issueSessionToken(user: UserProfile): string {
  return jwt.sign(
    { id: user.id, email: user.email, roles: user.roles },
    config.jwtSecret,
    { expiresIn: '7d', algorithm: 'HS256' }
  );
}

function safeUser(user: UserProfile): Omit<UserProfile, 'password_hash'> {
  const userSafe = { ...user };
  delete userSafe.password_hash;
  return userSafe;
}

function pruneUsedExchangeTokens(now: number): void {
  for (const [jti, expiresAt] of usedExchangeTokens) {
    if (expiresAt <= now) usedExchangeTokens.delete(jti);
  }
}

export class GoogleAuthController {
  public static status(req: Request, res: Response): void {
    res.set('Cache-Control', 'no-store, private');
    res.json({
      success: true,
      configured: config.googleAuth.enabled,
      startUrl: `${getFrontendBase(req)}/api/v1/auth/google/start`
    });
  }

  public static start(req: Request, res: Response): void {
    res.set('Cache-Control', 'no-store, private');

    if (!config.googleAuth.enabled) {
      redirectToFrontend(req, res, 'error=not_configured');
      return;
    }

    const mode = getQueryString(req.query.mode) === 'register' ? 'register' : 'login';
    const requestedRole = getQueryString(req.query.role);
    const requestedCity = getQueryString(req.query.city);
    const requestedLanguage = getQueryString(req.query.lang);
    const role = requestedRole && allowedExtraRoles.includes(requestedRole as UserRole)
      ? (requestedRole as UserRole)
      : undefined;
    const city = requestedCity?.trim().slice(0, 80) || undefined;
    const language = requestedLanguage && ['fr', 'en', 'sw'].includes(requestedLanguage)
      ? (requestedLanguage as 'fr' | 'en' | 'sw')
      : undefined;
    const nonce = randomBytes(32).toString('hex');
    const redirectUri = getGoogleRedirectUri(req);

    const state = jwt.sign(
      {
        scope: 'google_oauth_state',
        nonce,
        mode,
        role,
        city,
        language,
        redirectUri
      } satisfies GoogleStatePayload,
      config.jwtSecret,
      { expiresIn: `${GOOGLE_STATE_TTL_SECONDS}s`, algorithm: 'HS256' }
    );

    res.cookie(GOOGLE_STATE_COOKIE, nonce, stateCookieOptions(req));

    const params = new URLSearchParams({
      client_id: config.googleAuth.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      access_type: 'online',
      prompt: 'select_account'
    });

    res.redirect(302, `${GOOGLE_AUTH_URL}?${params.toString()}`);
  }

  public static async callback(req: Request, res: Response): Promise<void> {
    res.set('Cache-Control', 'no-store, private');
    try {
      if (!config.googleAuth.enabled) {
        clearStateCookie(req, res);
        redirectToFrontend(req, res, 'error=not_configured');
        return;
      }

      const googleError = getQueryString(req.query.error);
      const code = getQueryString(req.query.code);
      const state = getQueryString(req.query.state);

      if (googleError) {
        clearStateCookie(req, res);
        redirectToFrontend(req, res, 'error=google_denied');
        return;
      }
      if (!code || !state) {
        clearStateCookie(req, res);
        redirectToFrontend(req, res, 'error=invalid_state');
        return;
      }

      let statePayload: GoogleStatePayload;
      try {
        const verified = jwt.verify(state, config.jwtSecret, { algorithms: ['HS256'] });
        if (typeof verified === 'string' || verified.scope !== 'google_oauth_state') {
          throw new Error('Invalid state scope');
        }
        statePayload = verified as unknown as GoogleStatePayload;
      } catch {
        clearStateCookie(req, res);
        redirectToFrontend(req, res, 'error=invalid_state');
        return;
      }

      const stateCookie = readCookie(req, GOOGLE_STATE_COOKIE);
      if (
        !stateCookie ||
        !statePayload.nonce ||
        typeof statePayload.redirectUri !== 'string' ||
        !safeEqual(stateCookie, statePayload.nonce)
      ) {
        clearStateCookie(req, res);
        redirectToFrontend(req, res, 'error=invalid_state');
        return;
      }
      clearStateCookie(req, res);

      const tokenResponse = await fetchWithTimeout(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json'
        },
        body: new URLSearchParams({
          client_id: config.googleAuth.clientId,
          client_secret: config.googleAuth.clientSecret,
          redirect_uri: statePayload.redirectUri,
          code,
          grant_type: 'authorization_code'
        })
      });
      if (!tokenResponse.ok) {
        redirectToFrontend(req, res, 'error=exchange_failed');
        return;
      }

      const tokenData = await tokenResponse.json() as GoogleTokenResponse;
      if (!tokenData.access_token) {
        redirectToFrontend(req, res, 'error=exchange_failed');
        return;
      }

      const userInfoResponse = await fetchWithTimeout(GOOGLE_USERINFO_URL, {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          Accept: 'application/json'
        }
      });
      if (!userInfoResponse.ok) {
        redirectToFrontend(req, res, 'error=profile_failed');
        return;
      }

      const profile = await userInfoResponse.json() as GoogleUserInfo;
      const emailVerified = profile.email_verified === true || profile.email_verified === 'true';
      const email = profile.email?.trim().toLowerCase();
      if (!email || !profile.sub || !emailVerified) {
        redirectToFrontend(req, res, 'error=email_unverified');
        return;
      }

      const data = db.getData();
      let user = data.users.find(candidate => candidate.email.toLowerCase() === email);
      let created = false;
      const now = new Date().toISOString();

      if (!user) {
        if (statePayload.mode !== 'register') {
          redirectToFrontend(req, res, 'error=no_account');
          return;
        }

        const roles: UserRole[] = ['customer'];
        if (statePayload.role && allowedExtraRoles.includes(statePayload.role)) {
          roles.push(statePayload.role);
        }
        user = {
          id: uuidv4(),
          email,
          phone: '',
          full_name: (profile.name || email.split('@')[0] || 'Utilisateur Google').trim().slice(0, 120),
          google_id: profile.sub,
          city: statePayload.city?.trim().slice(0, 80) || 'Goma',
          preferred_language: statePayload.language || 'fr',
          preferred_currency: 'USD',
          kyc_status: 'not_submitted',
          is_active: true,
          roles,
          created_at: now,
          updated_at: now
        };
        data.users.unshift(user);
        created = true;

        if (Array.isArray(data.audit_logs)) {
          data.audit_logs.unshift({
            id: uuidv4(),
            user_id: user.id,
            user_name: user.full_name,
            action: 'USER_REGISTERED',
            target_entity: 'profiles',
            target_id: user.id,
            details: { roles, method: 'google' },
            created_at: now
          });
        }
      } else {
        if (!user.is_active) {
          redirectToFrontend(req, res, 'error=inactive');
          return;
        }
        user.google_id = profile.sub;
        user.updated_at = now;
      }

      db.save(data);

      const exchangeToken = jwt.sign(
        { scope: 'google_oauth_exchange', sub: user.id, jti: uuidv4() },
        config.jwtSecret,
        { expiresIn: `${GOOGLE_EXCHANGE_TTL_SECONDS}s`, algorithm: 'HS256' }
      );

      const suffix = `code=${encodeURIComponent(exchangeToken)}${created ? '&new=1' : ''}`;
      redirectToFrontend(req, res, suffix);
    } catch (error) {
      console.error('Google OAuth callback error:', error instanceof Error ? error.message : 'unknown error');
      clearStateCookie(req, res);
      try {
        redirectToFrontend(req, res, 'error=server_error');
      } catch {
        res.status(500).json({ success: false, error: 'Erreur de connexion Google' });
      }
    }
  }

  public static exchange(req: Request, res: Response): void {
    res.set('Cache-Control', 'no-store, private');
    try {
      const code = getQueryString(req.body?.code);
      if (!code) {
        res.status(400).json({ success: false, error: 'Code de connexion Google manquant.' });
        return;
      }

      let payload: GoogleExchangePayload;
      try {
        const verified = jwt.verify(code, config.jwtSecret, { algorithms: ['HS256'] });
        if (typeof verified === 'string' || verified.scope !== 'google_oauth_exchange') {
          throw new Error('Invalid exchange scope');
        }
        payload = verified as unknown as GoogleExchangePayload;
      } catch {
        res.status(401).json({ success: false, error: 'Code de connexion Google invalide ou expiré.' });
        return;
      }

      const now = Date.now();
      pruneUsedExchangeTokens(now);
      if (!payload.sub || !payload.jti || usedExchangeTokens.has(payload.jti)) {
        res.status(401).json({ success: false, error: 'Ce code de connexion Google a déjà été utilisé.' });
        return;
      }
      usedExchangeTokens.set(payload.jti, payload.exp ? payload.exp * 1000 : now + GOOGLE_EXCHANGE_TTL_SECONDS * 1000);

      const data = db.getData();
      const user = data.users.find(candidate => candidate.id === payload.sub);
      if (!user || !user.is_active) {
        res.status(401).json({ success: false, error: 'Compte introuvable ou suspendu.' });
        return;
      }

      res.json({
        success: true,
        token: issueSessionToken(user),
        user: safeUser(user)
      });
    } catch {
      res.status(500).json({ success: false, error: 'Erreur lors de la connexion Google.' });
    }
  }
}
