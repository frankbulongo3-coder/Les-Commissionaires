import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { NotificationService } from '../services/notificationService';

export class NotificationController {
  public static getNotifications(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const result = NotificationService.getForUser(req.user.id);
      res.json({
        success: true,
        notifications: result.notifications,
        unread_count: result.unread_count
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur récupération notifications' });
    }
  }

  public static markAsRead(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const id = String(req.params.id);
      const success = NotificationService.markAsRead(id, req.user.id);
      if (!success) {
        res.status(404).json({ success: false, error: 'Notification introuvable' });
        return;
      }

      res.json({ success: true, message: 'Notification marquée comme lue' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur mise à jour notification' });
    }
  }

  public static markAllAsRead(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const count = NotificationService.markAllAsRead(req.user.id);
      res.json({ success: true, message: `${count} notifications marquées comme lues` });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur mise à jour notifications' });
    }
  }

  public static deleteNotification(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const id = String(req.params.id);
      const success = NotificationService.delete(id, req.user.id);
      if (!success) {
        res.status(404).json({ success: false, error: 'Notification introuvable' });
        return;
      }

      res.json({ success: true, message: 'Notification supprimée' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur suppression notification' });
    }
  }
}
