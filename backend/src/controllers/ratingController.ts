import { Request, Response } from 'express';
import { uuidv4 } from '../utils/uuid';
import { db } from '../db';
import { AuthenticatedRequest } from '../middleware/auth';
import { RatingRecord } from '../types';

export class RatingController {
  /**
   * Submit or update a rating (1-5 stars).
   * - Admins can rate brokers, owners, or properties.
   * - Clients / users can rate properties or brokers.
   */
  public static submitRating(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const { target_type, target_id, score, comment } = req.body;
      if (!['property', 'broker', 'owner'].includes(target_type) || !target_id) {
        res.status(400).json({ success: false, error: 'Type ou cible d’évaluation invalide' });
        return;
      }

      const numericScore = Number(score);
      if (isNaN(numericScore) || numericScore < 1 || numericScore > 5) {
        res.status(400).json({ success: false, error: 'La note doit être comprise entre 1 et 5 étoiles' });
        return;
      }

      const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r));
      if (target_type === 'owner' && !isAdmin) {
        res.status(403).json({ success: false, error: 'Seul l’administrateur peut évaluer directement un propriétaire' });
        return;
      }

      const data = db.getData();
      if (!data.ratings) data.ratings = [];

      const existing = data.ratings.find(
        r => r.target_type === target_type && r.target_id === target_id && r.rater_id === req.user!.id
      );

      if (existing) {
        existing.score = numericScore;
        existing.comment = comment ? String(comment).trim() : existing.comment;
        existing.created_at = new Date().toISOString();
      } else {
        const record: RatingRecord = {
          id: uuidv4(),
          target_type,
          target_id,
          rater_id: req.user.id,
          rater_name: req.user.full_name,
          rater_role: isAdmin ? 'admin' : 'client',
          score: numericScore,
          comment: comment ? String(comment).trim() : undefined,
          created_at: new Date().toISOString()
        };
        data.ratings.unshift(record);
      }

      db.save(data);

      const targetRatings = data.ratings.filter(r => r.target_type === target_type && r.target_id === target_id);
      const average =
        targetRatings.length > 0
          ? Number((targetRatings.reduce((sum, r) => sum + r.score, 0) / targetRatings.length).toFixed(1))
          : 0;

      res.status(201).json({
        success: true,
        average,
        count: targetRatings.length,
        ratings: targetRatings
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de l’enregistrement de la note' });
    }
  }

  /**
   * Retrieve ratings summary & list for a property, broker, or owner
   */
  public static getRatings(req: Request, res: Response): void {
    try {
      const targetType = String(req.params.targetType);
      const targetId = String(req.params.targetId);
      const data = db.getData();
      const targetRatings = (data.ratings || []).filter(
        r => r.target_type === targetType && r.target_id === targetId
      );

      const average =
        targetRatings.length > 0
          ? Number((targetRatings.reduce((sum, r) => sum + r.score, 0) / targetRatings.length).toFixed(1))
          : 0;

      res.json({
        success: true,
        average,
        count: targetRatings.length,
        ratings: targetRatings
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement évaluations' });
    }
  }

  /**
   * Retrieve all ratings summary map (for admin users list)
   */
  public static getAllRatingsSummary(_req: AuthenticatedRequest, res: Response): void {
    try {
      const data = db.getData();
      const ratings = data.ratings || [];
      const summary: Record<string, { average: number; count: number }> = {};

      for (const r of ratings) {
        const key = `${r.target_type}:${r.target_id}`;
        if (!summary[key]) summary[key] = { average: 0, count: 0 };
        summary[key].average += r.score;
        summary[key].count += 1;
      }

      for (const key of Object.keys(summary)) {
        summary[key].average = Number((summary[key].average / summary[key].count).toFixed(1));
      }

      res.json({ success: true, summary });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement résumé évaluations' });
    }
  }
}
