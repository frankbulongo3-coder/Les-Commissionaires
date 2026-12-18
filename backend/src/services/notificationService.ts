import { uuidv4 } from '../utils/uuid';
import { db } from '../db';
import { NotificationItem, NotificationType } from '../types';

export class NotificationService {
  /**
   * Create and persist a new notification for a user
   */
  public static create(
    userId: string,
    title: string,
    message: string,
    type: NotificationType = 'info',
    link?: string
  ): NotificationItem {
    const data = db.getData();
    if (!data.notifications) {
      data.notifications = [];
    }

    const notification: NotificationItem = {
      id: uuidv4(),
      user_id: userId,
      title,
      message,
      link,
      type,
      is_read: false,
      created_at: new Date().toISOString()
    };

    data.notifications.unshift(notification);
    db.save(data);

    return notification;
  }

  /**
   * Get all notifications for a specific user sorted by most recent
   */
  public static getForUser(userId: string): { notifications: NotificationItem[]; unread_count: number } {
    const data = db.getData();
    const userNotifs = (data.notifications || [])
      .filter(n => n.user_id === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const unread_count = userNotifs.filter(n => !n.is_read).length;

    return {
      notifications: userNotifs,
      unread_count
    };
  }

  /**
   * Mark a single notification as read
   */
  public static markAsRead(notificationId: string, userId: string): boolean {
    const data = db.getData();
    const notif = (data.notifications || []).find(n => n.id === notificationId && n.user_id === userId);
    if (!notif) return false;

    notif.is_read = true;
    db.save(data);
    return true;
  }

  /**
   * Mark all notifications of a user as read
   */
  public static markAllAsRead(userId: string): number {
    const data = db.getData();
    let updated = 0;
    (data.notifications || []).forEach(n => {
      if (n.user_id === userId && !n.is_read) {
        n.is_read = true;
        updated++;
      }
    });

    if (updated > 0) {
      db.save(data);
    }
    return updated;
  }

  /**
   * Delete a notification
   */
  public static delete(notificationId: string, userId: string): boolean {
    const data = db.getData();
    const initialLen = (data.notifications || []).length;
    data.notifications = (data.notifications || []).filter(
      n => !(n.id === notificationId && n.user_id === userId)
    );

    if (data.notifications.length !== initialLen) {
      db.save(data);
      return true;
    }
    return false;
  }
}
