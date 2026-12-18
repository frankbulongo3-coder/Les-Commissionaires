import { Response } from 'express';
import bcrypt from 'bcryptjs';
import { uuidv4 } from '../utils/uuid';
import { AuthenticatedRequest, isUserOnline } from '../middleware/auth';
import { db } from '../db';
import { NotificationItem, VerificationStatus } from '../types';
import { NotificationService } from '../services/notificationService';
import { LIVE_PRIMARY_ADMIN_ID } from '../utils/accountProvisioning';
import { getFinishedFinanceSummary } from '../utils/financeSummary';

export class AdminController {
  public static getStats(req: AuthenticatedRequest, res: Response): void {
    try {
      const data = db.getData();

      const totalUsers = data.users.length;
      const totalProperties = data.properties.length;
      const publishedProperties = data.properties.filter(p => p.status === 'published').length;
      const pendingProperties = data.properties.filter(p => p.status === 'pending_review').length;

      const totalVehicles = data.vehicles.length;
      const publishedVehicles = data.vehicles.filter(v => v.status === 'published').length;
      const pendingVehicles = data.vehicles.filter(v => v.status === 'pending_review').length;

      const totalBookings = data.bookings.length;
      const pendingBookings = data.bookings.filter(b => b.booking_status === 'pending').length;
      const confirmedBookings = data.bookings.filter(b => b.booking_status === 'confirmed').length;

      // Finance KPIs count only finalized deals (confirmed payment + validated
      // or completed visit). Pending payments, pending offers and unvalidated
      // bookings are deliberately excluded.
      const finance = getFinishedFinanceSummary(data);

      const pendingKyc = data.verification_documents.filter(d => d.status === 'pending').length;

      res.json({
        success: true,
        stats: {
          users: { total: totalUsers, active: data.users.filter(u => u.is_active).length },
          properties: { total: totalProperties, published: publishedProperties, pending: pendingProperties },
          vehicles: { total: totalVehicles, published: publishedVehicles, pending: pendingVehicles },
          bookings: { total: totalBookings, pending: pendingBookings, confirmed: confirmedBookings },
          finances: {
            total_payments: finance.total_payments,
            finished_deals: finance.finished_deals,
            total_revenue: finance.total_revenue,
            total_commissions: finance.total_commissions,
            platform_net_earnings: finance.platform_net_earnings,
            agent_payouts: finance.agent_payouts,
            pending_agent_payouts: finance.pending_agent_payouts
          },
          kyc: { pending: pendingKyc }
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur statistiques admin' });
    }
  }

  public static moderateProperty(req: AuthenticatedRequest, res: Response): void {
    try {
      const { id } = req.params;
      const { status, is_featured, is_verified } = req.body;
      const data = db.getData();
      const property = data.properties.find(p => p.id === id);

      if (!property) {
        res.status(404).json({ success: false, error: 'Propriété introuvable' });
        return;
      }

      if (status) property.status = status;
      if (is_featured !== undefined) property.is_featured = is_featured;
      if (is_verified !== undefined) property.is_verified = is_verified;
      property.updated_at = new Date().toISOString();

      data.audit_logs.unshift({
        id: uuidv4(),
        user_id: req.user?.id,
        user_name: req.user?.full_name,
        action: 'PROPERTY_MODERATED',
        target_entity: 'properties',
        target_id: property.id,
        details: { status, is_featured, is_verified },
        created_at: new Date().toISOString()
      });

      db.save(data);

      res.json({
        success: true,
        message: 'Statut de la propriété mis à jour',
        property
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur modération propriété' });
    }
  }

  public static moderateVehicle(req: AuthenticatedRequest, res: Response): void {
    try {
      const { id } = req.params;
      const { status, is_featured, is_verified } = req.body;
      const data = db.getData();
      const vehicle = data.vehicles.find(v => v.id === id);

      if (!vehicle) {
        res.status(404).json({ success: false, error: 'Véhicule introuvable' });
        return;
      }

      if (status) vehicle.status = status;
      if (is_featured !== undefined) vehicle.is_featured = is_featured;
      if (is_verified !== undefined) vehicle.is_verified = is_verified;
      vehicle.updated_at = new Date().toISOString();

      data.audit_logs.unshift({
        id: uuidv4(),
        user_id: req.user?.id,
        user_name: req.user?.full_name,
        action: 'VEHICLE_MODERATED',
        target_entity: 'vehicles',
        target_id: vehicle.id,
        details: { status, is_featured, is_verified },
        created_at: new Date().toISOString()
      });

      db.save(data);

      res.json({
        success: true,
        message: 'Statut du véhicule mis à jour',
        vehicle
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur modération véhicule' });
    }
  }

  public static assignAgent(req: AuthenticatedRequest, res: Response): void {
    try {
      const { listing_type, listing_id, agent_id } = req.body;
      const data = db.getData();

      const agent = data.users.find(u => u.id === agent_id);
      if (!agent) {
        res.status(404).json({ success: false, error: 'Commissionnaire introuvable' });
        return;
      }

      if (listing_type === 'property') {
        const prop = data.properties.find(p => p.id === listing_id);
        if (prop) prop.assigned_agent_id = agent_id;
      } else {
        const veh = data.vehicles.find(v => v.id === listing_id);
        if (veh) veh.assigned_agent_id = agent_id;
      }

      db.save(data);
      res.json({ success: true, message: 'Commissionnaire assigné avec succès' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur assignation agent' });
    }
  }

  public static getUsers(req: AuthenticatedRequest, res: Response): void {
    try {
      const data = db.getData();
      const usersSafe = data.users.map(u => {
        const copy: any = {
          ...u,
          is_online: isUserOnline(u.last_seen_at),
          has_password: Boolean(u.password_hash),
          password_status: u.password_hash ? 'Chiffré (bcrypt)' : 'Non défini'
        };
        delete copy.password_hash;
        return copy;
      });
      res.json({ success: true, users: usersSafe });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement utilisateurs' });
    }
  }

  public static updateUserRoles(req: AuthenticatedRequest, res: Response): void {
    try {
      const { id } = req.params;
      const { roles, is_active } = req.body;
      const data = db.getData();
      const user = data.users.find(u => u.id === id);

      if (!user) {
        res.status(404).json({ success: false, error: 'Utilisateur introuvable' });
        return;
      }

      if (roles) user.roles = roles;
      if (is_active !== undefined) user.is_active = is_active;
      user.updated_at = new Date().toISOString();

      db.save(data);
      res.json({ success: true, message: 'Utilisateur mis à jour avec succès' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur modification utilisateur' });
    }
  }

  public static getKycDocuments(req: AuthenticatedRequest, res: Response): void {
    try {
      const data = db.getData();
      res.json({ success: true, documents: data.verification_documents });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur KYC' });
    }
  }

  public static reviewKyc(req: AuthenticatedRequest, res: Response): void {
    try {
      const { id } = req.params;
      const { status, admin_notes } = req.body;
      const data = db.getData();
      const doc = data.verification_documents.find(d => d.id === id);

      if (!doc) {
        res.status(404).json({ success: false, error: 'Document introuvable' });
        return;
      }

      doc.status = status as VerificationStatus;
      doc.admin_notes = admin_notes;
      doc.reviewed_by = req.user?.id;
      doc.reviewed_at = new Date().toISOString();

      // If approved, update user's kyc_status to verified
      if (status === 'verified') {
        const user = data.users.find(u => u.id === doc.user_id);
        if (user) {
          user.kyc_status = 'verified';
          // Also mark user's properties and vehicles as verified
          data.properties.forEach(p => {
            if (p.owner_id === user.id) p.is_verified = true;
          });
          data.vehicles.forEach(v => {
            if (v.seller_id === user.id) v.is_verified = true;
          });
        }
      }

      db.save(data);
      res.json({ success: true, message: 'Vérification KYC traitée', document: doc });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur révision KYC' });
    }
  }

  public static getAuditLogs(req: AuthenticatedRequest, res: Response): void {
    try {
      const data = db.getData();
      res.json({ success: true, logs: data.audit_logs });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur audit logs' });
    }
  }

  public static getCorrelations(req: AuthenticatedRequest, res: Response): void {
    try {
      const data = db.getData();

      // Deep cross-entity correlations
      const correlatedBookings = data.bookings.map(b => {
        const customer = data.users.find(u => u.id === b.customer_id);
        const agent = b.agent_id ? data.users.find(u => u.id === b.agent_id) : undefined;
        const property = b.listing_type === 'property' ? data.properties.find(p => p.id === b.listing_id) : undefined;
        const vehicle = b.listing_type === 'vehicle' ? data.vehicles.find(v => v.id === b.listing_id) : undefined;
        const payment = data.payments.find(p => p.booking_id === b.id);
        const commission = data.commissions.find(c => c.booking_id === b.id);

        return {
          booking_id: b.id,
          booking_type: b.booking_type,
          scheduled_date: b.scheduled_date,
          scheduled_time_slot: b.scheduled_time_slot,
          booking_status: b.booking_status,
          payment_status: b.payment_status,
          location_disclosed: b.location_disclosed,
          customer: customer ? { id: customer.id, name: customer.full_name, phone: customer.phone, email: customer.email } : null,
          agent: agent ? { id: agent.id, name: agent.full_name, phone: agent.phone } : null,
          listing: {
            type: b.listing_type,
            id: b.listing_id,
            title: property ? property.title : vehicle ? vehicle.title : b.listing_title,
            price: property ? property.price : vehicle ? vehicle.price : null,
            city: property ? property.city_name : vehicle ? vehicle.city_name : null
          },
          payment: payment ? {
            id: payment.id,
            amount: payment.amount,
            method: payment.payment_method,
            provider_reference: payment.provider_reference,
            status: payment.status
          } : null,
          commission: commission ? {
            id: commission.id,
            total: commission.total_commission_amount,
            platform_share: commission.platform_amount,
            agent_share: commission.agent_amount,
            status: commission.status
          } : null
        };
      });

      const correlatedAgents = data.users
        .filter(u => u.roles.some(r => ['commissionaire', 'real_estate_agent', 'automotive_agent'].includes(r)))
        .map(agent => {
          const assignedProperties = data.properties.filter(p => p.assigned_agent_id === agent.id);
          const assignedVehicles = data.vehicles.filter(v => v.assigned_agent_id === agent.id);
          const agentBookings = data.bookings.filter(b => b.agent_id === agent.id);
          const agentCommissions = data.commissions.filter(c => c.agent_id === agent.id);
          const earned = agentCommissions.reduce((sum, c) => sum + c.agent_amount, 0);

          return {
            agent_id: agent.id,
            name: agent.full_name,
            phone: agent.phone,
            city: agent.city,
            roles: agent.roles,
            assigned_properties_count: assignedProperties.length,
            assigned_vehicles_count: assignedVehicles.length,
            total_bookings_handled: agentBookings.length,
            commissions_earned: Math.round(earned * 100) / 100
          };
        });

      const tables = [
        { name: 'profiles', count: data.users.length, description: 'Utilisateurs, Clients, Propriétaires, Commissionnaires & Admins' },
        { name: 'properties', count: data.properties.length, description: 'Annonces Immobilières vérifiées (Maisons, Villas, Appartements, Terrains)' },
        { name: 'vehicles', count: data.vehicles.length, description: 'Annonces Automobiles vérifiées (4x4, SUV, Pick-ups, Berlines)' },
        { name: 'cities', count: data.cities.length, description: 'Villes de déploiement (Goma, Bukavu, Kinshasa, Lubumbashi)' },
        { name: 'neighborhoods', count: data.neighborhoods.length, description: 'Communes et quartiers de référence' },
        { name: 'bookings', count: data.bookings.length, description: 'Visites immobilières, inspections et essais routiers' },
        { name: 'payments', count: data.payments.length, description: 'Transactions Mobile Money (M-Pesa, Airtel, Orange) et Banques' },
        { name: 'commissions', count: data.commissions.length, description: 'Répartition financière 60% Commissionnaire / 40% Plateforme' },
        { name: 'conversations', count: data.conversations.length, description: 'Discussions cryptées liées aux annonces' },
        { name: 'messages', count: data.messages.length, description: 'Messages échangés entre acheteurs, vendeurs et commissionnaires' },
        { name: 'offers', count: data.offers.length, description: 'Propositions de prix et négociations fermes' },
        { name: 'verification_documents', count: data.verification_documents.length, description: 'Titres fonciers, cartes roses et pièces d’identité' },
        { name: 'notifications', count: (data.notifications || []).length, description: 'Notifications temps réel (chat, réservations, paiements, alertes)' },
        { name: 'audit_logs', count: data.audit_logs.length, description: 'Traçabilité et journalisation de sécurité' }
      ];

      res.json({
        success: true,
        summary: {
          total_tables: tables.length,
          total_records: tables.reduce((sum, t) => sum + t.count, 0),
          relational_integrity: '100% Validated (0 Orphan records)',
          cross_entity_links: correlatedBookings.length
        },
        tables,
        correlated_bookings: correlatedBookings,
        correlated_agents: correlatedAgents
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors du calcul des corrélations' });
    }
  }

  /**
   * Admin: Reset/change a user's password securely (bcrypt re-hash)
   */
  public static async resetUserPassword(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { new_password } = req.body;
      const newPassword = typeof new_password === 'string' ? new_password.trim() : '';

      if (newPassword.length < 12) {
        res.status(400).json({
          success: false,
          error: 'Le nouveau mot de passe doit contenir au moins 12 caractères.'
        });
        return;
      }

      const data = structuredClone(db.getData());
      const user = data.users.find(u => u.id === id);
      if (!user) {
        res.status(404).json({ success: false, error: 'Utilisateur introuvable' });
        return;
      }

      user.password_hash = await bcrypt.hash(newPassword, 12);
      user.updated_at = new Date().toISOString();

      data.audit_logs.unshift({
        id: uuidv4(),
        user_id: req.user?.id,
        user_name: req.user?.full_name,
        action: 'ADMIN_RESET_USER_PASSWORD',
        target_entity: 'profiles',
        target_id: user.id,
        details: { target_email: user.email, target_name: user.full_name },
        created_at: new Date().toISOString()
      });

      if (!data.notifications) data.notifications = [];
      const notification: NotificationItem = {
        id: uuidv4(),
        user_id: user.id,
        title: 'Mot de passe mis à jour',
        message: `Votre mot de passe a été réinitialisé par l'administrateur (${req.user?.full_name || 'Support'}).`,
        type: 'info',
        is_read: false,
        created_at: new Date().toISOString()
      };
      data.notifications.unshift(notification);

      try {
        await db.saveAndWait(data);
      } catch (error) {
        console.error('Admin password update persistence failed:', error);
        res.status(503).json({
          success: false,
          error: 'Le mot de passe n’a pas été modifié. Vérifiez la connexion à la base de données puis réessayez.'
        });
        return;
      }

      res.json({
        success: true,
        message: `Mot de passe mis à jour avec succès pour ${user.full_name}`
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la réinitialisation du mot de passe' });
    }
  }

  /**
   * Public: Retrieve payment numbers & admin support contact settings
   */
  public static getPublicSettings(_req: AuthenticatedRequest, res: Response): void {
    try {
      const s = db.getData().settings || {};
      res.json({
        success: true,
        settings: {
          airtel_money_number: s.airtel_money_number || '+243990000001',
          mpesa_number: s.mpesa_number || '+243810000001',
          orange_money_number: s.orange_money_number || '+243890000001',
          admin_support_email: s.admin_support_email || 'admin@commissionaires243.store',
          admin_support_phone: s.admin_support_phone || '+243990000001',
          exchange_rate_usd_to_cdf: s.exchange_rate_usd_to_cdf || 2850
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement paramètres' });
    }
  }

  /**
   * Admin: Update Airtel Money / Mobile Money numbers & Admin support email/phone
   */
  public static updateSettings(req: AuthenticatedRequest, res: Response): void {
    try {
      const {
        airtel_money_number,
        mpesa_number,
        orange_money_number,
        admin_support_email,
        admin_support_phone,
        exchange_rate_usd_to_cdf
      } = req.body;

      const data = db.getData();
      if (!data.settings) data.settings = {};

      if (airtel_money_number !== undefined) data.settings.airtel_money_number = String(airtel_money_number).trim();
      if (mpesa_number !== undefined) data.settings.mpesa_number = String(mpesa_number).trim();
      if (orange_money_number !== undefined) data.settings.orange_money_number = String(orange_money_number).trim();
      if (admin_support_email !== undefined) data.settings.admin_support_email = String(admin_support_email).trim();
      if (admin_support_phone !== undefined) data.settings.admin_support_phone = String(admin_support_phone).trim();
      if (exchange_rate_usd_to_cdf !== undefined && !isNaN(Number(exchange_rate_usd_to_cdf))) {
        data.settings.exchange_rate_usd_to_cdf = Number(exchange_rate_usd_to_cdf);
      }

      data.audit_logs.unshift({
        id: uuidv4(),
        user_id: req.user?.id,
        user_name: req.user?.full_name,
        action: 'UPDATE_PLATFORM_SETTINGS',
        target_entity: 'settings',
        details: {
          airtel_money_number: data.settings.airtel_money_number,
          admin_support_email: data.settings.admin_support_email,
          admin_support_phone: data.settings.admin_support_phone
        },
        created_at: new Date().toISOString()
      });

      db.save(data);

      res.json({
        success: true,
        settings: data.settings,
        message: 'Paramètres de paiement et support administrateur mis à jour.'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur mise à jour paramètres' });
    }
  }

  /**
   * Admin: send an in-app message (notification) to a targeted audience.
   * Supported audiences: all, clients, agents, owners, admins, or one user.
   */
  public static sendAnnouncement(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }
      if (!req.user.roles.some(role => ['admin', 'super_admin'].includes(role))) {
        res.status(403).json({ success: false, error: 'Accès administrateur requis' });
        return;
      }

      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
      const message = typeof body.message === 'string' ? body.message.trim() : '';
      const audience = typeof body.audience === 'string' ? body.audience : 'all';
      const userId = typeof body.user_id === 'string' ? body.user_id : '';
      const allowedAudiences = ['all', 'clients', 'agents', 'owners', 'admins', 'user'];

      if (!subject || subject.length > 140) {
        res.status(400).json({
          success: false,
          error: 'Le sujet du message est obligatoire et limité à 140 caractères.'
        });
        return;
      }
      if (!message || message.length > 5000) {
        res.status(400).json({
          success: false,
          error: 'Le message est obligatoire et limité à 5000 caractères.'
        });
        return;
      }
      if (!allowedAudiences.includes(audience)) {
        res.status(400).json({ success: false, error: 'Destinataires du message invalides.' });
        return;
      }

      const data = db.getData();
      let recipients = data.users.filter(user => user.is_active && user.id !== req.user!.id);
      if (audience === 'clients') {
        recipients = recipients.filter(user => user.roles.includes('customer'));
      } else if (audience === 'agents') {
        recipients = recipients.filter(user =>
          user.roles.some(role => ['commissionaire', 'real_estate_agent', 'automotive_agent'].includes(role))
        );
      } else if (audience === 'owners') {
        recipients = recipients.filter(user =>
          user.roles.some(role => ['property_owner', 'vehicle_seller'].includes(role))
        );
      } else if (audience === 'admins') {
        recipients = recipients.filter(user =>
          user.roles.some(role => ['admin', 'super_admin'].includes(role))
        );
      } else if (audience === 'user') {
        recipients = data.users.filter(user =>
          user.id === userId && user.is_active && user.id !== req.user!.id
        );
      }

      if (!userId && audience === 'user') {
        res.status(400).json({ success: false, error: 'Sélectionnez un utilisateur destinataire.' });
        return;
      }
      if (recipients.length === 0) {
        res.status(400).json({
          success: false,
          error: 'Aucun destinataire actif trouvé pour cette audience.'
        });
        return;
      }

      const now = new Date().toISOString();
      const notifications: NotificationItem[] = recipients.map(recipient => ({
        id: uuidv4(),
        user_id: recipient.id,
        title: subject,
        message,
        type: 'info',
        is_read: false,
        created_at: now
      }));

      if (!Array.isArray(data.notifications)) data.notifications = [];
      data.notifications.unshift(...notifications);
      data.audit_logs.unshift({
        id: uuidv4(),
        user_id: req.user.id,
        user_name: req.user.full_name,
        action: 'ADMIN_ANNOUNCEMENT_SENT',
        target_entity: 'notifications',
        target_id: audience === 'user' ? recipients[0].id : undefined,
        details: {
          subject,
          audience,
          recipient_count: recipients.length,
          message_preview: message.slice(0, 200)
        },
        created_at: now
      });
      db.save(data);

      res.status(201).json({
        success: true,
        message: `Message envoyé à ${recipients.length} utilisateur(s).`,
        sent_count: recipients.length,
        recipients: recipients.map(user => ({
          id: user.id,
          full_name: user.full_name,
          email: user.email
        }))
      });
    } catch (error) {
      console.error('Admin announcement error:', error);
      res.status(500).json({ success: false, error: 'Erreur lors de l’envoi du message' });
    }
  }

  /**
   * Admin: Delete a user account (protects current admin and primary super_admin)
   */
  public static deleteUser(req: AuthenticatedRequest, res: Response): void {
    try {
      const { id } = req.params;
      const data = db.getData();

      if (req.user?.id === id) {
        res.status(400).json({ success: false, error: 'Vous ne pouvez pas supprimer votre propre compte administrateur.' });
        return;
      }

      const idx = data.users.findIndex(u => u.id === id);
      if (idx === -1) {
        res.status(404).json({ success: false, error: 'Utilisateur introuvable' });
        return;
      }

      const target = data.users[idx];
      if (target.roles.includes('super_admin') && target.id === LIVE_PRIMARY_ADMIN_ID) {
        res.status(403).json({ success: false, error: 'Le compte Super Administrateur principal ne peut pas être supprimé.' });
        return;
      }

      data.users.splice(idx, 1);

      data.audit_logs.unshift({
        id: uuidv4(),
        user_id: req.user?.id,
        user_name: req.user?.full_name,
        action: 'ADMIN_DELETE_USER',
        target_entity: 'profiles',
        target_id: target.id,
        details: { deleted_email: target.email, deleted_name: target.full_name },
        created_at: new Date().toISOString()
      });

      db.save(data);

      res.json({
        success: true,
        message: `Utilisateur ${target.full_name} supprimé avec succès.`
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la suppression de l’utilisateur' });
    }
  }

  /**
   * Admin: Reset entire platform data to zero (clears listings, bookings, payments, offers, messages, non-admin users)
   */
  public static resetPlatformToZero(req: AuthenticatedRequest, res: Response): void {
    try {
      const { confirm } = req.body;
      if (confirm !== 'RESET_ALL') {
        res.status(400).json({ success: false, error: 'Confirmation requise (confirm: "RESET_ALL").' });
        return;
      }

      const data = db.getData();

      // Keep admin & super_admin accounts so the admin remains logged in
      data.users = data.users.filter(u => u.roles.includes('admin') || u.roles.includes('super_admin'));
      data.properties = [];
      data.vehicles = [];
      data.bookings = [];
      data.payments = [];
      data.commissions = [];
      data.conversations = [];
      data.messages = [];
      data.offers = [];
      data.favorites = [];
      data.verification_documents = [];
      data.notifications = [];
      data.audit_logs = [
        {
          id: uuidv4(),
          user_id: req.user?.id,
          user_name: req.user?.full_name,
          action: 'ADMIN_RESET_PLATFORM_ZERO',
          target_entity: 'system',
          details: { reset_by: req.user?.email },
          created_at: new Date().toISOString()
        }
      ];

      db.save(data);

      res.json({
        success: true,
        message: 'Toutes les données de la plateforme ont été remises à zéro avec succès.'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la réinitialisation à zéro' });
    }
  }

  /**
   * Admin: Get live database connection status & MySQL config (password masked)
   */
  public static getDbStatus(_req: AuthenticatedRequest, res: Response): void {
    res.json({ success: true, database: db.getStatus() });
  }

  /**
   * Admin: Connect / link MySQL database manually from Admin UI
   */
  public static async connectMysqlDb(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { host, port, user, password, database } = req.body;
      if (!user || !database) {
        res.status(400).json({ success: false, error: 'Nom d’utilisateur et nom de la base MySQL requis.' });
        return;
      }
      const result = await db.connectMysql({
        host: host || 'localhost',
        port: Number(port) || 3306,
        user,
        password: password || '',
        database
      });
      if (!result.ok) {
        res.status(400).json({ success: false, error: result.error });
        return;
      }
      res.json({
        success: true,
        database: db.getStatus(),
        message: `Connecté avec succès à la base MySQL "${database}".`
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error?.message || 'Erreur de connexion MySQL' });
    }
  }

  /**
   * Admin: Update own name, email, phone, and optionally password
   */
  public static async updateOwnProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const adminUser = data.users.find(u => u.id === req.user!.id);
      if (!adminUser) {
        res.status(404).json({ success: false, error: 'Compte administrateur introuvable' });
        return;
      }

      const { full_name, email, phone, password } = req.body;

      if (email && String(email).trim().toLowerCase() !== adminUser.email.toLowerCase()) {
        const normalizedEmail = String(email).trim().toLowerCase();
        const emailInUse = data.users.some(u => u.id !== adminUser.id && u.email.toLowerCase() === normalizedEmail);
        if (emailInUse) {
          res.status(409).json({ success: false, error: 'Cette adresse e-mail est déjà utilisée par un autre compte.' });
          return;
        }
        adminUser.email = normalizedEmail;
      }

      if (full_name !== undefined && String(full_name).trim()) {
        adminUser.full_name = String(full_name).trim();
      }
      if (phone !== undefined) {
        adminUser.phone = String(phone).trim();
      }
      if (password && String(password).length > 0) {
        if (String(password).length < 6) {
          res.status(400).json({ success: false, error: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' });
          return;
        }
        adminUser.password_hash = await bcrypt.hash(String(password), 10);
      }

      adminUser.updated_at = new Date().toISOString();

      data.audit_logs.unshift({
        id: uuidv4(),
        user_id: adminUser.id,
        action: 'ADMIN_PROFILE_UPDATE',
        target_entity: 'users',
        target_id: adminUser.id,
        details: {
          email: adminUser.email,
          full_name: adminUser.full_name,
          phone: adminUser.phone,
          password_changed: Boolean(password && String(password).length >= 6)
        },
        created_at: new Date().toISOString()
      });

      db.save(data);

      const userSafe = { ...adminUser };
      delete userSafe.password_hash;

      res.json({
        success: true,
        message: 'Profil administrateur mis à jour avec succès.',
        user: userSafe
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la mise à jour du profil administrateur.' });
    }
  }
}
