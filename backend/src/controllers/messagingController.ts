import { Response } from 'express';
import { uuidv4 } from '../utils/uuid';
import { db } from '../db';
import { AuthenticatedRequest, isUserOnline } from '../middleware/auth';
import { Conversation, Message, PropertyListing, VehicleListing } from '../types';
import { NotificationService } from '../services/notificationService';

interface ProposalListingSummary {
  listing_type: 'property' | 'vehicle';
  listing_id: string;
  title: string;
  price: number;
  currency: 'USD' | 'CDF';
  image?: string;
  city?: string;
  owner_id?: string;
  agent_id?: string;
}

function isPlatformAdmin(user?: { roles?: string[] }): boolean {
  return Boolean(user?.roles?.some(role => ['admin', 'super_admin'].includes(role)));
}

/**
 * Detects whether a text contains any numeric digits (0-9).
 * Only text characters are allowed in chat to prevent sharing phone numbers or bypassing the platform.
 */
function containsDisallowedNumbers(text: string): boolean {
  if (!text) return false;
  return /\d/.test(text);
}

/**
 * Returns the set of user IDs who share an active operation with `userId`
 * (Booking, Offer, Listing assignment, or existing Conversation).
 */
function getOperationPartnerIds(data: ReturnType<typeof db.getData>, userId: string): Set<string> {
  const partners = new Set<string>();

  // 1. Shared Bookings
  for (const b of data.bookings) {
    let ownerId = b.owner_id;
    let agentId = b.agent_id;
    if (b.listing_type === 'property') {
      const prop = data.properties.find(p => p.id === b.listing_id);
      if (prop) {
        ownerId = ownerId || prop.owner_id;
        agentId = agentId || prop.assigned_agent_id;
      }
    } else {
      const veh = data.vehicles.find(v => v.id === b.listing_id);
      if (veh) {
        ownerId = ownerId || veh.seller_id;
        agentId = agentId || veh.assigned_agent_id;
      }
    }
    if (b.customer_id === userId || agentId === userId || ownerId === userId) {
      if (b.customer_id && b.customer_id !== userId) partners.add(b.customer_id);
      if (agentId && agentId !== userId) partners.add(agentId);
      if (ownerId && ownerId !== userId) partners.add(ownerId);
    }
  }

  // 2. Shared Offers
  for (const o of data.offers) {
    if (o.buyer_id === userId || o.seller_id === userId || o.agent_id === userId) {
      if (o.buyer_id && o.buyer_id !== userId) partners.add(o.buyer_id);
      if (o.seller_id && o.seller_id !== userId) partners.add(o.seller_id);
      if (o.agent_id && o.agent_id !== userId) partners.add(o.agent_id);
    }
  }

  // 3. Assigned Listings (Owner <-> Commissionnaire)
  for (const p of data.properties) {
    if (p.owner_id === userId && p.assigned_agent_id && p.assigned_agent_id !== userId) {
      partners.add(p.assigned_agent_id);
    } else if (p.assigned_agent_id === userId && p.owner_id !== userId) {
      partners.add(p.owner_id);
    }
  }
  for (const v of data.vehicles) {
    if (v.seller_id === userId && v.assigned_agent_id && v.assigned_agent_id !== userId) {
      partners.add(v.assigned_agent_id);
    } else if (v.assigned_agent_id === userId && v.seller_id !== userId) {
      partners.add(v.seller_id);
    }
  }

  // 4. Existing Conversations
  for (const c of data.conversations) {
    if (c.participant1_id === userId && c.participant2_id !== userId) {
      partners.add(c.participant2_id);
    } else if (c.participant2_id === userId && c.participant1_id !== userId) {
      partners.add(c.participant1_id);
    }
  }

  return partners;
}

export class MessagingController {
  /**
   * Retrieve all conversations for the authenticated user, enriched with unread counts and listing details
   */
  public static getConversations(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const currentUserId = req.user.id;
      const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r));
      const scopeAll = isAdmin && req.query.scope === 'all';

      const userConvs = (scopeAll
        ? [...data.conversations]
        : data.conversations.filter(c => c.participant1_id === currentUserId || c.participant2_id === currentUserId)
      ).sort((a, b) => new Date(b.last_message_at || b.created_at).getTime() - new Date(a.last_message_at || a.created_at).getTime());

      const buildProposalListings = (conv: Conversation): ProposalListingSummary[] => {
        const priorityProposals: ProposalListingSummary[] = [];
        const otherProposals: ProposalListingSummary[] = [];
        const participantIds = [conv.participant1_id, conv.participant2_id];

        const addListing = (
          listingType: 'property' | 'vehicle',
          listing: PropertyListing | VehicleListing
        ) => {
          const sellerId = listingType === 'property'
            ? (listing as PropertyListing).owner_id
            : (listing as VehicleListing).seller_id;
          const agentId = listing.assigned_agent_id;
          const sellerSideIds = [sellerId, agentId].filter(Boolean) as string[];
          const p1IsSellerSide = sellerSideIds.includes(participantIds[0]);
          const p2IsSellerSide = sellerSideIds.includes(participantIds[1]);
          if (p1IsSellerSide === p2IsSellerSide) return;

          const buyerId = p1IsSellerSide ? participantIds[1] : participantIds[0];
          const buyer = data.users.find(user => user.id === buyerId);
          if (!buyer || isPlatformAdmin(buyer)) return;

          const hasBuyerInterest =
            (data.offers || []).some(
              offer =>
                offer.buyer_id === buyerId &&
                offer.listing_id === listing.id &&
                ['pending', 'countered'].includes(offer.status)
            ) ||
            (data.bookings || []).some(
              booking =>
                booking.customer_id === buyerId &&
                booking.listing_id === listing.id &&
                booking.booking_status !== 'cancelled'
            );

          const proposal: ProposalListingSummary = {
            listing_type: listingType,
            listing_id: listing.id,
            title: listing.title,
            price: listing.price,
            currency: listing.currency,
            image: listing.images?.[0],
            city: listing.city_name,
            owner_id: sellerId,
            agent_id: agentId
          };
          if (hasBuyerInterest) {
            priorityProposals.push(proposal);
          } else {
            otherProposals.push(proposal);
          }
        };

        if (conv.listing_type === 'property' && conv.listing_id) {
          const prop = data.properties.find(p => p.id === conv.listing_id);
          if (prop) addListing('property', prop);
        } else if (conv.listing_type === 'vehicle' && conv.listing_id) {
          const veh = data.vehicles.find(v => v.id === conv.listing_id);
          if (veh) addListing('vehicle', veh);
        } else {
          for (const property of data.properties) {
            if (property.status === 'published') addListing('property', property);
          }
          for (const vehicle of data.vehicles) {
            if (vehicle.status === 'published') addListing('vehicle', vehicle);
          }
        }

        return [...priorityProposals, ...otherProposals];
      };

      // Enrich with unread counts, live participant names/roles, and listing details
      const enriched = userConvs.map(conv => {
        const unreadCount = data.messages.filter(
          m => m.conversation_id === conv.id && m.sender_id !== currentUserId && !m.is_read
        ).length;
        const totalMessages = data.messages.filter(m => m.conversation_id === conv.id).length;

        const p1 = data.users.find(u => u.id === conv.participant1_id);
        const p2 = data.users.find(u => u.id === conv.participant2_id);
        const otherUser = conv.participant1_id === currentUserId ? p2 : p1;

        let otherRole = 'Utilisateur';
        if (otherUser?.roles.includes('super_admin') || otherUser?.roles.includes('admin')) {
          otherRole = 'Direction Cross Pixel';
        } else if (otherUser?.roles.includes('commissionaire')) {
          otherRole = 'Commissionnaire Agréé';
        } else if (otherUser?.roles.includes('real_estate_agent')) {
          otherRole = 'Agent Immobilier';
        } else if (otherUser?.roles.includes('automotive_agent')) {
          otherRole = 'Agent Automobile';
        } else if (otherUser?.roles.includes('property_owner') || otherUser?.roles.includes('vehicle_seller')) {
          otherRole = 'Propriétaire / Vendeur';
        }

        let listingImage: string | undefined;
        let listingPrice: number | undefined;
        let listingCity: string | undefined;
        let listingCurrency: 'USD' | 'CDF' | undefined;
        let listingOwnerId: string | undefined;
        let listingAgentId: string | undefined;

        if (conv.listing_type === 'property' && conv.listing_id) {
          const prop = data.properties.find(p => p.id === conv.listing_id);
          if (prop) {
            listingImage = prop.images?.[0];
            listingPrice = prop.price;
            listingCity = prop.city_name;
            listingCurrency = prop.currency;
            listingOwnerId = prop.owner_id;
            listingAgentId = prop.assigned_agent_id;
          }
        } else if (conv.listing_type === 'vehicle' && conv.listing_id) {
          const veh = data.vehicles.find(v => v.id === conv.listing_id);
          if (veh) {
            listingImage = veh.images?.[0];
            listingPrice = veh.price;
            listingCity = veh.city_name;
            listingCurrency = veh.currency;
            listingOwnerId = veh.seller_id;
            listingAgentId = veh.assigned_agent_id;
          }
        }

        const isParticipant =
          conv.participant1_id === currentUserId ||
          conv.participant2_id === currentUserId;
        const proposalListings = buildProposalListings(conv);
        const canProposePrice = Boolean(isParticipant && !isAdmin && proposalListings.length > 0);

        return {
          ...conv,
          participant1_name: p1?.full_name || conv.participant1_name || 'Utilisateur',
          participant2_name: p2?.full_name || conv.participant2_name || 'Utilisateur',
          participant1_avatar_url: p1?.avatar_url,
          participant2_avatar_url: p2?.avatar_url,
          other_party_avatar_url: otherUser?.avatar_url,
          other_party_role: otherRole,
          other_party_last_seen: otherUser?.last_seen_at,
          other_party_is_online: isUserOnline(otherUser?.last_seen_at),
          unread_count: unreadCount,
          total_messages: totalMessages,
          listing_image: listingImage,
          listing_price: listingPrice,
          listing_city: listingCity,
          listing_currency: listingCurrency,
          listing_owner_id: listingOwnerId,
          listing_agent_id: listingAgentId,
          proposal_listings: proposalListings,
          can_propose_price: canProposePrice,
          ...(isAdmin
            ? {
                participant1_details: p1
                  ? { id: p1.id, full_name: p1.full_name, avatar_url: p1.avatar_url, email: p1.email, phone: p1.phone, city: p1.city, roles: p1.roles, kyc_status: p1.kyc_status, last_seen_at: p1.last_seen_at, is_online: isUserOnline(p1.last_seen_at) }
                  : undefined,
                participant2_details: p2
                  ? { id: p2.id, full_name: p2.full_name, avatar_url: p2.avatar_url, email: p2.email, phone: p2.phone, city: p2.city, roles: p2.roles, kyc_status: p2.kyc_status, last_seen_at: p2.last_seen_at, is_online: isUserOnline(p2.last_seen_at) }
                  : undefined
              }
            : {})
        };
      });

      res.json({ success: true, conversations: enriched });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement conversations' });
    }
  }

  /**
   * Retrieve all messages in a conversation and mark incoming messages as read
   */
  public static getMessages(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const conversationId = String(req.params.conversationId);
      const data = db.getData();
      const currentUserId = req.user.id;
      const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r));

      const conv = data.conversations.find(c => c.id === conversationId);
      if (!conv) {
        res.status(404).json({ success: false, error: 'Conversation introuvable' });
        return;
      }

      if (!isAdmin && conv.participant1_id !== currentUserId && conv.participant2_id !== currentUserId) {
        res.status(403).json({ success: false, error: 'Accès non autorisé à cette conversation' });
        return;
      }

      const messages = data.messages
        .filter(m => m.conversation_id === conversationId)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

      // Mark unread messages sent by the other party as read
      let markedAny = false;
      messages.forEach(m => {
        if (m.sender_id !== currentUserId && !m.is_read) {
          m.is_read = true;
          markedAny = true;
        }
      });

      if (markedAny) {
        db.save(data);
      }

      res.json({ success: true, messages });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement messages' });
    }
  }

  /**
   * Get total unread messages count for the current user
   */
  public static getUnreadCount(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const currentUserId = req.user.id;

      // Find all conversations where current user is a participant
      const userConvIds = new Set(
        data.conversations
          .filter(c => c.participant1_id === currentUserId || c.participant2_id === currentUserId)
          .map(c => c.id)
      );

      // Count unread messages
      const count = data.messages.filter(
        m => userConvIds.has(m.conversation_id) && m.sender_id !== currentUserId && !m.is_read
      ).length;

      res.json({ success: true, unread_count: count });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur comptage non lus' });
    }
  }

  /**
   * Send a message in a conversation.
   * Free natural conversation between parties with phone numbers restricted and in-app notifications.
   */
  public static sendMessage(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const {
        conversation_id,
        recipient_id,
        listing_type,
        listing_id,
        message_text,
        attachment_url
      } = req.body;

      if (!message_text || !message_text.trim()) {
        res.status(400).json({ success: false, error: 'Message vide non autorisé' });
        return;
      }

      // Enforce security rule: only text characters allowed (no numbers/digits in chat)
      if (containsDisallowedNumbers(message_text)) {
        res.status(400).json({
          success: false,
          error: "Pour la sécurité des transactions et la garantie des commissions officielles Les Commissionaires, l'échange de chiffres ou de numéros de téléphone est strictement interdit dans le chat. Veuillez utiliser uniquement des caractères texte."
        });
        return;
      }

      const data = db.getData();
      let convId = conversation_id;
      let targetRecipientId = recipient_id;
      let targetListingTitle = '';

      // Auto-resolve recipient from listing if not explicitly provided
      if (!targetRecipientId) {
        if (listing_type === 'property' && listing_id) {
          const prop = data.properties.find(p => p.id === listing_id);
          targetRecipientId = prop?.assigned_agent_id || prop?.owner_id;
          targetListingTitle = prop?.title || '';
        } else if (listing_type === 'vehicle' && listing_id) {
          const veh = data.vehicles.find(v => v.id === listing_id);
          targetRecipientId = veh?.assigned_agent_id || veh?.seller_id;
          targetListingTitle = veh?.title || '';
        }
      }

      // Fallback to active commissionnaire or admin so user is never blocked or messaging themselves
      if ((!targetRecipientId || targetRecipientId === req.user.id) && !convId) {
        const defaultAgent = data.users.find(
          u => u.roles.some(r => ['commissionaire', 'real_estate_agent', 'automotive_agent', 'admin'].includes(r)) && u.id !== req.user!.id
        );
        targetRecipientId = defaultAgent?.id;
      }

      // Enforce operation-scoped communication for non-admins (allow contacting Admin support anytime)
      const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r));
      if (!isAdmin && !convId && targetRecipientId) {
        const hasListingContext = Boolean(listing_type && listing_id);
        const targetUser = data.users.find(u => u.id === targetRecipientId);
        const targetIsAdmin = Boolean(targetUser?.roles.some(r => ['admin', 'super_admin'].includes(r)));
        const partners = getOperationPartnerIds(data, req.user.id);
        if (!hasListingContext && !targetIsAdmin && !partners.has(targetRecipientId)) {
          res.status(403).json({
            success: false,
            error: "Vous ne pouvez communiquer qu'avec les personnes liées à une opération commune (réservation, offre ou annonce)."
          });
          return;
        }
      }

      // If no conversation ID, find or create one
      if (!convId) {
        if (!targetRecipientId) {
          res.status(400).json({ success: false, error: 'Destinataire introuvable' });
          return;
        }

        let existing = data.conversations.find(
          c =>
            (c.participant1_id === req.user!.id && c.participant2_id === targetRecipientId) ||
            (c.participant2_id === req.user!.id && c.participant1_id === targetRecipientId)
        );

        if (listing_type === 'property' && listing_id && !targetListingTitle) {
          const prop = data.properties.find(p => p.id === listing_id);
          targetListingTitle = prop?.title || '';
        } else if (listing_type === 'vehicle' && listing_id && !targetListingTitle) {
          const veh = data.vehicles.find(v => v.id === listing_id);
          targetListingTitle = veh?.title || '';
        }

        if (!existing) {
          const recipient = data.users.find(u => u.id === targetRecipientId);

          existing = {
            id: uuidv4(),
            listing_type,
            listing_id,
            participant1_id: req.user.id,
            participant2_id: targetRecipientId,
            participant1_name: req.user.full_name,
            participant2_name: recipient?.full_name || 'Utilisateur',
            listing_title: targetListingTitle,
            last_message: message_text.trim(),
            last_message_at: new Date().toISOString(),
            created_at: new Date().toISOString()
          };
          data.conversations.unshift(existing);
        }
        convId = existing.id;
        targetListingTitle = existing.listing_title || targetListingTitle;
      } else {
        const conv = data.conversations.find(c => c.id === convId);
        if (conv) {
          targetRecipientId = conv.participant1_id === req.user.id ? conv.participant2_id : conv.participant1_id;
          targetListingTitle = conv.listing_title || '';
        } else if (!targetRecipientId) {
          const defaultAgent = data.users.find(
            u => u.roles.some(r => ['commissionaire', 'real_estate_agent', 'automotive_agent', 'admin'].includes(r)) && u.id !== req.user!.id
          );
          targetRecipientId = defaultAgent?.id;
        }
      }

      // 1. Create the user's authentic message
      const newMsg: Message = {
        id: uuidv4(),
        conversation_id: convId,
        sender_id: req.user.id,
        sender_name: req.user.full_name,
        message_text: message_text.trim(),
        attachment_url,
        is_read: false,
        created_at: new Date().toISOString()
      };

      data.messages.push(newMsg);

      // 2. Send in-app notification to the recipient
      if (targetRecipientId) {
        NotificationService.create(
          targetRecipientId,
          `Nouveau message de ${req.user.full_name}`,
          message_text.trim().length > 90
            ? message_text.trim().slice(0, 90) + '...'
            : message_text.trim(),
          'chat',
          `/dashboard?tab=messages&conv=${convId}`
        );
      }

      // 3. Update conversation last message directly
      const conv = data.conversations.find(c => c.id === convId);
      if (conv) {
        conv.last_message = newMsg.message_text;
        conv.last_message_at = newMsg.created_at;
      }

      db.save(data);

      res.status(201).json({
        success: true,
        message: newMsg,
        conversation_id: convId
      });
    } catch (error) {
      console.error('Send message error:', error);
      res.status(500).json({ success: false, error: 'Erreur envoi message' });
    }
  }

  /**
   * Explicitly mark all messages in a conversation as read
   */
  public static markConversationAsRead(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const conversationId = String(req.params.conversationId);
      const data = db.getData();
      const currentUserId = req.user.id;

      let markedCount = 0;
      data.messages.forEach(m => {
        if (m.conversation_id === conversationId && m.sender_id !== currentUserId && !m.is_read) {
          m.is_read = true;
          markedCount++;
        }
      });

      if (markedCount > 0) {
        db.save(data);
      }

      res.json({ success: true, marked_count: markedCount });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur marquage conversation' });
    }
  }

  /**
   * Get available contacts ONLY for users sharing an operation (booking, offer, listing, or active chat).
   * Admins see all users; non-admins never see unrelated users or raw phone/email.
   */
  public static getAvailableContacts(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const currentUserId = req.user.id;
      const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r));
      const allowedPartnerIds = isAdmin ? null : getOperationPartnerIds(data, currentUserId);

      const contacts = data.users
        .filter(u =>
          u.id !== currentUserId &&
          u.is_active &&
          (isAdmin || allowedPartnerIds!.has(u.id))
        )
        .map(u => {
          let roleTitle = 'Partenaire opération';
          if (u.roles.includes('super_admin') || u.roles.includes('admin')) {
            roleTitle = 'Direction Générale Cross Pixel';
          } else if (u.roles.includes('commissionaire')) {
            roleTitle = 'Commissionnaire Certifié LC';
          } else if (u.roles.includes('real_estate_agent')) {
            roleTitle = 'Agent Immobilier Agréé';
          } else if (u.roles.includes('automotive_agent')) {
            roleTitle = 'Agent Automobile Agréé';
          } else if (u.roles.includes('property_owner') || u.roles.includes('vehicle_seller')) {
            roleTitle = 'Propriétaire / Vendeur';
          } else if (u.roles.includes('customer')) {
            roleTitle = 'Client';
          }

          return {
            id: u.id,
            full_name: u.full_name,
            avatar_url: u.avatar_url,
            ...(isAdmin ? { email: u.email, phone: u.phone } : {}),
            city: u.city,
            roles: u.roles,
            role_title: roleTitle,
            is_verified: u.kyc_status === 'verified',
            last_seen_at: u.last_seen_at,
            is_online: isUserOnline(u.last_seen_at)
          };
        });

      res.json({ success: true, contacts });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement contacts' });
    }
  }

  /**
   * Admin: List all conversations across the platform with participant details and message counts
   */
  public static getAllConversationsForAdmin(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user || !req.user.roles.some(r => ['admin', 'super_admin'].includes(r))) {
        res.status(403).json({ success: false, error: 'Accès administrateur requis' });
        return;
      }

      const data = db.getData();
      const allConvs = [...data.conversations].sort(
        (a, b) => new Date(b.last_message_at || b.created_at).getTime() - new Date(a.last_message_at || a.created_at).getTime()
      );

      const enriched = allConvs.map(conv => {
        const msgCount = data.messages.filter(m => m.conversation_id === conv.id).length;
        const p1 = data.users.find(u => u.id === conv.participant1_id);
        const p2 = data.users.find(u => u.id === conv.participant2_id);

        let listingImage: string | undefined;
        let listingPrice: number | undefined;
        let listingCity: string | undefined;

        if (conv.listing_type === 'property' && conv.listing_id) {
          const prop = data.properties.find(p => p.id === conv.listing_id);
          if (prop) {
            listingImage = prop.images?.[0];
            listingPrice = prop.price;
            listingCity = prop.city_name;
          }
        } else if (conv.listing_type === 'vehicle' && conv.listing_id) {
          const veh = data.vehicles.find(v => v.id === conv.listing_id);
          if (veh) {
            listingImage = veh.images?.[0];
            listingPrice = veh.price;
            listingCity = veh.city_name;
          }
        }

        return {
          ...conv,
          total_messages: msgCount,
          participant1_email: p1?.email,
          participant1_phone: p1?.phone,
          participant1_avatar_url: p1?.avatar_url,
          participant1_city: p1?.city,
          participant1_kyc: p1?.kyc_status,
          participant1_roles: p1?.roles,
          participant1_last_seen: p1?.last_seen_at,
          participant1_is_online: isUserOnline(p1?.last_seen_at),
          participant2_email: p2?.email,
          participant2_phone: p2?.phone,
          participant2_avatar_url: p2?.avatar_url,
          participant2_city: p2?.city,
          participant2_kyc: p2?.kyc_status,
          participant2_roles: p2?.roles,
          participant2_last_seen: p2?.last_seen_at,
          participant2_is_online: isUserOnline(p2?.last_seen_at),
          listing_image: listingImage,
          listing_price: listingPrice,
          listing_city: listingCity
        };
      });

      res.json({ success: true, conversations: enriched });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement conversations admin' });
    }
  }

  /**
   * Admin: Read full transcript of any conversation for oversight/audit
   */
  public static getConversationMessagesForAdmin(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user || !req.user.roles.some(r => ['admin', 'super_admin'].includes(r))) {
        res.status(403).json({ success: false, error: 'Accès administrateur requis' });
        return;
      }

      const conversationId = String(req.params.conversationId);
      const data = db.getData();
      const conv = data.conversations.find(c => c.id === conversationId);

      if (!conv) {
        res.status(404).json({ success: false, error: 'Conversation introuvable' });
        return;
      }

      const messages = data.messages
        .filter(m => m.conversation_id === conversationId)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

      const p1 = data.users.find(u => u.id === conv.participant1_id);
      const p2 = data.users.find(u => u.id === conv.participant2_id);

      res.json({
        success: true,
        conversation: {
          ...conv,
          participant1: p1 ? { id: p1.id, full_name: p1.full_name, email: p1.email, phone: p1.phone, city: p1.city, kyc_status: p1.kyc_status, roles: p1.roles, last_seen_at: p1.last_seen_at, is_online: isUserOnline(p1.last_seen_at) } : undefined,
          participant2: p2 ? { id: p2.id, full_name: p2.full_name, email: p2.email, phone: p2.phone, city: p2.city, kyc_status: p2.kyc_status, roles: p2.roles, last_seen_at: p2.last_seen_at, is_online: isUserOnline(p2.last_seen_at) } : undefined
        },
        messages
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement messages conversation admin' });
    }
  }
}
