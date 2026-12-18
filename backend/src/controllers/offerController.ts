import { Response } from 'express';
import { uuidv4 } from '../utils/uuid';
import { db } from '../db';
import { AuthenticatedRequest } from '../middleware/auth';
import { Conversation, Message, Offer, OfferStatus } from '../types';
import { NotificationService } from '../services/notificationService';

function isPlatformAdmin(user?: { roles?: string[] }): boolean {
  return Boolean(user?.roles?.some(role => ['admin', 'super_admin'].includes(role)));
}

export class OfferController {
  public static create(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const { listing_type, listing_id, offer_amount, currency, notes, conversation_id } = req.body;
      if (!listing_type || !listing_id || !offer_amount) {
        res.status(400).json({ success: false, error: 'Paramètres d’offre incomplets' });
        return;
      }

      const data = db.getData();
      let sellerId = '';
      let listingTitle = '';
      let assignedAgentId: string | undefined = undefined;

      if (listing_type === 'property') {
        const prop = data.properties.find(p => p.id === listing_id);
        if (!prop) {
          res.status(404).json({ success: false, error: 'Propriété introuvable' });
          return;
        }
        sellerId = prop.owner_id;
        listingTitle = prop.title;
        assignedAgentId = prop.assigned_agent_id;
      } else {
        const veh = data.vehicles.find(v => v.id === listing_id);
        if (!veh) {
          res.status(404).json({ success: false, error: 'Véhicule introuvable' });
          return;
        }
        sellerId = veh.seller_id;
        listingTitle = veh.title;
        assignedAgentId = veh.assigned_agent_id;
      }

      if (!assignedAgentId) {
        const firstAgent = data.users.find(u => u.roles.includes('commissionaire'));
        assignedAgentId = firstAgent?.id;
      }

      const seller = data.users.find(u => u.id === sellerId);
      const agent = data.users.find(u => u.id === assignedAgentId);

      const parsedAmount = parseFloat(String(offer_amount));
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        res.status(400).json({ success: false, error: 'Montant de l’offre invalide' });
        return;
      }
      if (currency && !['USD', 'CDF'].includes(currency)) {
        res.status(400).json({ success: false, error: 'Devise de l’offre invalide' });
        return;
      }
      const offerCurrency = currency === 'CDF' ? 'CDF' : 'USD';

      let chatConversation: Conversation | undefined;
      if (conversation_id) {
        chatConversation = data.conversations.find(c => c.id === conversation_id);
        if (!chatConversation) {
          res.status(404).json({ success: false, error: 'Conversation introuvable' });
          return;
        }
        if (![chatConversation.participant1_id, chatConversation.participant2_id].includes(req.user.id)) {
          res.status(403).json({ success: false, error: 'Vous n’êtes pas autorisé à utiliser cette conversation' });
          return;
        }
        const hasListingContext = Boolean(chatConversation.listing_type || chatConversation.listing_id);
        if (
          hasListingContext &&
          (chatConversation.listing_type !== listing_type || chatConversation.listing_id !== listing_id)
        ) {
          res.status(400).json({
            success: false,
            error: 'Cette conversation n’est pas liée à l’annonce concernée.'
          });
          return;
        }
      }

      const sellerSideIds = [sellerId, assignedAgentId].filter(Boolean) as string[];
      const currentUserIsSellerSide = sellerSideIds.includes(req.user.id);
      const chatOtherParticipantId = chatConversation
        ? chatConversation.participant1_id === req.user.id
          ? chatConversation.participant2_id
          : chatConversation.participant1_id
        : undefined;
      if (isPlatformAdmin(req.user) && !currentUserIsSellerSide) {
        res.status(403).json({
          success: false,
          error: 'Les administrateurs ne peuvent pas proposer de prix dans une conversation.'
        });
        return;
      }
      if (chatConversation) {
        const otherUser = chatOtherParticipantId
          ? data.users.find(user => user.id === chatOtherParticipantId)
          : undefined;
        const otherIsSellerSide = Boolean(chatOtherParticipantId && sellerSideIds.includes(chatOtherParticipantId));
        if (!otherUser || isPlatformAdmin(otherUser) || currentUserIsSellerSide === otherIsSellerSide) {
          res.status(400).json({
            success: false,
            error: 'Cette conversation ne relie pas un acheteur et le vendeur ou commissionnaire de cette annonce.'
          });
          return;
        }
      }

      const isOwner = req.user.id === sellerId;
      const isAgent = Boolean(assignedAgentId && req.user.id === assignedAgentId);
      const initiatorRole: 'buyer' | 'seller' | 'agent' = isOwner
        ? 'seller'
        : isAgent
          ? 'agent'
          : 'buyer';

      let buyerId = req.user.id;
      let buyerUser = req.user;
      if (initiatorRole !== 'buyer') {
        if (!chatConversation) {
          res.status(400).json({
            success: false,
            error: 'Utilisez la conversation avec l’acheteur pour proposer un prix.'
          });
          return;
        }
        const otherParticipantId = chatOtherParticipantId;
        if (
          !otherParticipantId ||
          otherParticipantId === sellerId ||
          otherParticipantId === assignedAgentId
        ) {
          res.status(400).json({
            success: false,
            error: 'Aucun acheteur n’est présent dans cette conversation.'
          });
          return;
        }
        buyerUser = data.users.find(u => u.id === otherParticipantId) as typeof req.user;
        if (!buyerUser) {
          res.status(400).json({ success: false, error: 'Acheteur introuvable dans cette conversation.' });
          return;
        }
        buyerId = otherParticipantId;
      }

      const newOffer: Offer = {
        id: uuidv4(),
        listing_type,
        listing_id,
        buyer_id: buyerId,
        seller_id: sellerId,
        agent_id: assignedAgentId,
        offer_amount: parsedAmount,
        currency: offerCurrency,
        notes,
        status: 'pending',
        listing_title: listingTitle,
        buyer_name: buyerUser?.full_name || 'Acheteur',
        seller_name: seller?.full_name || 'Propriétaire',
        agent_name: agent?.full_name || 'Commissionnaire Agréé',
        role_in_offer: initiatorRole === 'seller' ? 'seller' : initiatorRole === 'agent' ? 'commissioner' : 'buyer',
        initiated_by: initiatorRole,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      data.offers.unshift(newOffer);

      // A price proposal on a previously unlinked chat now gives the negotiation a listing context.
      if (chatConversation && !chatConversation.listing_type && !chatConversation.listing_id) {
        chatConversation.listing_type = listing_type;
        chatConversation.listing_id = listing_id;
        chatConversation.listing_title = listingTitle;
      }

      if (initiatorRole === 'buyer') {
        NotificationService.create(
          req.user.id,
          'Offre transmise avec succès',
          `Votre proposition de ${parsedAmount} ${offerCurrency} sur "${listingTitle}" a été transmise au propriétaire et au commissionnaire.`,
          'offer',
          '/dashboard?tab=offers'
        );
        if (sellerId && sellerId !== req.user.id) {
          NotificationService.create(
            sellerId,
            'Nouvelle offre de négociation',
            `${req.user.full_name} vous propose ${parsedAmount} ${offerCurrency} pour votre bien "${listingTitle}".`,
            'offer',
            '/dashboard?tab=offers'
          );
        }
        if (assignedAgentId) {
          NotificationService.create(
            assignedAgentId,
            'Dossier de négociation assigné',
            `Nouvelle offre reçue sur "${listingTitle}" de ${req.user.full_name} (${parsedAmount} ${offerCurrency}).`,
            'offer',
            '/dashboard?tab=offers'
          );
        }
      } else {
        NotificationService.create(
          buyerId,
          'Nouvelle proposition de prix',
          `${req.user.full_name} vous propose ${parsedAmount} ${offerCurrency} pour "${listingTitle}". Répondez dans l’onglet Offres.`,
          'offer',
          '/dashboard?tab=offers'
        );
        if (sellerId && sellerId !== req.user.id) {
          NotificationService.create(
            sellerId,
            'Proposition de prix envoyée',
            `${req.user.full_name} a proposé ${parsedAmount} ${offerCurrency} à l’acheteur pour "${listingTitle}".`,
            'offer',
            '/dashboard?tab=offers'
          );
        }
        if (assignedAgentId && assignedAgentId !== req.user.id) {
          NotificationService.create(
            assignedAgentId,
            'Proposition de prix envoyée',
            `${req.user.full_name} a proposé ${parsedAmount} ${offerCurrency} à l’acheteur pour "${listingTitle}".`,
            'offer',
            '/dashboard?tab=offers'
          );
        }
        NotificationService.create(
          req.user.id,
          'Proposition de prix envoyée',
          `Votre proposition de ${parsedAmount} ${offerCurrency} pour "${listingTitle}" a été transmise à l’acheteur.`,
          'offer',
          '/dashboard?tab=offers'
        );
      }

      let offerMessage: Message | undefined;
      if (chatConversation) {
        const now = new Date().toISOString();
        offerMessage = {
          id: uuidv4(),
          conversation_id: chatConversation.id,
          sender_id: req.user.id,
          sender_name: req.user.full_name,
          message_text: `${initiatorRole === 'buyer' ? 'Offre officielle envoyée' : 'Proposition de prix officielle'} : ${parsedAmount.toLocaleString('fr-FR')} ${offerCurrency} pour « ${listingTitle} ». Suivez la négociation dans l’onglet Offres.`,
          message_type: 'offer',
          is_read: false,
          created_at: now
        };
        data.messages.push(offerMessage);
        chatConversation.last_message = offerMessage.message_text;
        chatConversation.last_message_at = now;
      }

      db.save(data);

      res.status(201).json({
        success: true,
        message: initiatorRole === 'buyer'
          ? 'Offre transmise au propriétaire et au commissionnaire avec succès'
          : 'Proposition de prix envoyée à l’acheteur avec succès',
        offer: newOffer,
        conversation_message: offerMessage
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la création de l’offre' });
    }
  }

  public static getMyOffers(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const currentUserId = req.user.id;

      // Identify properties/vehicles owned by this user
      const ownedPropertyIds = new Set(data.properties.filter(p => p.owner_id === currentUserId).map(p => p.id));
      const ownedVehicleIds = new Set(data.vehicles.filter(v => v.seller_id === currentUserId).map(v => v.id));

      const offers = data.offers
        .filter(
          o =>
            o.buyer_id === currentUserId ||
            o.seller_id === currentUserId ||
            o.agent_id === currentUserId ||
            (o.listing_type === 'property' && ownedPropertyIds.has(o.listing_id)) ||
            (o.listing_type === 'vehicle' && ownedVehicleIds.has(o.listing_id))
        )
        .map(o => {
          let role_in_offer: 'buyer' | 'seller' | 'commissioner' = 'buyer';
          if (o.buyer_id === currentUserId) {
            role_in_offer = 'buyer';
          } else if (o.agent_id === currentUserId) {
            role_in_offer = 'commissioner';
          } else {
            role_in_offer = 'seller';
          }

          const sellerUser = data.users.find(u => u.id === o.seller_id);
          const buyerUser = data.users.find(u => u.id === o.buyer_id);
          const agentUser = data.users.find(u => u.id === o.agent_id);

          return {
            ...o,
            role_in_offer,
            seller_name: o.seller_name || sellerUser?.full_name || 'Propriétaire',
            buyer_name: o.buyer_name || buyerUser?.full_name || 'Acheteur',
            agent_name: o.agent_name || agentUser?.full_name || 'Commissionnaire Agréé'
          };
        });

      res.json({ success: true, offers });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement offres' });
    }
  }

  public static updateStatus(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const { id } = req.params;
      const { status, counter_amount } = req.body;
      const data = db.getData();
      const offer = data.offers.find(o => o.id === id);

      if (!offer) {
        res.status(404).json({ success: false, error: 'Offre introuvable' });
        return;
      }

      const isAdmin = req.user.roles.some(role => ['admin', 'super_admin'].includes(role));
      const isParticipant = [offer.buyer_id, offer.seller_id, offer.agent_id]
        .filter(Boolean)
        .includes(req.user.id);
      if (!isAdmin && !isParticipant) {
        res.status(403).json({ success: false, error: 'Vous n’êtes pas autorisé à modifier cette offre.' });
        return;
      }

      const initiatedBy = offer.initiated_by || 'buyer';
      const actorRole = req.user.id === offer.buyer_id
        ? 'buyer'
        : req.user.id === offer.seller_id
          ? 'seller'
          : req.user.id === offer.agent_id
            ? 'agent'
            : null;
      if (!isAdmin && ['accepted', 'rejected', 'countered'].includes(status)) {
        const allowedResponders = initiatedBy === 'buyer' ? ['seller', 'agent'] : ['buyer'];
        if (!actorRole || !allowedResponders.includes(actorRole)) {
          res.status(403).json({
            success: false,
            error: initiatedBy === 'buyer'
              ? 'Seul le propriétaire ou le commissionnaire assigné peut répondre à cette offre.'
              : 'Seul l’acheteur peut répondre à cette proposition de prix.'
          });
          return;
        }
      }

      const previousStatus = offer.status;
      offer.status = status as OfferStatus;
      if (counter_amount) offer.counter_amount = parseFloat(counter_amount);
      offer.updated_at = new Date().toISOString();

      // Notify every other party to the negotiation, never the actor.
      if (offer.status !== previousStatus) {
        const recipients = new Set<string>();
        for (const participantId of [offer.buyer_id, offer.seller_id, offer.agent_id]) {
          if (participantId && participantId !== req.user.id) recipients.add(participantId);
        }
        for (const recipientId of recipients) {
          if (offer.status === 'accepted') {
            NotificationService.create(
              recipientId,
              'Offre acceptée',
              `L’offre de ${offer.offer_amount} ${offer.currency} sur "${offer.listing_title}" a été acceptée.`,
              'offer',
              '/dashboard?tab=offers'
            );
          } else if (offer.status === 'countered') {
            NotificationService.create(
              recipientId,
              'Contre-proposition reçue',
              `Une contre-proposition de ${offer.counter_amount} ${offer.currency} a été émise pour "${offer.listing_title}".`,
              'offer',
              '/dashboard?tab=offers'
            );
          } else if (offer.status === 'rejected') {
            NotificationService.create(
              recipientId,
              'Offre déclinée',
              `L’offre sur "${offer.listing_title}" a été déclinée.`,
              'offer',
              '/dashboard?tab=offers'
            );
          }
        }
      }

      db.save(data);

      res.json({
        success: true,
        message: 'Statut de l’offre mis à jour avec succès',
        offer
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur mise à jour offre' });
    }
  }

  public static getAllOffersForAdmin(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user || !req.user.roles.some(r => ['admin', 'super_admin'].includes(r))) {
        res.status(403).json({ success: false, error: 'Accès administrateur requis' });
        return;
      }

      const data = db.getData();
      const enriched = data.offers.map(o => {
        const sellerUser = data.users.find(u => u.id === o.seller_id);
        const buyerUser = data.users.find(u => u.id === o.buyer_id);
        const agentUser = data.users.find(u => u.id === o.agent_id);

        return {
          ...o,
          seller_name: o.seller_name || sellerUser?.full_name || 'Propriétaire',
          buyer_name: o.buyer_name || buyerUser?.full_name || 'Acheteur',
          agent_name: o.agent_name || agentUser?.full_name || 'Commissionnaire Agréé',
          seller_phone: sellerUser?.phone,
          buyer_phone: buyerUser?.phone,
          agent_phone: agentUser?.phone
        };
      });

      res.json({ success: true, offers: enriched });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement offres admin' });
    }
  }
}
