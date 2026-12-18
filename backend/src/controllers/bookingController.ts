import { Response } from 'express';
import { uuidv4 } from '../utils/uuid';
import { db } from '../db';
import { Booking, BookingType, Currency } from '../types';
import { AuthenticatedRequest } from '../middleware/auth';
import { PaymentService } from '../services/paymentService';
import { NotificationService } from '../services/notificationService';
import { canTransitionBooking, canUpdateBooking, isBookingStatus } from '../utils/securityRules';
import { ensureBookingVisitCommission } from '../utils/bookingCommission';

export class BookingController {
  public static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Veuillez vous connecter pour réserver' });
        return;
      }

      const {
        booking_type,
        listing_type,
        listing_id,
        scheduled_date,
        scheduled_time_slot,
        customer_notes,
        payment_method,
        customer_phone
      } = req.body;

      if (!booking_type || !listing_type || !listing_id || !scheduled_date || !scheduled_time_slot) {
        res.status(400).json({ success: false, error: 'Champs de réservation obligatoires incomplets' });
        return;
      }

      const data = db.getData();
      let feeAmount = 10;
      let listingTitle = '';
      let assignedAgentId: string | undefined = undefined;
      let ownerId: string | undefined = undefined;

      if (listing_type === 'property') {
        const prop = data.properties.find(p => p.id === listing_id);
        if (!prop) {
          res.status(404).json({ success: false, error: 'Propriété introuvable' });
          return;
        }
        feeAmount = prop.visit_fee || 10;
        listingTitle = prop.title;
        assignedAgentId = prop.assigned_agent_id;
        ownerId = prop.owner_id;
      } else {
        const veh = data.vehicles.find(v => v.id === listing_id);
        if (!veh) {
          res.status(404).json({ success: false, error: 'Véhicule introuvable' });
          return;
        }
        feeAmount = booking_type === 'vehicle_inspection' ? (veh.inspection_fee || 15) : (veh.test_drive_fee || 10);
        listingTitle = veh.title;
        assignedAgentId = veh.assigned_agent_id;
        ownerId = veh.seller_id;
      }

      if (!assignedAgentId) {
        const firstAgent = data.users.find(u => u.roles.includes('commissionaire'));
        assignedAgentId = firstAgent?.id;
      }

      const agent = data.users.find(u => u.id === assignedAgentId);
      const owner = ownerId ? data.users.find(u => u.id === ownerId) : undefined;

      const newBooking: Booking = {
        id: uuidv4(),
        booking_type: booking_type as BookingType,
        listing_type,
        listing_id,
        customer_id: req.user.id,
        agent_id: assignedAgentId,
        owner_id: ownerId,
        scheduled_date,
        scheduled_time_slot,
        fee_amount: feeAmount,
        currency: 'USD',
        payment_status: 'pending',
        booking_status: 'pending',
        customer_notes,
        location_disclosed: false,
        listing_title: listingTitle,
        customer_name: req.user.full_name,
        customer_phone: req.user.phone,
        agent_name: agent?.full_name || 'Commissionnaire Assigné',
        agent_phone: agent?.phone || '+243990000001',
        owner_name: owner?.full_name || 'Propriétaire Certifié',
        owner_phone: owner?.phone,
        role_in_booking: 'client',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      data.bookings.unshift(newBooking);

      // In-app notifications: 4-Way Connection (Client, Commissioner, Owner)
      // 1. Client Notification
      NotificationService.create(
        req.user.id,
        'Demande de rendez-vous enregistrée',
        `Votre réservation pour "${listingTitle}" le ${scheduled_date} (${scheduled_time_slot}) est bien reçue.`,
        'booking',
        '/dashboard?tab=bookings'
      );

      // 2. Commissioner Notification
      if (assignedAgentId) {
        NotificationService.create(
          assignedAgentId,
          'Nouveau rendez-vous assigné',
          `${req.user.full_name} a sollicité un rendez-vous pour "${listingTitle}" le ${scheduled_date}.`,
          'booking',
          '/dashboard?tab=bookings'
        );
      }

      // 3. Owner Notification (Landlord / Vehicle Seller)
      if (ownerId && ownerId !== req.user.id) {
        NotificationService.create(
          ownerId,
          'Visite planifiée sur votre bien',
          `${req.user.full_name} a sollicité un créneau pour "${listingTitle}" le ${scheduled_date} (${scheduled_time_slot}). Le commissionnaire ${agent?.full_name || 'agréé LC'} encadre la visite.`,
          'booking',
          '/dashboard?tab=bookings'
        );
      }

      db.save(data);

      // If user requested payment at the same time
      let paymentResult = undefined;
      if (payment_method && feeAmount > 0) {
        paymentResult = await PaymentService.initiatePayment({
          userId: req.user.id,
          bookingId: newBooking.id,
          amount: feeAmount,
          currency: 'USD',
          paymentMethod: payment_method,
          customerPhone: customer_phone || req.user.phone
        });
      }

      res.status(201).json({
        success: true,
        message: 'Demande de rendez-vous enregistrée avec succès',
        booking: newBooking,
        payment: paymentResult
      });
    } catch (error) {
      console.error('Booking error:', error);
      res.status(500).json({ success: false, error: 'Erreur lors de la réservation' });
    }
  }

  public static getMyBookings(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const currentUserId = req.user.id;

      // Identify property & vehicle IDs owned by this user
      const ownedPropertyIds = new Set(data.properties.filter(p => p.owner_id === currentUserId).map(p => p.id));
      const ownedVehicleIds = new Set(data.vehicles.filter(v => v.seller_id === currentUserId).map(v => v.id));

      const bookings = data.bookings
        .filter(b =>
          b.customer_id === currentUserId ||
          b.agent_id === currentUserId ||
          b.owner_id === currentUserId ||
          (b.listing_type === 'property' && ownedPropertyIds.has(b.listing_id)) ||
          (b.listing_type === 'vehicle' && ownedVehicleIds.has(b.listing_id))
        )
        .map(b => {
          let role_in_booking: 'client' | 'commissioner' | 'owner' = 'client';
          if (b.customer_id === currentUserId) {
            role_in_booking = 'client';
          } else if (b.agent_id === currentUserId) {
            role_in_booking = 'commissioner';
          } else {
            role_in_booking = 'owner';
          }

          // Ensure owner name is filled
          let ownerName = b.owner_name;
          let ownerPhone = b.owner_phone;
          if (!ownerName) {
            let ownerId = b.owner_id;
            if (!ownerId) {
              if (b.listing_type === 'property') {
                const prop = data.properties.find(p => p.id === b.listing_id);
                ownerId = prop?.owner_id;
              } else {
                const veh = data.vehicles.find(v => v.id === b.listing_id);
                ownerId = veh?.seller_id;
              }
            }
            if (ownerId) {
              const ownerUser = data.users.find(u => u.id === ownerId);
              ownerName = ownerUser?.full_name;
              ownerPhone = ownerUser?.phone;
            }
          }

          // Enrich location details for map & follow-up (respecting privacy until disclosed)
          let cityName: string | undefined;
          let neighborhoodName: string | undefined;
          let approximateAddress: string | undefined;
          let exactLat: number | undefined;
          let exactLng: number | undefined;
          let exactAddressDetails: string | undefined;

          if (b.listing_type === 'property') {
            const prop = data.properties.find(p => p.id === b.listing_id);
            if (prop) {
              const city = data.cities.find(c => c.id === prop.city_id);
              const neigh = data.neighborhoods.find(n => n.id === prop.neighborhood_id);
              cityName = prop.city_name || city?.name || 'Goma';
              neighborhoodName = prop.neighborhood_name || neigh?.name;
              approximateAddress = prop.approximate_address;

              const canSeeExact = b.location_disclosed || req.user!.roles.some(r => ['admin', 'super_admin'].includes(r));
              if (canSeeExact) {
                exactLat = prop.exact_gps_lat ?? city?.latitude;
                exactLng = prop.exact_gps_lng ?? city?.longitude;
                exactAddressDetails = prop.exact_address_details;
              }
            }
          } else {
            const veh = data.vehicles.find(v => v.id === b.listing_id);
            if (veh) {
              const city = data.cities.find(c => c.id === veh.city_id);
              const neigh = data.neighborhoods.find(n => n.id === veh.neighborhood_id);
              cityName = veh.city_name || city?.name || 'Goma';
              neighborhoodName = veh.neighborhood_name || neigh?.name;
              approximateAddress = `${neighborhoodName ? neighborhoodName + ', ' : ''}${cityName}`;
            }
          }

          return {
            ...b,
            role_in_booking,
            owner_name: ownerName,
            owner_phone: ownerPhone,
            city_name: cityName,
            neighborhood_name: neighborhoodName,
            approximate_address: approximateAddress,
            exact_gps_lat: exactLat,
            exact_gps_lng: exactLng,
            exact_address_details: exactAddressDetails
          };
        });

      res.json({ success: true, bookings });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement réservations' });
    }
  }

  public static getAgentBookings(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r));
      const bookings = isAdmin
        ? data.bookings
        : data.bookings.filter(b => b.agent_id === req.user!.id);

      res.json({ success: true, bookings });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement rendez-vous' });
    }
  }

  public static updateStatus(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        res.status(400).json({ success: false, error: 'Données de mise à jour invalides' });
        return;
      }

      const { id } = req.params;
      const { booking_status, agent_notes } = req.body;
      const data = db.getData();
      const booking = data.bookings.find(b => b.id === id);

      if (!booking) {
        res.status(404).json({ success: false, error: 'Réservation introuvable' });
        return;
      }

      const isAdmin = req.user.roles.some(role => ['admin', 'super_admin'].includes(role));
      const hasAgentRole = req.user.roles.some(role =>
        ['commissionaire', 'real_estate_agent', 'automotive_agent'].includes(role)
      );
      const isAssignedAgent = hasAgentRole && booking.agent_id === req.user.id;
      const isCustomer = booking.customer_id === req.user.id;
      const isOwner = booking.owner_id === req.user.id;
      if (!canUpdateBooking(req.user.id, req.user.roles, booking)) {
        res.status(403).json({ success: false, error: 'Vous n’êtes pas autorisé à modifier cette réservation' });
        return;
      }

      if (Object.prototype.hasOwnProperty.call(req.body, 'payment_status')) {
        res.status(400).json({ success: false, error: 'Le statut de paiement ne peut être modifié que par la vérification du paiement' });
        return;
      }

      if (agent_notes !== undefined && !isAdmin && !isAssignedAgent) {
        res.status(403).json({ success: false, error: 'Seul le commissionnaire assigné peut modifier ses notes' });
        return;
      }
      if (agent_notes !== undefined && typeof agent_notes !== 'string') {
        res.status(400).json({ success: false, error: 'Notes de réservation invalides' });
        return;
      }

      const previousStatus = booking.booking_status;
      if (booking_status !== undefined) {
        if (!isBookingStatus(booking_status)) {
          res.status(400).json({ success: false, error: 'Statut de réservation invalide' });
          return;
        }

        if (!canTransitionBooking(booking.booking_status, booking_status)) {
          res.status(400).json({ success: false, error: 'Transition de réservation non autorisée' });
          return;
        }

        if (booking_status === 'confirmed') {
          if (!isAdmin && !isAssignedAgent) {
            res.status(403).json({
              success: false,
              error: 'Seul l’administrateur ou le commissionnaire/broker assigné peut valider la demande de visite.'
            });
            return;
          }
          if (booking.payment_status !== 'confirmed') {
            res.status(400).json({
              success: false,
              error: 'Le paiement du client doit d’abord être confirmé avant de valider la demande de visite.'
            });
            return;
          }
        }

        const customerOrOwnerStatus = ['cancelled', 'rescheduled'].includes(booking_status);
        if (!isAdmin && !isAssignedAgent && (isCustomer || isOwner) && !customerOrOwnerStatus) {
          res.status(403).json({ success: false, error: 'Ce rôle ne peut pas confirmer ou terminer une réservation' });
          return;
        }
      }

      if (booking_status) booking.booking_status = booking_status;
      if (agent_notes) booking.agent_notes = agent_notes;

      if (booking_status === 'confirmed' && booking.payment_status === 'confirmed') {
        booking.location_disclosed = true;
        ensureBookingVisitCommission(data, booking);
      }

      booking.updated_at = new Date().toISOString();

      // Notifications on status changes to all 4 parties
      if (booking.booking_status !== previousStatus) {
        if (booking.booking_status === 'confirmed') {
          NotificationService.create(
            booking.customer_id,
            'Rendez-vous confirmé',
            `Votre rendez-vous pour "${booking.listing_title}" est confirmé pour le ${booking.scheduled_date} à ${booking.scheduled_time_slot}.`,
            'booking',
            '/dashboard?tab=bookings'
          );
          if (booking.owner_id) {
            NotificationService.create(
              booking.owner_id,
              'Visite confirmée sur votre bien',
              `La visite pour "${booking.listing_title}" avec ${booking.customer_name} est confirmée pour le ${booking.scheduled_date} à ${booking.scheduled_time_slot}.`,
              'booking',
              '/dashboard?tab=bookings'
            );
          }
          if (booking.agent_id && booking.agent_id !== req.user.id) {
            NotificationService.create(
              booking.agent_id,
              'Rendez-vous confirmé',
              `Mission confirmée pour "${booking.listing_title}" le ${booking.scheduled_date}.`,
              'booking',
              '/dashboard?tab=bookings'
            );
          }
        } else if (booking.booking_status === 'cancelled') {
          NotificationService.create(
            booking.customer_id,
            'Rendez-vous annulé',
            `Le rendez-vous pour "${booking.listing_title}" a été annulé.`,
            'booking',
            '/dashboard?tab=bookings'
          );
          if (booking.owner_id) {
            NotificationService.create(
              booking.owner_id,
              'Visite annulée',
              `Le rendez-vous pour "${booking.listing_title}" avec ${booking.customer_name} a été annulé.`,
              'booking',
              '/dashboard?tab=bookings'
            );
          }
        }
      }

      db.save(data);

      res.json({
        success: true,
        message: 'Statut du rendez-vous mis à jour',
        booking
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur mise à jour réservation' });
    }
  }

  public static getAllBookingsForAdmin(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user || !req.user.roles.some(r => ['admin', 'super_admin'].includes(r))) {
        res.status(403).json({ success: false, error: 'Accès administrateur requis' });
        return;
      }

      const data = db.getData();
      res.json({ success: true, bookings: data.bookings });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement réservations admin' });
    }
  }
}
