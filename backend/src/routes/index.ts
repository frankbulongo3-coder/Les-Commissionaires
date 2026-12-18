import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { uuidv4 } from '../utils/uuid';
import { detectImage } from '../utils/imageValidation';
import { config } from '../config';

import { AuthController } from '../controllers/authController';
import { GoogleAuthController } from '../controllers/googleAuthController';
import { PropertyController } from '../controllers/propertyController';
import { VehicleController } from '../controllers/vehicleController';
import { BookingController } from '../controllers/bookingController';
import { PaymentController } from '../controllers/paymentController';
import { CommissionController } from '../controllers/commissionController';
import { MessagingController } from '../controllers/messagingController';
import { OfferController } from '../controllers/offerController';
import { GeographyController } from '../controllers/geographyController';
import { FavoriteController } from '../controllers/favoriteController';
import { AdminController } from '../controllers/adminController';
import { NotificationController } from '../controllers/notificationController';
import { RatingController } from '../controllers/ratingController';

import { authenticate, optionalAuthenticate, requireAdmin } from '../middleware/auth';

const router = Router();

// File upload setup (memory storage + writable directory fallback to prevent EACCES on cPanel)
const fallbackUploadDir = path.join(os.tmpdir(), 'les-commissionaires-uploads');
try {
  if (!fs.existsSync(config.uploadDir)) {
    fs.mkdirSync(config.uploadDir, { recursive: true, mode: 0o775 });
  }
} catch {
  // Ignore if primary uploadDir is read-only on cPanel; fallbackUploadDir/base64 will handle writes
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});

// File upload endpoint (supports up to 20 images per upload with cPanel EACCES fallback)
router.post('/upload', authenticate, (req: Request, res: Response) => {
  upload.array('files', 20)(req, res, (err: any) => {
    if (err) {
      res.status(400).json({ success: false, error: err.message || 'Erreur lors du téléversement des images' });
      return;
    }
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      res.status(400).json({ success: false, error: 'Aucun fichier image reçu' });
      return;
    }

    const detected = files.map(file => detectImage(file.buffer));
    if (detected.some(item => !item)) {
      res.status(400).json({
        success: false,
        error: 'Seules les images réelles JPG, PNG, WEBP, GIF, BMP ou HEIC sont autorisées (SVG et fichiers HTML refusés).'
      });
      return;
    }

    const urls: string[] = [];
    for (let index = 0; index < files.length; index += 1) {
      const f = files[index];
      const image = detected[index]!;
      const filename = `${uuidv4()}${image.extension}`;

      let saved = false;
      // 1. Try primary config.uploadDir
      try {
        if (!fs.existsSync(config.uploadDir)) {
          fs.mkdirSync(config.uploadDir, { recursive: true, mode: 0o775 });
        }
        fs.writeFileSync(path.join(config.uploadDir, filename), f.buffer);
        urls.push(`/uploads/${filename}`);
        saved = true;
      } catch {
        // Primary directory not writable (e.g., EACCES on cPanel) -> try tmpdir
      }

      // 2. Fallback to OS temp directory (served at /uploads as well)
      if (!saved) {
        try {
          if (!fs.existsSync(fallbackUploadDir)) {
            fs.mkdirSync(fallbackUploadDir, { recursive: true });
          }
          fs.writeFileSync(path.join(fallbackUploadDir, filename), f.buffer);
          urls.push(`/uploads/${filename}`);
          saved = true;
        } catch {
          // Tmpdir also unavailable -> fallback to inline data URL
        }
      }

      // 3. Ultimate fallback: inline data URI so upload never fails
      if (!saved) {
        urls.push(`data:${image.mime};base64,${f.buffer.toString('base64')}`);
      }
    }

    res.json({ success: true, urls });
  });
});

// 1. Auth routes
router.post('/auth/register', AuthController.register);
router.post('/auth/login', AuthController.login);
router.get('/auth/me', authenticate, AuthController.me);
router.put('/auth/profile', authenticate, AuthController.updateProfile);
router.get('/auth/google/status', GoogleAuthController.status);
router.get('/auth/google/start', GoogleAuthController.start);
router.get('/auth/google/callback', GoogleAuthController.callback);
router.post('/auth/google/exchange', GoogleAuthController.exchange);
router.get('/auth/admin-setup-status', AuthController.getAdminSetupStatus);
router.post('/auth/admin-setup', AuthController.setupAdminOnce);
router.post('/auth/admin-recovery/validate', AuthController.validateAdminRecovery);
router.post('/auth/admin-recovery', AuthController.recoverAdmin);

// 2. Geography routes
router.get('/geography/cities', GeographyController.getCities);
router.get('/geography/provinces', GeographyController.getProvinces);
router.get('/geography/communes', GeographyController.getCommunes);
router.get('/geography/cities/:cityId/communes', GeographyController.getCommunes);
router.get('/geography/neighborhoods', GeographyController.getNeighborhoods);
router.get('/geography/cities/:cityId/neighborhoods', GeographyController.getNeighborhoods);
router.post('/geography/cities', authenticate, requireAdmin, GeographyController.createCity);
router.post('/geography/neighborhoods', authenticate, requireAdmin, GeographyController.createNeighborhood);

// 3. Properties (Immobilier)
router.get('/properties', optionalAuthenticate, PropertyController.getAll);
router.get('/properties/:id', optionalAuthenticate, PropertyController.getById);
router.post('/properties', authenticate, PropertyController.create);
router.put('/properties/:id', authenticate, PropertyController.update);
router.delete('/properties/:id', authenticate, PropertyController.delete);

// 4. Vehicles (Automobile)
router.get('/vehicles', optionalAuthenticate, VehicleController.getAll);
router.get('/vehicles/:id', optionalAuthenticate, VehicleController.getById);
router.post('/vehicles', authenticate, VehicleController.create);
router.put('/vehicles/:id', authenticate, VehicleController.update);
router.delete('/vehicles/:id', authenticate, VehicleController.delete);

// 5. Bookings (Visits, Inspections, Test Drives)
router.post('/bookings', authenticate, BookingController.create);
router.get('/bookings/my', authenticate, BookingController.getMyBookings);
router.get('/bookings/agent', authenticate, BookingController.getAgentBookings);
router.patch('/bookings/:id/status', authenticate, BookingController.updateStatus);

// 6. Payments
router.post('/payments/initiate', authenticate, PaymentController.initiate);
router.post('/payments/pawapay/checkout', authenticate, PaymentController.createCheckout);
router.post('/payments/submit-proof', authenticate, PaymentController.submitProof);
router.get('/payments/sync/:id', authenticate, PaymentController.syncStatus);
router.post('/payments/verify', authenticate, requireAdmin, PaymentController.verify);
router.post('/payments/webhook', PaymentController.webhook);
router.post('/payments/pawapay/callback', PaymentController.pawapayCallback);
router.post('/payments/unipay/webhook', PaymentController.unipayWebhook);
router.get('/payments/history', authenticate, PaymentController.getHistory);
router.get('/payments/finance-summary', authenticate, PaymentController.getFinanceSummary);
router.get('/payments/gateways', PaymentController.getGatewaysStatus);

// 7. Commissions
router.get('/commissions/preview', CommissionController.preview);
router.get('/commissions/agent', authenticate, CommissionController.getAgentCommissions);
router.get('/commissions/all', authenticate, requireAdmin, CommissionController.getAllCommissions);
router.patch('/commissions/:id/status', authenticate, requireAdmin, CommissionController.updateStatus);

// 8. Messaging
router.get('/messages/conversations', authenticate, MessagingController.getConversations);
router.get('/messages/conversation/:conversationId', authenticate, MessagingController.getMessages);
router.post('/messages', authenticate, MessagingController.sendMessage);
router.get('/messages/unread/count', authenticate, MessagingController.getUnreadCount);
router.get('/messages/contacts', authenticate, MessagingController.getAvailableContacts);
router.patch('/messages/conversation/:conversationId/read', authenticate, MessagingController.markConversationAsRead);

// 9. Notifications
router.get('/notifications', authenticate, NotificationController.getNotifications);
router.patch('/notifications/read-all', authenticate, NotificationController.markAllAsRead);
router.patch('/notifications/:id/read', authenticate, NotificationController.markAsRead);
router.delete('/notifications/:id', authenticate, NotificationController.deleteNotification);

// 10. Offers
router.post('/offers', authenticate, OfferController.create);
router.get('/offers/my', authenticate, OfferController.getMyOffers);
router.patch('/offers/:id/status', authenticate, OfferController.updateStatus);

// 10. Favorites
router.post('/favorites/toggle', authenticate, FavoriteController.toggle);
router.get('/favorites/my', authenticate, FavoriteController.getMyFavorites);

// 11. Administration (/admin endpoints)
router.get('/admin/stats', authenticate, requireAdmin, AdminController.getStats);
router.patch('/admin/properties/:id', authenticate, requireAdmin, AdminController.moderateProperty);
router.patch('/admin/vehicles/:id', authenticate, requireAdmin, AdminController.moderateVehicle);
router.post('/admin/assign-agent', authenticate, requireAdmin, AdminController.assignAgent);
router.get('/admin/users', authenticate, requireAdmin, AdminController.getUsers);
router.patch('/admin/users/:id', authenticate, requireAdmin, AdminController.updateUserRoles);
router.patch('/admin/users/:id/password', authenticate, requireAdmin, AdminController.resetUserPassword);
router.delete('/admin/users/:id', authenticate, requireAdmin, AdminController.deleteUser);
router.post('/admin/reset-zero', authenticate, requireAdmin, AdminController.resetPlatformToZero);
router.get('/settings/public', AdminController.getPublicSettings);
router.patch('/admin/settings', authenticate, requireAdmin, AdminController.updateSettings);
router.put('/admin/profile', authenticate, requireAdmin, AdminController.updateOwnProfile);
router.get('/admin/db-status', authenticate, requireAdmin, AdminController.getDbStatus);
router.post('/admin/db-connect', authenticate, requireAdmin, AdminController.connectMysqlDb);
router.get('/admin/kyc', authenticate, requireAdmin, AdminController.getKycDocuments);
router.patch('/admin/kyc/:id', authenticate, requireAdmin, AdminController.reviewKyc);
router.get('/admin/audit-logs', authenticate, requireAdmin, AdminController.getAuditLogs);
router.post('/admin/announcements', authenticate, requireAdmin, AdminController.sendAnnouncement);
router.get('/admin/correlations', authenticate, requireAdmin, AdminController.getCorrelations);
router.get('/admin/conversations', authenticate, requireAdmin, MessagingController.getAllConversationsForAdmin);
router.get('/admin/conversations/:conversationId/messages', authenticate, requireAdmin, MessagingController.getConversationMessagesForAdmin);
router.get('/admin/offers', authenticate, requireAdmin, OfferController.getAllOffersForAdmin);
router.get('/admin/bookings', authenticate, requireAdmin, BookingController.getAllBookingsForAdmin);

// 12. Ratings (Property, Broker, Owner)
router.post('/ratings', authenticate, RatingController.submitRating);
router.get('/ratings/summary', authenticate, requireAdmin, RatingController.getAllRatingsSummary);
router.get('/ratings/:targetType/:targetId', RatingController.getRatings);

export default router;
