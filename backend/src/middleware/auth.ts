import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { db } from '../db';
import { UserProfile, UserRole } from '../types';

export interface AuthenticatedRequest extends Request {
  user?: UserProfile;
}

const lastSavedPresence = new Map<string, number>();

export function touchUserPresence(user: UserProfile): void {
  const now = Date.now();
  user.last_seen_at = new Date(now).toISOString();
  const prevSaved = lastSavedPresence.get(user.id) || 0;
  if (now - prevSaved > 30000) {
    lastSavedPresence.set(user.id, now);
    db.save();
  }
}

export function isUserOnline(lastSeenAt?: string): boolean {
  if (!lastSeenAt) return false;
  return Date.now() - new Date(lastSeenAt).getTime() <= 2 * 60 * 1000;
}

export const authenticate = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Accès non autorisé: Jeton manquant' });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as { id: string; email: string };
    const user = db.getData().users.find(u => u.id === decoded.id);

    if (!user || !user.is_active) {
      res.status(401).json({ success: false, error: 'Compte introuvable ou suspendu' });
      return;
    }

    touchUserPresence(user);
    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ success: false, error: 'Jeton d’authentification expiré ou invalide' });
  }
};

export const optionalAuthenticate = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as { id: string; email: string };
    const user = db.getData().users.find(u => u.id === decoded.id);
    if (user && user.is_active) {
      touchUserPresence(user);
      req.user = user;
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
};

export const requireRoles = (roles: UserRole[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: 'Veuillez vous connecter' });
      return;
    }

    const hasRole = req.user.roles.some(role => roles.includes(role));
    if (!hasRole && !req.user.roles.includes('super_admin') && !req.user.roles.includes('admin')) {
      res.status(403).json({
        success: false,
        error: 'Permissions insuffisantes pour cette opération'
      });
      return;
    }

    next();
  };
};

export const requireAdmin = requireRoles(['admin', 'super_admin']);
export const requireAgent = requireRoles(['commissionaire', 'real_estate_agent', 'automotive_agent']);
