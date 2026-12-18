import { Request, Response } from 'express';
import { randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { uuidv4 } from '../utils/uuid';
import { db } from '../db';
import { config } from '../config';
import { UserProfile, UserRole } from '../types';
import { AuthenticatedRequest } from '../middleware/auth';
import { matchesSecret } from '../utils/securityRules';
import {
  isClaimableLegacyDemoAdmin,
  isDemoAccount,
  LEGACY_DEMO_ADMIN_EMAIL,
  LEGACY_DEMO_ADMIN_ID
} from '../utils/demoAccounts';
import {
  revokeAdminRecoveryRequest,
  validateAdminRecoveryToken
} from '../utils/adminRecovery';

let adminSetupInProgress = false;
let adminRecoveryInProgress = false;

function isValidAvatarUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false;
  if (/^\/uploads\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp|gif|bmp|heic|heif)$/i.test(value)) {
    return true;
  }
  return (
    value.length <= 8_000_000 &&
    /^data:image\/(png|jpeg|jpg|webp|gif|bmp|heic|heif);base64,[A-Za-z0-9+/=\s]+$/i.test(value)
  );
}

export class AuthController {
  public static async register(req: Request, res: Response): Promise<void> {
    try {
      const { email, phone, password, full_name, city, role, preferred_language } = req.body;

      if (!email || !password || !full_name) {
        res.status(400).json({ success: false, error: 'Nom complet, e-mail et mot de passe sont obligatoires' });
        return;
      }

      const data = db.getData();
      const existingUser = data.users.find(u => u.email.toLowerCase() === email.toLowerCase());
      if (existingUser) {
        res.status(409).json({ success: false, error: 'Un compte avec cette adresse e-mail existe déjà' });
        return;
      }

      const assignedRoles: UserRole[] = ['customer'];
      if (role && ['property_owner', 'vehicle_seller', 'commissionaire'].includes(role)) {
        assignedRoles.push(role as UserRole);
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const newUser: UserProfile = {
        id: uuidv4(),
        email: email.toLowerCase(),
        phone: phone || '',
        password_hash: passwordHash,
        full_name,
        city: city || 'Goma',
        preferred_language: preferred_language || 'fr',
        preferred_currency: 'USD',
        kyc_status: 'not_submitted',
        is_active: true,
        roles: assignedRoles,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      data.users.unshift(newUser);

      // Audit log
      data.audit_logs.unshift({
        id: uuidv4(),
        user_id: newUser.id,
        user_name: newUser.full_name,
        action: 'USER_REGISTERED',
        target_entity: 'profiles',
        target_id: newUser.id,
        details: { roles: assignedRoles },
        created_at: new Date().toISOString()
      });

      db.save(data);

      const token = jwt.sign(
        { id: newUser.id, email: newUser.email, roles: newUser.roles },
        config.jwtSecret,
        { expiresIn: '7d' }
      );

      const userSafe = { ...newUser };
      delete userSafe.password_hash;

      res.status(201).json({
        success: true,
        message: 'Compte créé avec succès',
        token,
        user: userSafe
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({ success: false, error: 'Erreur lors de l’inscription' });
    }
  }

  public static async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({ success: false, error: 'E-mail et mot de passe requis' });
        return;
      }

      const data = db.getData();
      const user = data.users.find(u => u.email.toLowerCase() === email.toLowerCase());

      if (!user || !user.password_hash) {
        res.status(401).json({ success: false, error: 'Identifiants invalides' });
        return;
      }

      if (!user.is_active) {
        const isProductionDemo = config.isProduction && isDemoAccount(user);
        res.status(403).json({
          success: false,
          error: isProductionDemo
            ? 'Les comptes de démonstration sont désactivés en production. Créez et utilisez votre propre compte.'
            : 'Ce compte a été suspendu par l’administration'
        });
        return;
      }

      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) {
        res.status(401).json({ success: false, error: 'Identifiants invalides' });
        return;
      }

      const token = jwt.sign(
        { id: user.id, email: user.email, roles: user.roles },
        config.jwtSecret,
        { expiresIn: '7d' }
      );

      const userSafe = { ...user };
      delete userSafe.password_hash;

      res.json({
        success: true,
        message: 'Connexion réussie',
        token,
        user: userSafe
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ success: false, error: 'Erreur de connexion' });
    }
  }

  public static async me(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ success: false, error: 'Non authentifié' });
      return;
    }
    const userSafe = { ...req.user };
    delete userSafe.password_hash;
    res.json({ success: true, user: userSafe });
  }

  public static async updateProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const user = data.users.find(u => u.id === req.user!.id);
      if (!user) {
        res.status(404).json({ success: false, error: 'Utilisateur introuvable' });
        return;
      }

      const { full_name, phone, bio, city, address, preferred_language, preferred_currency, avatar_url } = req.body;

      if (full_name) user.full_name = full_name;
      if (phone) user.phone = phone;
      if (bio !== undefined) user.bio = bio;
      if (city) user.city = city;
      if (address !== undefined) user.address = address;
      if (preferred_language) user.preferred_language = preferred_language;
      if (preferred_currency) user.preferred_currency = preferred_currency;
      if (avatar_url !== undefined) {
        if (avatar_url === '') {
          delete user.avatar_url;
        } else if (!isValidAvatarUrl(avatar_url)) {
          res.status(400).json({
            success: false,
            error: 'Photo de profil invalide. Utilisez une image JPG, PNG, WEBP, GIF, BMP ou HEIC téléversée depuis votre appareil.'
          });
          return;
        } else {
          user.avatar_url = avatar_url;
        }
      }

      user.updated_at = new Date().toISOString();
      db.save(data);

      const userSafe = { ...user };
      delete userSafe.password_hash;

      res.json({
        success: true,
        message: 'Profil mis à jour avec succès',
        user: userSafe
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la mise à jour du profil' });
    }
  }

  /**
   * Check whether the one-time admin setup link is still available
   */
  public static getAdminSetupStatus(_req: Request, res: Response): void {
    res.set('Cache-Control', 'no-store, private');
    const data = db.getData();
    const used = Boolean(data.settings?.admin_setup_completed);
    const setupSecretConfigured = !config.isProduction || Boolean(config.adminSetupSecret);
    const database = db.getStatus();
    res.json({
      success: true,
      available: !used && setupSecretConfigured && database.connected,
      used,
      requires_secret: config.isProduction,
      configured: setupSecretConfigured,
      database_connected: database.connected,
      database_detail: database.connected ? undefined : database.detail
    });
  }

  /**
   * One-time admin account creation (permanently locks itself after first use)
   */
  public static async setupAdminOnce(req: Request, res: Response): Promise<void> {
    res.set('Cache-Control', 'no-store, private');
    if (config.isProduction) {
      if (!config.adminSetupSecret) {
        res.status(503).json({ success: false, error: 'Initialisation administrateur non configurée' });
        return;
      }
      if (!matchesSecret(config.adminSetupSecret, req.get('x-admin-setup-secret') || '')) {
        res.status(401).json({ success: false, error: 'Authentification administrateur invalide' });
        return;
      }
    }

    if (adminSetupInProgress) {
      res.status(409).json({ success: false, error: 'Une création administrateur est déjà en cours.' });
      return;
    }
    adminSetupInProgress = true;

    try {
      if (!db.getStatus().connected) {
        res.status(503).json({
          success: false,
          error: 'La base de données doit être connectée avant de créer le compte administrateur.'
        });
        return;
      }

      const { email, phone, full_name, city } = req.body;
      const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const normalizedName = typeof full_name === 'string' ? full_name.trim() : '';
      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
        !normalizedName
      ) {
        res.status(400).json({
          success: false,
          error: 'Nom complet et adresse e-mail valide requis.'
        });
        return;
      }

      const data = structuredClone(db.getData());
      if (data.settings?.admin_setup_completed) {
        res.status(403).json({
          success: false,
          error: 'Ce lien unique de création administrateur a déjà été utilisé et est désormais désactivé.'
        });
        return;
      }

      const existing = data.users.find(u => u.email.toLowerCase() === normalizedEmail);
      const canClaimDemoAdmin = normalizedEmail === LEGACY_DEMO_ADMIN_EMAIL &&
        existing &&
        isClaimableLegacyDemoAdmin(existing);
      if (existing && !canClaimDemoAdmin) {
        res.status(409).json({
          success: false,
          error: 'Un compte avec cette adresse e-mail existe déjà.'
        });
        return;
      }

      if (canClaimDemoAdmin) {
        data.users = data.users.filter(user => user.id !== existing.id);
      }

      const temporaryPassword = randomBytes(24).toString('base64url');
      const passwordHash = await bcrypt.hash(temporaryPassword, 12);
      const newAdmin: UserProfile = {
        id: uuidv4(),
        email: normalizedEmail,
        phone: phone ? String(phone).trim() : '',
        password_hash: passwordHash,
        full_name: normalizedName,
        city: city || 'Goma',
        preferred_language: 'fr',
        preferred_currency: 'USD',
        kyc_status: 'verified',
        is_active: true,
        roles: ['admin', 'super_admin'],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      data.users.unshift(newAdmin);

      if (!data.settings) data.settings = {};
      data.settings.admin_setup_completed = true;
      data.settings.admin_setup_used_at = new Date().toISOString();

      data.audit_logs.unshift({
        id: uuidv4(),
        user_id: newAdmin.id,
        user_name: newAdmin.full_name,
        action: 'ADMIN_ONE_TIME_SETUP_COMPLETED',
        target_entity: 'profiles',
        target_id: newAdmin.id,
        details: { email: newAdmin.email },
        created_at: new Date().toISOString()
      });

      try {
        await db.saveAndWait(data);
      } catch (error) {
        console.error('Admin setup persistence failed:', error);
        res.status(503).json({
          success: false,
          error: 'Le compte administrateur n’a pas été enregistré. Vérifiez la connexion MySQL puis réessayez.'
        });
        return;
      }

      const token = jwt.sign(
        { id: newAdmin.id, email: newAdmin.email, roles: newAdmin.roles },
        config.jwtSecret,
        { expiresIn: '7d' }
      );

      const userSafe = { ...newAdmin };
      delete userSafe.password_hash;

      res.status(201).json({
        success: true,
        message: 'Compte administrateur créé. Le mot de passe temporaire est affiché une seule fois.',
        token,
        user: userSafe,
        temporary_password: temporaryPassword
      });
    } catch (error) {
      console.error('Admin setup error:', error);
      res.status(500).json({ success: false, error: 'Erreur lors de la création du compte administrateur' });
    } finally {
      adminSetupInProgress = false;
    }
  }

  /**
   * Check a one-time admin recovery link without consuming it.
   * Used by the special recovery page before rendering the form.
   */
  public static validateAdminRecovery(req: Request, res: Response): void {
    res.set('Cache-Control', 'no-store, private');
    const tokenCheck = validateAdminRecoveryToken(req.body?.token);
    if (!tokenCheck.valid || !tokenCheck.request) {
      res.status(400).json({
        success: false,
        error: tokenCheck.error || 'Lien de récupération invalide.'
      });
      return;
    }

    const usedHashes = db.getData().settings?.admin_recovery_used_tokens;
    if (Array.isArray(usedHashes) && usedHashes.includes(tokenCheck.request.token_hash)) {
      res.status(400).json({
        success: false,
        error: 'Ce lien de récupération a déjà été utilisé.'
      });
      return;
    }

    res.json({
      success: true,
      valid: true,
      email: tokenCheck.email || null,
      expires_at: tokenCheck.expiresAt,
      database_connected: db.getStatus().connected
    });
  }

  /**
   * One-time admin recovery. The link is created on the server by
   * scripts/create-admin-recovery-link.js and is required even when the
   * normal one-time setup has already been used.
   */
  public static async recoverAdmin(req: Request, res: Response): Promise<void> {
    res.set('Cache-Control', 'no-store, private');
    const tokenCheck = validateAdminRecoveryToken(req.body?.token);
    if (!tokenCheck.valid || !tokenCheck.request) {
      res.status(401).json({
        success: false,
        error: tokenCheck.error || 'Lien de récupération invalide.'
      });
      return;
    }

    const tokenHash = tokenCheck.request.token_hash;
    const currentSettings = db.getData().settings;
    if (Array.isArray(currentSettings?.admin_recovery_used_tokens) &&
        currentSettings.admin_recovery_used_tokens.includes(tokenHash)) {
      res.status(401).json({
        success: false,
        error: 'Ce lien de récupération a déjà été utilisé.'
      });
      return;
    }

    if (adminRecoveryInProgress) {
      res.status(409).json({ success: false, error: 'Une récupération administrateur est déjà en cours.' });
      return;
    }
    adminRecoveryInProgress = true;

    try {
      if (!db.getStatus().connected) {
        res.status(503).json({
          success: false,
          error: 'La base de données doit être connectée avant de récupérer le compte administrateur.'
        });
        return;
      }

      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const normalizedEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const normalizedName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || !normalizedName) {
        res.status(400).json({
          success: false,
          error: 'Nom complet et adresse e-mail valide requis.'
        });
        return;
      }

      if (tokenCheck.email && tokenCheck.email.toLowerCase() !== normalizedEmail) {
        res.status(400).json({
          success: false,
          error: `Ce lien de récupération est réservé à l’adresse ${tokenCheck.email}.`
        });
        return;
      }

      const now = new Date().toISOString();
      const data = structuredClone(db.getData());
      if (!data.settings) data.settings = {};

      const existing = data.users.find(u => u.email.toLowerCase() === normalizedEmail);
      const isLegacyDemoAdmin = Boolean(
        existing &&
        existing.id === LEGACY_DEMO_ADMIN_ID &&
        existing.email.toLowerCase() === LEGACY_DEMO_ADMIN_EMAIL
      );
      const existingIsAdmin = Boolean(
        existing && existing.roles.some(role => role === 'admin' || role === 'super_admin')
      );

      if (existing && !existingIsAdmin && !isLegacyDemoAdmin) {
        res.status(409).json({
          success: false,
          error: 'Cette adresse e-mail appartient déjà à un compte non administrateur. Choisissez une autre adresse.'
        });
        return;
      }

      const temporaryPassword = randomBytes(24).toString('base64url');
      const passwordHash = await bcrypt.hash(temporaryPassword, 12);
      let mode: 'created' | 'password_reset';
      let admin: UserProfile;

      if (existing && !isLegacyDemoAdmin) {
        existing.email = normalizedEmail;
        existing.full_name = normalizedName;
        if (body.phone !== undefined) existing.phone = String(body.phone).trim();
        if (body.city !== undefined && String(body.city).trim()) existing.city = String(body.city).trim();
        existing.password_hash = passwordHash;
        existing.roles = Array.from(new Set([...(existing.roles || []), 'admin', 'super_admin'])) as UserRole[];
        existing.is_active = true;
        existing.kyc_status = 'verified';
        existing.updated_at = now;
        admin = existing;
        mode = 'password_reset';
      } else {
        if (isLegacyDemoAdmin && existing) {
          data.users = data.users.filter(user => user.id !== existing.id);
        }
        admin = {
          id: uuidv4(),
          email: normalizedEmail,
          phone: body.phone ? String(body.phone).trim() : '',
          password_hash: passwordHash,
          full_name: normalizedName,
          city: body.city && String(body.city).trim() ? String(body.city).trim() : 'Goma',
          preferred_language: 'fr',
          preferred_currency: 'USD',
          kyc_status: 'verified',
          is_active: true,
          roles: ['admin', 'super_admin'],
          created_at: now,
          updated_at: now
        };
        data.users.unshift(admin);
        mode = 'created';
      }

      data.settings.admin_setup_completed = true;
      data.settings.admin_setup_used_at = data.settings.admin_setup_used_at || now;
      data.settings.admin_recovery_used_at = now;
      const usedHashes = Array.isArray(data.settings.admin_recovery_used_tokens)
        ? data.settings.admin_recovery_used_tokens.filter((hash: unknown) => hash !== tokenHash)
        : [];
      data.settings.admin_recovery_used_tokens = [...usedHashes, tokenHash].slice(-20);

      data.audit_logs.unshift({
        id: uuidv4(),
        user_id: admin.id,
        user_name: admin.full_name,
        action: mode === 'created'
          ? 'ADMIN_CREATED_BY_RECOVERY_LINK'
          : 'ADMIN_PASSWORD_RESET_BY_RECOVERY_LINK',
        target_entity: 'profiles',
        target_id: admin.id,
        details: { email: admin.email, mode },
        created_at: now
      });

      try {
        await db.saveAndWait(data);
      } catch (error) {
        console.error('Admin recovery persistence failed:', error);
        res.status(503).json({
          success: false,
          error: 'Le compte administrateur n’a pas été enregistré. Vérifiez la connexion à la base de données puis réessayez.'
        });
        return;
      }

      revokeAdminRecoveryRequest();

      const token = jwt.sign(
        { id: admin.id, email: admin.email, roles: admin.roles },
        config.jwtSecret,
        { expiresIn: '7d' }
      );
      const userSafe = { ...admin };
      delete userSafe.password_hash;

      res.status(201).json({
        success: true,
        message: mode === 'created'
          ? 'Compte administrateur créé. Le mot de passe temporaire est affiché une seule fois.'
          : 'Mot de passe administrateur réinitialisé. Le nouveau mot de passe temporaire est affiché une seule fois.',
        token,
        user: userSafe,
        temporary_password: temporaryPassword,
        recovered: true,
        mode
      });
    } catch (error) {
      console.error('Admin recovery error:', error);
      res.status(500).json({ success: false, error: 'Erreur lors de la récupération du compte administrateur' });
    } finally {
      adminRecoveryInProgress = false;
    }
  }
}
