import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { formatPresence } from '../lib/presence';
import { LocationMap, getCityCoords } from '../components/LocationMap';
import { CustomerServiceWidget } from '../components/CustomerServiceWidget';
import { PaymentModal } from '../components/PaymentModal';
import { PaymentGuideModal } from '../components/PaymentGuideModal';
import { CopyButton } from '../components/CopyButton';
import { UserAvatar } from '../components/UserAvatar';
import {
  Booking,
  Conversation,
  Message,
  Offer,
  PaymentRecord,
  PropertyListing,
  VehicleListing,
  CommissionRecord,
  NotificationItem
} from '../types';
import {
  Calendar,
  Building2,
  Car,
  MessageSquare,
  DollarSign,
  Heart,
  ShieldCheck,
  User,
  LogOut,
  Send,
  MapPin,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  Upload,
  AlertCircle,
  Bell,
  Sparkles,
  Trash2,
  PlusCircle,
  X,
  ArrowLeft,
  ChevronRight,
  TrendingUp,
  Wallet,
  ArrowUpRight,
  RefreshCw,
  PhoneCall,
  Check,
  CheckCheck,
  Percent,
  Search,
  Navigation,
  Lock,
  Unlock,
  Loader2,
  Camera
} from 'lucide-react';

interface DashboardPageProps {
  initialTab?: string;
  onNavigate: (tab: string, param?: string) => void;
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  mpesa: 'Vodacom M-Pesa',
  airtel_money: 'Airtel Money',
  orange_money: 'Orange Money',
  bank_transfer: 'Virement bancaire',
  cash_agency: 'Paiement à l’agence'
};

/**
 * Checks whether a message text contains a phone number (DRC formats or general digit sequences)
 */
function containsPhoneNumber(text: string): boolean {
  if (!text) return false;
  const clean = text.replace(/[\s\-_./\\()+]/g, '');
  if (/(?:(?:00|\+)?243|0)[89]\d{7,8}/.test(clean)) return true;
  if (/\d{8,15}/.test(clean)) return true;
  const phonePattern = /(?:\+?243|00243|0)[\s.-]?[89]\d{1}[\s.-]?\d{3}[\s.-]?\d{3,4}/i;
  if (phonePattern.test(text)) return true;
  const chunkedPattern = /\b0[89]\d(?:[\s.-]*\d){6,8}\b/;
  if (chunkedPattern.test(text)) return true;
  return false;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ initialTab = 'bookings', onNavigate }) => {
  const { user, logout, updateUser, isAgent, isOwnerOrSeller, isAdmin } = useAuth();
  const { formatPrice, exchangeRate, language, tr, t } = useApp();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [currencyView, setCurrencyView] = useState<'USD' | 'CDF'>('USD');
  const [loading, setLoading] = useState(false);

  // Data states
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [myProperties, setMyProperties] = useState<PropertyListing[]>([]);
  const [myVehicles, setMyVehicles] = useState<VehicleListing[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [activeMessages, setActiveMessages] = useState<Message[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [mobileChatView, setMobileChatView] = useState<'list' | 'thread'>('list');
  const [chatSearch, setChatSearch] = useState('');
  const [chatScope, setChatScope] = useState<'mine' | 'all'>('all');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [chatOfferComposerOpen, setChatOfferComposerOpen] = useState(false);
  const [chatOfferAmount, setChatOfferAmount] = useState('');
  const [chatOfferListingKey, setChatOfferListingKey] = useState('');
  const [chatOfferSending, setChatOfferSending] = useState(false);
  const [chatOfferFeedback, setChatOfferFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [offers, setOffers] = useState<Offer[]>([]);
  const [favoritesProps, setFavoritesProps] = useState<PropertyListing[]>([]);
  const [favoritesVehs, setFavoritesVehs] = useState<VehicleListing[]>([]);
  const [commissionSummary, setCommissionSummary] = useState<any | null>(null);
  const [financeSummary, setFinanceSummary] = useState<any | null>(null);
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [notificationsList, setNotificationsList] = useState<NotificationItem[]>([]);
  const [unreadNotifsCount, setUnreadNotifsCount] = useState<number>(0);
  const [contacts, setContacts] = useState<any[]>([]);

  // 4-Way Filters
  const [bookingFilter, setBookingFilter] = useState<'all' | 'client' | 'owner' | 'commissioner'>('all');
  const [offerFilter, setOfferFilter] = useState<'all' | 'buyer' | 'seller' | 'commissioner'>('all');

  // Modals
  const [newChatModalOpen, setNewChatModalOpen] = useState(false);
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [newChatMessage, setNewChatMessage] = useState('');

  const [counterModalOpen, setCounterModalOpen] = useState(false);
  const [selectedOfferForCounter, setSelectedOfferForCounter] = useState<Offer | null>(null);
  const [counterAmountInput, setCounterAmountInput] = useState('');
  const [mapBooking, setMapBooking] = useState<Booking | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentBooking, setPaymentBooking] = useState<Booking | null>(null);
  const [paymentExisting, setPaymentExisting] = useState<PaymentRecord | null>(null);
  const [paymentGuideOpen, setPaymentGuideOpen] = useState(false);
  const [bookingActionFeedback, setBookingActionFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // KYC upload state
  const [kycDocType, setKycDocType] = useState('Carte d’électeur / Passeport RDC');
  const [kycUrl, setKycUrl] = useState('');
  const [kycSuccess, setKycSuccess] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarFeedback, setAvatarFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const loadNotifications = () => {
    api.notifications.getAll().then(res => {
      if (res.success) {
        setNotificationsList(res.notifications || []);
        setUnreadNotifsCount(res.unread_count || 0);
      }
    }).catch(() => {});
  };

  const loadBookings = () => {
    api.bookings.getMyBookings().then(res => {
      if (res.success && res.bookings) setBookings(res.bookings);
    }).catch(() => {});
  };

  const loadPayments = () => {
    setPaymentsLoading(true);
    api.payments.getHistory()
      .then(res => {
        if (res.success) setPayments(res.payments || []);
      })
      .catch(() => {})
      .finally(() => setPaymentsLoading(false));
  };

  const loadFinanceSummary = () => {
    api.payments.getFinanceSummary()
      .then(res => {
        if (res.success && res.summary) {
          setFinanceSummary(res.summary);
        }
      })
      .catch(() => {});
  };

  const getActivePaymentForBooking = (bookingId: string) =>
    payments
      .filter(payment =>
        payment.booking_id === bookingId &&
        ['pending', 'processing'].includes(payment.status)
      )
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];

  const openPaymentForBooking = (booking: Booking) => {
    setPaymentBooking(booking);
    setPaymentExisting(getActivePaymentForBooking(booking.id) || null);
    setPaymentModalOpen(true);
  };

  const openPaymentForExisting = (payment: PaymentRecord) => {
    setPaymentBooking(bookings.find(booking => booking.id === payment.booking_id) || null);
    setPaymentExisting(payment);
    setPaymentModalOpen(true);
  };

  const loadOffers = () => {
    api.offers.getMyOffers().then(res => {
      if (res.success && res.offers) setOffers(res.offers);
    }).catch(() => {});
  };

  const loadConversations = (scopeOverride?: 'mine' | 'all') => {
    const effectiveScope = scopeOverride ?? chatScope;
    const scopeParam = isAdmin && effectiveScope === 'all' ? 'all' : undefined;
    api.messaging.getConversations(scopeParam).then(res => {
      if (res.success && res.conversations) {
        setConversations(res.conversations);
        setActiveConvId(prev => {
          if (prev && res.conversations.some((c: Conversation) => c.id === prev)) {
            return prev;
          }
          return res.conversations[0]?.id || null;
        });
      }
    }).catch(() => {});
  };

  useEffect(() => {
    if (!user) return;
    loadNotifications();
    loadFinanceSummary();

    if (activeTab === 'bookings') {
      loadBookings();
      loadPayments();
    } else if (activeTab === 'listings') {
      Promise.all([
        api.properties.getAll(),
        api.vehicles.getAll()
      ]).then(([pRes, vRes]) => {
        if (pRes.success) {
          setMyProperties(pRes.properties?.filter((p: any) => p.owner_id === user.id) || []);
        }
        if (vRes.success) {
          setMyVehicles(vRes.vehicles?.filter((v: any) => v.seller_id === user.id) || []);
        }
      });
    } else if (activeTab === 'messages') {
      loadBookings();
      loadOffers();
      api.messaging.getContacts().then(res => {
        if (res.success && res.contacts) {
          setContacts(res.contacts);
        }
      }).catch(() => {});
    } else if (activeTab === 'notifications') {
      loadNotifications();
    } else if (activeTab === 'offers') {
      loadOffers();
    } else if (activeTab === 'favorites') {
      api.favorites.getMyFavorites().then(res => {
        if (res.success) {
          setFavoritesProps(res.properties || []);
          setFavoritesVehs(res.vehicles || []);
        }
      });
    } else if (activeTab === 'commissions') {
      api.commissions.getAgentCommissions().then(res => {
        if (res.success) {
          setCommissionSummary(res.summary);
          setCommissions(res.commissions || []);
        }
      });
    } else if (activeTab === 'payments') {
      loadBookings();
      loadPayments();
    }
  }, [activeTab, user]);

  // Poll conversations list every 5s when on messages tab
  useEffect(() => {
    if (!user || activeTab !== 'messages') return;
    loadConversations();
    const interval = setInterval(() => loadConversations(), 5000);
    return () => clearInterval(interval);
  }, [activeTab, user, chatScope, isAdmin]);

  // Keep payment statuses and unpaid booking cards current on booking/payment tabs.
  useEffect(() => {
    if (!user || !['bookings', 'payments'].includes(activeTab)) return;
    const interval = setInterval(() => {
      loadBookings();
      loadPayments();
      loadFinanceSummary();
    }, 10000);
    return () => clearInterval(interval);
  }, [activeTab, user]);

  // Load messages when conversation selected + poll every 3s
  useEffect(() => {
    if (!activeConvId || activeTab !== 'messages') return;

    const fetchMessages = () => {
      api.messaging.getMessages(activeConvId).then(res => {
        if (res.success && res.messages) {
          setActiveMessages(res.messages);
          // Clear unread badge on the active conversation locally
          setConversations(prev =>
            prev.map(c => (c.id === activeConvId ? { ...c, unread_count: 0 } : c))
          );
        }
      }).catch(() => {});
    };

    fetchMessages();
    const interval = setInterval(fetchMessages, 3000);
    return () => clearInterval(interval);
  }, [activeConvId, activeTab]);

  // Auto-scroll to newest message
  useEffect(() => {
    if (activeTab === 'messages' && activeMessages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeMessages.length, activeConvId, activeTab]);

  useEffect(() => {
    setChatOfferComposerOpen(false);
    setChatOfferAmount('');
    setChatOfferListingKey('');
    setChatOfferFeedback(null);
    setChatOfferSending(false);
  }, [activeConvId]);

  const handleStartNewChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecipientId || !newChatMessage.trim() || sendingMessage) return;

    if (containsPhoneNumber(newChatMessage)) {
      setChatError("L'échange direct de coordonnées téléphoniques est restreint dans le chat pour protéger les commissions officielles.");
      return;
    }

    setSendingMessage(true);
    try {
      const res = await api.messaging.sendMessage({
        recipient_id: selectedRecipientId,
        message_text: newChatMessage.trim()
      });

      if (res.success) {
        setNewChatModalOpen(false);
        setNewChatMessage('');
        setSelectedRecipientId('');
        setActiveConvId(res.conversation_id);
        setMobileChatView('thread');
        setChatError(null);
        loadConversations();
      } else {
        setChatError(res.error || "Impossible d'initier la discussion.");
      }
    } catch (err: any) {
      setChatError(err.message || 'Erreur lors de la création de la discussion.');
    } finally {
      setSendingMessage(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim() || !activeConvId || sendingMessage) return;

    if (containsPhoneNumber(messageInput)) {
      setChatError("Pour la sécurité des transactions et la garantie des commissions officielles Les Commissionaires, l'échange direct de numéros de téléphone est strictement interdit dans le chat. Veuillez planifier une visite officielle.");
      return;
    }

    setSendingMessage(true);
    try {
      const res = await api.messaging.sendMessage({
        conversation_id: activeConvId,
        message_text: messageInput.trim()
      });

      if (res.success) {
        setActiveMessages(prev => [...prev, res.message]);
        setMessageInput('');
        setChatError(null);
        loadConversations();
      } else {
        setChatError(res.error || 'Erreur lors de l’envoi du message.');
      }
    } catch (err: any) {
      setChatError(err.message || 'Erreur de connexion au serveur.');
    } finally {
      setSendingMessage(false);
    }
  };

  // Booking actions
  const handleBookingStatusChange = async (bookingId: string, booking_status: string) => {
    setBookingActionFeedback(null);
    try {
      const res = await api.bookings.updateStatus(bookingId, { booking_status });
      if (res.success) {
        setBookingActionFeedback({
          ok: true,
          text: booking_status === 'confirmed'
            ? 'Visite validée. Les coordonnées protégées sont maintenant débloquées.'
            : 'Statut du rendez-vous mis à jour.'
        });
        loadBookings();
        loadFinanceSummary();
      } else {
        setBookingActionFeedback({ ok: false, text: res.error || 'Impossible de mettre à jour le rendez-vous.' });
      }
    } catch (err) {
      console.error(err);
      setBookingActionFeedback({ ok: false, text: 'Erreur réseau lors de la mise à jour du rendez-vous.' });
    }
  };

  // Offer actions
  const handleOfferStatusChange = async (offerId: string, status: 'accepted' | 'rejected') => {
    try {
      const res = await api.offers.updateStatus(offerId, { status });
      if (res.success) {
        setOffers(offers.map(o => o.id === offerId ? { ...o, status } : o));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenCounterModal = (offer: Offer) => {
    setSelectedOfferForCounter(offer);
    setCounterAmountInput(String(offer.offer_amount));
    setCounterModalOpen(true);
  };

  const handleSubmitCounterOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOfferForCounter || !counterAmountInput) return;

    try {
      const res = await api.offers.updateStatus(selectedOfferForCounter.id, {
        status: 'countered',
        counter_amount: parseFloat(counterAmountInput)
      });
      if (res.success) {
        setOffers(offers.map(o => o.id === selectedOfferForCounter.id ? { ...o, status: 'countered', counter_amount: parseFloat(counterAmountInput) } : o));
        setCounterModalOpen(false);
        setSelectedOfferForCounter(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await api.notifications.markAsRead(id);
      setNotificationsList(notificationsList.map(n => n.id === id ? { ...n, is_read: true } : n));
      setUnreadNotifsCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await api.notifications.markAllAsRead();
      setNotificationsList(notificationsList.map(n => ({ ...n, is_read: true })));
      setUnreadNotifsCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      await api.notifications.delete(id);
      setNotificationsList(notificationsList.filter(n => n.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">Session expirée</h2>
        <button
          onClick={() => onNavigate('login')}
          className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold"
        >
          Se connecter
        </button>
      </div>
    );
  }

  const handleAvatarFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/heic', 'image/heif'];
    if (file.type && !acceptedTypes.includes(file.type)) {
      setAvatarFeedback({
        ok: false,
        text: 'Format non autorisé. Choisissez une photo JPG, PNG, WEBP, GIF, BMP ou HEIC.'
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarFeedback({ ok: false, text: 'La photo de profil ne doit pas dépasser 5 Mo.' });
      return;
    }

    setAvatarUploading(true);
    setAvatarFeedback(null);
    try {
      const uploadRes = await api.uploadImages([file]);
      if (!uploadRes?.success || !Array.isArray(uploadRes.urls) || !uploadRes.urls[0]) {
        throw new Error(uploadRes?.error || 'Téléversement de la photo impossible.');
      }
      const avatarUrl = uploadRes.urls[0];
      const updateRes = await api.auth.updateProfile({ avatar_url: avatarUrl });
      if (!updateRes?.success) {
        throw new Error(updateRes?.error || 'Enregistrement de la photo de profil impossible.');
      }
      updateUser({ avatar_url: avatarUrl });
      setAvatarFeedback({ ok: true, text: 'Photo de profil mise à jour.' });
    } catch (error) {
      setAvatarFeedback({
        ok: false,
        text: error instanceof Error ? error.message : 'Erreur lors de la mise à jour de la photo de profil.'
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleAvatarRemove = async () => {
    if (avatarUploading) return;
    if (!window.confirm('Retirer votre photo de profil ?')) return;

    setAvatarUploading(true);
    setAvatarFeedback(null);
    try {
      const res = await api.auth.updateProfile({ avatar_url: '' });
      if (!res?.success) {
        throw new Error(res?.error || 'Suppression de la photo impossible.');
      }
      updateUser({ avatar_url: undefined });
      setAvatarFeedback({ ok: true, text: 'Photo de profil retirée.' });
    } catch (error) {
      setAvatarFeedback({
        ok: false,
        text: error instanceof Error ? error.message : 'Erreur lors de la suppression de la photo de profil.'
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  // Wallet figures come from the server and count only finalized deals:
  // confirmed payment + validated/completed visit.
  const totalPaidVisitFees = Number(financeSummary?.paid_visit_fees || 0);
  const totalCommissionsEarned = Number(financeSummary?.commissions_earned || 0);
  const totalFinancialActivity = Number(
    financeSummary?.activity_total ?? (totalPaidVisitFees + totalCommissionsEarned)
  );
  const finishedDealsCount = Number(financeSummary?.finished_deals || 0);

  const formatFintech = (amountInUSD: number) => {
    if (currencyView === 'CDF') {
      return `${Math.round(amountInUSD * exchangeRate).toLocaleString('fr-FR')} CDF`;
    }
    return `${amountInUSD.toLocaleString('fr-FR')} $`;
  };

  // Active conversation details
  const activeConv = conversations.find(c => c.id === activeConvId);
  const otherPartyName = activeConv
    ? activeConv.participant1_id === user.id
      ? activeConv.participant2_name
      : activeConv.participant1_name
    : 'Discussion';

  // Connected context for active conversation
  const linkedBooking = activeConv?.listing_id
    ? bookings.find(b => b.listing_id === activeConv.listing_id)
    : undefined;
  const linkedOffer = activeConv?.listing_id
    ? offers.find(o => o.listing_id === activeConv.listing_id)
    : undefined;

  const chatOfferListings = activeConv?.proposal_listings || [];
  const selectedChatOfferListing =
    chatOfferListings.find(
      listing => `${listing.listing_type}:${listing.listing_id}` === chatOfferListingKey
    ) ||
    chatOfferListings.find(
      listing =>
        listing.listing_type === activeConv?.listing_type &&
        listing.listing_id === activeConv?.listing_id
    ) ||
    chatOfferListings[0];

  const toggleChatOfferComposer = () => {
    if (!chatOfferComposerOpen) {
      const linkedListing = activeConv?.listing_id
        ? chatOfferListings.find(
            listing =>
              listing.listing_type === activeConv.listing_type &&
              listing.listing_id === activeConv.listing_id
          )
        : undefined;
      const initialListing = linkedListing || chatOfferListings[0];
      setChatOfferListingKey(
        initialListing ? `${initialListing.listing_type}:${initialListing.listing_id}` : ''
      );
    }
    setChatOfferComposerOpen(prev => !prev);
    setChatOfferFeedback(null);
  };

  const handleChatOfferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !selectedChatOfferListing || !activeConv.can_propose_price) {
      setChatOfferFeedback({
        ok: false,
        text: 'La proposition de prix n’est pas disponible pour cette conversation.'
      });
      return;
    }
    const numericAmount = Number(chatOfferAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setChatOfferFeedback({ ok: false, text: 'Veuillez saisir un montant valide supérieur à zéro.' });
      return;
    }

    setChatOfferSending(true);
    setChatOfferFeedback(null);
    try {
      const res = await api.offers.create({
        listing_type: selectedChatOfferListing.listing_type,
        listing_id: selectedChatOfferListing.listing_id,
        offer_amount: numericAmount,
        currency: selectedChatOfferListing.currency,
        conversation_id: activeConv.id
      });
      if (res.success) {
        const initiatedBy = res.offer?.initiated_by || 'buyer';
        setChatOfferFeedback({
          ok: true,
          text: initiatedBy === 'buyer'
            ? 'Offre officielle envoyée. Le propriétaire et le commissionnaire sont notifiés.'
            : 'Proposition de prix envoyée à l’acheteur.'
        });
        setChatOfferAmount('');
        setChatOfferComposerOpen(false);
        loadOffers();
        loadConversations();
        const messagesRes = await api.messaging.getMessages(activeConv.id);
        if (messagesRes.success) {
          setActiveMessages(messagesRes.messages || []);
        }
      } else {
        setChatOfferFeedback({
          ok: false,
          text: res.error || 'Impossible d’envoyer la proposition de prix.'
        });
      }
    } catch {
      setChatOfferFeedback({
        ok: false,
        text: 'Erreur réseau lors de l’envoi de la proposition de prix.'
      });
    } finally {
      setChatOfferSending(false);
    }
  };

  // Filtered lists
  const filteredBookings = bookings.filter(b => {
    if (bookingFilter === 'all') return true;
    return b.role_in_booking === bookingFilter;
  });

  const filteredOffers = offers.filter(o => {
    if (offerFilter === 'all') return true;
    return o.role_in_offer === offerFilter;
  });

  const myUnpaidBookings = bookings.filter(b =>
    b.customer_id === user.id &&
    b.payment_status !== 'confirmed' &&
    b.booking_status !== 'cancelled'
  );
  const pendingPayments = payments.filter(p => ['pending', 'processing'].includes(p.status));
  const sortedPayments = [...payments].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 space-y-6">
      
      {/* 1. Profile Banner */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={avatarUploading}
              className="group relative block w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-60"
              title={tr('Changer la photo de profil', 'Change profile picture', 'Badilisha picha ya wasifu')}
              aria-label={tr('Changer la photo de profil', 'Change profile picture', 'Badilisha picha ya wasifu')}
            >
              <UserAvatar
                name={user.full_name}
                avatarUrl={user.avatar_url}
                className="w-full h-full rounded-2xl"
                textClassName="text-2xl"
              />
              <span className="absolute inset-0 bg-slate-900/45 text-white opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                <Camera className="w-5 h-5" />
              </span>
              {avatarUploading && (
                <span className="absolute inset-0 bg-white/75 flex items-center justify-center">
                  <Loader2 className="w-5 h-5 text-emerald-700 animate-spin" />
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={avatarUploading}
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white border-2 border-white shadow-md flex items-center justify-center disabled:opacity-60"
              title={user.avatar_url
                ? tr('Changer la photo de profil', 'Change profile picture', 'Badilisha picha ya wasifu')
                : tr('Ajouter une photo de profil', 'Add a profile picture', 'Ongeza picha ya wasifu')}
              aria-label={user.avatar_url
                ? tr('Changer la photo de profil', 'Change profile picture', 'Badilisha picha ya wasifu')
                : tr('Ajouter une photo de profil', 'Add a profile picture', 'Ongeza picha ya wasifu')}
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/heic,image/heif"
              onChange={handleAvatarFile}
              className="hidden"
            />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">{user.full_name}</h1>
              {user.kyc_status === 'verified' && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px] flex items-center gap-1 shadow-2xs">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Certifié LC</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 font-medium">
              {user.email} • {user.phone || 'Non renseigné'} • Ville : <strong className="text-slate-700">{user.city}</strong>
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {user.roles.map(r => (
                <span key={r} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold uppercase tracking-wider">
                  {r.replace('_', ' ')}
                </span>
              ))}
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={avatarUploading}
                className="text-[10px] font-bold text-emerald-700 hover:underline inline-flex items-center gap-1 transition disabled:opacity-50"
              >
                <Camera className="w-3 h-3" />
                <span>{user.avatar_url ? 'Changer la photo' : 'Ajouter une photo de profil'}</span>
              </button>
              {user.avatar_url && (
                <button
                  type="button"
                  onClick={handleAvatarRemove}
                  disabled={avatarUploading}
                  className="text-[10px] font-bold text-slate-400 hover:text-red-600 inline-flex items-center gap-1 transition disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Retirer la photo</span>
                </button>
              )}
            </div>
            {avatarFeedback && (
              <p
                className={`text-[11px] font-semibold ${avatarFeedback.ok ? 'text-emerald-700' : 'text-red-600'}`}
                role="status"
              >
                {avatarFeedback.text}
              </p>
            )}
          </div>
        </div>

        <button
          onClick={() => {
            logout();
            onNavigate('home');
          }}
          className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-600 font-bold text-xs transition flex items-center gap-2 self-start sm:self-center shrink-0 border border-slate-200"
        >
          <LogOut className="w-4 h-4" />
          <span>Déconnexion</span>
        </button>
      </div>

      {/* 2. Signature Fintech Smart Balance & Activity Card (Dribbble 26053018 Inspiration) */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white rounded-3xl p-6 sm:p-7 shadow-xl border border-slate-800 relative overflow-hidden">
        {/* Subtle decorative glow circles */}
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-6">
          {/* Top header with Currency Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest block">Portefeuille Transactions & Séquestre</span>
                <span className="text-xs text-slate-300">Dossiers payés et validés uniquement — activité certifiée Cross Pixel</span>
              </div>
            </div>

            {/* Currency Pill Switcher */}
            <div className="flex items-center gap-1 bg-slate-950/60 p-1 rounded-2xl border border-slate-700/80 self-start sm:self-center">
              <button
                onClick={() => setCurrencyView('USD')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition ${
                  currencyView === 'USD'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                USD ($)
              </button>
              <button
                onClick={() => setCurrencyView('CDF')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition ${
                  currencyView === 'CDF'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                CDF (FC)
              </button>
            </div>
          </div>

          {/* Large Balance Display */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end pt-1">
            <div className="md:col-span-2 space-y-1">
              <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Volume total des dossiers finalisés</span>
              <div className="flex items-baseline gap-3 flex-wrap">
                <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                  {formatFintech(totalFinancialActivity)}
                </h2>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {currencyView === 'CDF'
                    ? `Taux : 1 $ = ${exchangeRate.toLocaleString('fr-FR')} FC`
                    : 'Garanti Séquestre 100%'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 justify-start md:justify-end text-xs text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Paiements vérifiés Mobile Money & Virements</span>
            </div>
          </div>

          {/* Quick Action Circular / Pill Buttons */}
          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-2.5 sm:gap-3">
            <button
              onClick={() => onNavigate('immobilier')}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs transition border border-white/10"
            >
              <Building2 className="w-4 h-4 text-emerald-400" />
              <span>Visiter Immobilier</span>
            </button>

            <button
              onClick={() => onNavigate('automobile')}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs transition border border-white/10"
            >
              <Car className="w-4 h-4 text-teal-400" />
              <span>Inspecter Véhicule</span>
            </button>

            <button
              onClick={() => setActiveTab('offers')}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs transition border border-white/10"
            >
              <DollarSign className="w-4 h-4 text-amber-400" />
              <span>Négocier Offre</span>
            </button>

            <button
              onClick={() => setPaymentGuideOpen(true)}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs transition border border-white/10"
            >
              <FileText className="w-4 h-4 text-emerald-400" />
              <span>Guide paiement</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('messages');
                setNewChatModalOpen(true);
              }}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition shadow-sm ml-auto"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Nouveau Message</span>
            </button>
          </div>

          {/* Category Financial Breakdown (4 Pills like Dribbble UI) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            <div className="bg-slate-950/50 p-3.5 rounded-2xl border border-slate-800 space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Frais de visites réglés</span>
              <p className="text-sm font-black text-emerald-400">{formatFintech(totalPaidVisitFees)}</p>
              <span className="text-[10px] text-slate-500 font-semibold">Paiements confirmés uniquement</span>
            </div>

            <div className="bg-slate-950/50 p-3.5 rounded-2xl border border-slate-800 space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Dossiers finalisés</span>
              <p className="text-sm font-black text-amber-300">{finishedDealsCount}</p>
              <span className="text-[10px] text-slate-500 font-semibold">Paiement + validation</span>
            </div>

            <div className="bg-slate-950/50 p-3.5 rounded-2xl border border-slate-800 space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Commissions acquises</span>
              <p className="text-sm font-black text-teal-400">{formatFintech(totalCommissionsEarned)}</p>
              <span className="text-[10px] text-slate-500 font-semibold">Sur dossiers finalisés</span>
            </div>

            <div className="bg-slate-950/50 p-3.5 rounded-2xl border border-slate-800 space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Garantie Anti-Bypass</span>
              <p className="text-sm font-black text-emerald-300">100% SÉCURISÉ</p>
              <span className="text-[10px] text-slate-500 font-semibold">Tiers de confiance LC</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Horizontal Navigation Tabs Bar */}
      <div className="flex overflow-x-auto gap-2 pb-2 border-b border-slate-200 text-xs sm:text-sm font-bold no-scrollbar">
        <button
          onClick={() => setActiveTab('bookings')}
          className={`px-4 py-2.5 rounded-2xl transition shrink-0 flex items-center gap-2 ${
            activeTab === 'bookings'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-white bg-slate-100/80 border border-slate-200/80'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>{tr('Mes Rendez-vous', 'My Bookings', 'Miadi Yangu')} ({bookings.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('payments')}
          className={`px-4 py-2.5 rounded-2xl transition shrink-0 flex items-center gap-2 ${
            activeTab === 'payments'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-white bg-slate-100/80 border border-slate-200/80'
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>{tr('Paiements', 'Payments', 'Malipo')} ({pendingPayments.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('offers')}
          className={`px-4 py-2.5 rounded-2xl transition shrink-0 flex items-center gap-2 ${
            activeTab === 'offers'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-white bg-slate-100/80 border border-slate-200/80'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>{tr('Offres & Négociations', 'Offers & Negotiations', 'Ofa na Majadiliano')} ({offers.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('messages')}
          className={`px-4 py-2.5 rounded-2xl transition shrink-0 flex items-center gap-2 ${
            activeTab === 'messages'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-white bg-slate-100/80 border border-slate-200/80'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>{tr('Messagerie & Chat', 'Messaging & Chat', 'Ujumbe na Mazungumzo')}</span>
        </button>

        <button
          onClick={() => setActiveTab('listings')}
          className={`px-4 py-2.5 rounded-2xl transition shrink-0 flex items-center gap-2 ${
            activeTab === 'listings'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-white bg-slate-100/80 border border-slate-200/80'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>{tr('Mes Annonces', 'My Listings', 'Matangazo Yangu')}</span>
        </button>

        <button
          onClick={() => setActiveTab('notifications')}
          className={`px-4 py-2.5 rounded-2xl transition shrink-0 flex items-center gap-2 ${
            activeTab === 'notifications'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-white bg-slate-100/80 border border-slate-200/80'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>{tr('Notifications', 'Notifications', 'Arifa')}</span>
          {unreadNotifsCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] font-black">
              {unreadNotifsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('favorites')}
          className={`px-4 py-2.5 rounded-2xl transition shrink-0 flex items-center gap-2 ${
            activeTab === 'favorites'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-white bg-slate-100/80 border border-slate-200/80'
          }`}
        >
          <Heart className="w-4 h-4" />
          <span>Favoris</span>
        </button>

        {isAgent && (
          <button
            onClick={() => setActiveTab('commissions')}
            className={`px-4 py-2.5 rounded-2xl transition shrink-0 flex items-center gap-2 ${
              activeTab === 'commissions'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Commissions Agent</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('kyc')}
          className={`px-4 py-2.5 rounded-2xl transition shrink-0 flex items-center gap-2 ${
            activeTab === 'kyc'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-white bg-slate-100/80 border border-slate-200/80'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Vérification KYC</span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: BOOKINGS & APPOINTMENTS (4-Way Connected)         */}
      {/* ======================================================== */}
      {activeTab === 'bookings' && (
        <div className="space-y-4">
          {bookingActionFeedback && (
            <div className={`p-3 rounded-2xl border text-xs font-semibold ${
              bookingActionFeedback.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}>
              {bookingActionFeedback.text}
            </div>
          )}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Planning des Visites & Rendez-vous
              </h2>
              <p className="text-xs text-slate-500">
                Liaison quadripartite : Client &bull; Propriétaire &bull; Commissionnaire agréé &bull; Direction
              </p>
            </div>

            {/* 4-Way Perspective Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-bold no-scrollbar">
              <button
                onClick={() => setBookingFilter('all')}
                className={`px-3 py-1.5 rounded-xl transition ${
                  bookingFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                Tous ({bookings.length})
              </button>
              <button
                onClick={() => setBookingFilter('client')}
                className={`px-3 py-1.5 rounded-xl transition ${
                  bookingFilter === 'client'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                Mes Réservations (Client)
              </button>
              <button
                onClick={() => setBookingFilter('owner')}
                className={`px-3 py-1.5 rounded-xl transition ${
                  bookingFilter === 'owner'
                    ? 'bg-purple-700 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                Visites sur mes Biens (Propriétaire)
              </button>
              <button
                onClick={() => setBookingFilter('commissioner')}
                className={`px-3 py-1.5 rounded-xl transition ${
                  bookingFilter === 'commissioner'
                    ? 'bg-blue-700 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                Missions (Commissionnaire)
              </button>
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/90 shadow-xs space-y-3">
              <Calendar className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-800">Aucun rendez-vous dans cette catégorie</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Consultez les catalogues Immobilier et Automobile pour planifier une visite avec nos commissionnaires certifiés.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredBookings.map(b => {
                const role = b.role_in_booking || (b.customer_id === user.id ? 'client' : b.agent_id === user.id ? 'commissioner' : 'owner');
                const isConfirmed = b.booking_status === 'confirmed';
                const activePayment = getActivePaymentForBooking(b.id);

                return (
                  <div key={b.id} className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-4 text-xs">
                    {/* Header with Title and Perspective Badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          <span className="text-[10px] font-black text-emerald-700 uppercase tracking-wider">
                            {b.booking_type === 'property_visit' ? 'Visite Immobilière' : b.booking_type === 'vehicle_inspection' ? 'Inspection Véhicule' : 'Essai Routier'}
                          </span>
                          {role === 'client' && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              👤 Vous êtes le Client
                            </span>
                          )}
                          {role === 'owner' && (
                            <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10px] font-bold">
                              🏠 Votre Bien (Propriétaire)
                            </span>
                          )}
                          {role === 'commissioner' && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10px] font-bold">
                              🛡️ Votre Mission Agent
                            </span>
                          )}
                        </div>
                        <h4
                          onClick={() => onNavigate(b.listing_type === 'property' ? 'property_detail' : 'vehicle_detail', b.listing_id)}
                          className="font-bold text-slate-900 text-sm line-clamp-1 hover:text-emerald-700 cursor-pointer transition"
                        >
                          {b.listing_title}
                        </h4>
                      </div>

                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0 ${
                        isConfirmed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {isConfirmed ? 'Confirmé' : 'En attente'}
                      </span>
                    </div>

                    {/* 4-Way Relationship Box */}
                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/70 space-y-2 text-slate-700">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-500">Date convenue :</span>
                        <strong className="text-slate-900 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                          {b.scheduled_date} ({b.scheduled_time_slot})
                        </strong>
                      </div>

                      <div className="pt-1 border-t border-slate-200/60 space-y-1 text-[11px]">
                        <p className="flex justify-between">
                          <span className="text-slate-500">Client / Visiteur :</span>
                          <strong className="text-slate-800">{b.customer_name} {isConfirmed && b.customer_phone ? `(${b.customer_phone})` : ''}</strong>
                        </p>
                        <p className="flex justify-between">
                          <span className="text-slate-500">Propriétaire du bien :</span>
                          <strong className="text-slate-800">{b.owner_name || 'Propriétaire certifié LC'} {isConfirmed && b.owner_phone ? `(${b.owner_phone})` : ''}</strong>
                        </p>
                        <p className="flex justify-between">
                          <span className="text-slate-500">Commissionnaire en charge :</span>
                          <strong className="text-emerald-700 font-bold">{b.agent_name || 'Commissionnaire Agréé LC'} {b.agent_phone ? `(${b.agent_phone})` : ''}</strong>
                        </p>
                      </div>
                    </div>

                    {/* Fee & Location Status */}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Frais de visite réglementés :</span>
                      <strong className="text-slate-900 font-black text-sm">{formatPrice(b.fee_amount, b.currency)}</strong>
                    </div>
                    {['pending', 'rescheduled'].includes(b.booking_status) && (
                      <p className={`text-[11px] font-semibold ${
                        b.payment_status === 'confirmed' ? 'text-blue-700' : 'text-amber-700'
                      }`}>
                        {b.payment_status === 'confirmed'
                          ? 'Paiement confirmé — en attente de validation par le commissionnaire ou l’administration'
                          : 'Paiement client en attente'}
                      </p>
                    )}

                    {/* Action Buttons */}
                    <div className="pt-1 flex flex-wrap gap-2">
                      {!isConfirmed && ['pending', 'rescheduled'].includes(b.booking_status) && b.payment_status === 'confirmed' && (isAdmin || b.agent_id === user.id) && (
                        <button
                          onClick={() => handleBookingStatusChange(b.id, 'confirmed')}
                          className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition shadow-2xs flex items-center justify-center gap-1.5"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Valider la visite</span>
                        </button>
                      )}

                      {!isConfirmed && (
                        <button
                          onClick={() => handleBookingStatusChange(b.id, 'cancelled')}
                          className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-600 font-bold text-xs transition border border-slate-200"
                        >
                          Annuler
                        </button>
                      )}

                      {b.customer_id === user.id && b.payment_status !== 'confirmed' && b.booking_status !== 'cancelled' && (
                        <button
                          onClick={() => openPaymentForBooking(b)}
                          className="py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-bold text-xs transition flex items-center gap-1.5 shadow-2xs"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          <span>
                            {activePayment?.proof_urls?.length
                              ? 'Voir ma preuve'
                              : activePayment
                                ? 'Continuer le paiement'
                                : 'Payer maintenant'}
                          </span>
                        </button>
                      )}

                      <button
                        onClick={() => setMapBooking(b)}
                        className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition flex items-center gap-1.5 shadow-2xs"
                      >
                        <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{tr('Carte & Suivi GPS', 'Map & GPS Follow-up', 'Ramani & GPS')}</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveTab('messages');
                          setNewChatModalOpen(true);
                        }}
                        className="py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs transition border border-emerald-200 flex items-center gap-1"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{tr('Chatter sur ce dossier', 'Chat on this booking', 'Chat kuhusu miadi hii')}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB: PAYMENTS & PROOF SCREENSHOTS                        */}
      {/* ======================================================== */}
      {activeTab === 'payments' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                {tr('Paiements & Preuves', 'Payments & Proofs', 'Malipo na Uthibitisho')}
              </h2>
              <p className="text-xs text-slate-500">
                {tr(
                  'Payez vos frais de visite en ligne ou envoyez une capture d’écran de votre paiement pour validation.',
                  'Pay your visit fees online or send a screenshot of your payment for validation.',
                  'Lipa ada ya ziara mtandaoni au tuma picha ya malipo yako kwa uthibitisho.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              <button
                type="button"
                onClick={() => setPaymentGuideOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center gap-2"
              >
                <FileText className="w-4 h-4" />
                <span>{tr('Guide de paiement', 'Payment guide', 'Mwongozo wa malipo')}</span>
              </button>
              <button
                type="button"
                onClick={() => { loadBookings(); loadPayments(); loadFinanceSummary(); }}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${paymentsLoading ? 'animate-spin' : ''}`} />
                <span>{tr('Actualiser', 'Refresh', 'Sasisha')}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                Paiements en cours
              </span>
              <span className="text-2xl font-black text-amber-600">{pendingPayments.length}</span>
              <span className="text-[11px] text-slate-500 block">En attente de confirmation</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                Paiements confirmés
              </span>
              <span className="text-2xl font-black text-emerald-600">
                {payments.filter(payment => payment.status === 'confirmed').length}
              </span>
              <span className="text-[11px] text-slate-500 block">Validés par l’administration</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                Rendez-vous à régler
              </span>
              <span className="text-2xl font-black text-slate-900">{myUnpaidBookings.length}</span>
              <span className="text-[11px] text-slate-500 block">Frais de visite en attente</span>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
            <div>
              <h3 className="font-bold text-slate-900 text-base">Rendez-vous à régler</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Ouvrez un rendez-vous pour payer en ligne ou envoyer une capture d’écran de votre transfert.
              </p>
            </div>

            {myUnpaidBookings.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <p className="font-bold text-slate-800 text-sm">Aucun rendez-vous à régler</p>
                <p className="text-xs text-slate-500">
                  Vos frais de visite sont à jour. Les nouveaux rendez-vous apparaîtront ici.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {myUnpaidBookings.map(b => {
                  const activePayment = getActivePaymentForBooking(b.id);
                  return (
                    <div key={b.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3 text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="space-y-1">
                          <span className="font-bold text-slate-900 text-sm block">{b.listing_title || 'Rendez-vous'}</span>
                          <span className="text-slate-500 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                            {b.scheduled_date} • {b.scheduled_time_slot}
                          </span>
                        </div>
                        <div className="text-left sm:text-right shrink-0">
                          <span className="font-black text-slate-900 text-base block">
                            {formatPrice(b.fee_amount, b.currency)}
                          </span>
                          <span className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            b.payment_status === 'processing'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {b.payment_status}
                          </span>
                        </div>
                      </div>

                      {activePayment ? (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200">
                          <div className="space-y-1 text-[11px]">
                            <div className="flex flex-wrap items-center gap-2 text-slate-600">
                              <span>Paiement actif :</span>
                              <strong className="font-mono text-slate-900 break-all">{activePayment.provider_reference}</strong>
                              <CopyButton
                                text={activePayment.provider_reference}
                                label="Copier"
                                title="Copier la référence de paiement"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-[10px]"
                              />
                            </div>
                            <p className="text-slate-500">
                              {activePayment.proof_urls?.length
                                ? `Preuve envoyée (${activePayment.proof_urls.length} capture(s)) — en attente de validation`
                                : 'Paiement en attente de preuve ou de confirmation en ligne'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openPaymentForBooking(b)}
                            className="shrink-0 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2"
                          >
                            <Wallet className="w-4 h-4" />
                            <span>{activePayment.proof_urls?.length ? 'Voir ma preuve' : 'Continuer le paiement'}</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openPaymentForBooking(b)}
                          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2"
                        >
                          <Wallet className="w-4 h-4" />
                          <span>Payer maintenant {formatPrice(b.fee_amount, b.currency)}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
            <div>
              <h3 className="font-bold text-slate-900 text-base">Historique de mes paiements</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Références, statuts et captures d’écran envoyées à l’administration.
              </p>
            </div>

            {paymentsLoading && sortedPayments.length === 0 ? (
              <div className="py-8 flex items-center justify-center gap-2 text-slate-500 text-xs">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Chargement des paiements...</span>
              </div>
            ) : sortedPayments.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                Aucun paiement enregistré pour le moment.
              </div>
            ) : (
              <div className="space-y-3">
                {sortedPayments.map(p => {
                  const booking = bookings.find(item => item.id === p.booking_id);
                  const canManage = ['pending', 'processing'].includes(p.status);
                  return (
                    <div key={p.id} className="p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="space-y-1">
                          <span className="font-bold text-slate-900 text-sm block">
                            {booking?.listing_title || 'Paiement de frais'}
                          </span>
                          <span className="text-slate-500 flex flex-wrap items-center gap-1.5">
                            {booking?.scheduled_date ? `${booking.scheduled_date} • ` : ''}
                            {PAYMENT_METHOD_LABELS[p.payment_method] || p.payment_method}
                            {p.provider_reference && (
                              <>
                                <span>• Réf.</span>
                                <strong className="font-mono text-slate-700 break-all">{p.provider_reference}</strong>
                                <CopyButton
                                  text={p.provider_reference}
                                  label="Copier"
                                  title="Copier la référence de paiement"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-[10px]"
                                />
                              </>
                            )}
                          </span>
                        </div>
                        <div className="text-left sm:text-right shrink-0">
                          <span className="font-black text-slate-900 block">{formatPrice(p.amount, p.currency)}</span>
                          <span className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            p.status === 'confirmed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ['pending', 'processing'].includes(p.status)
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-800'
                          }`}>
                            {p.status}
                          </span>
                        </div>
                      </div>

                      {p.proof_urls && p.proof_urls.length > 0 && (
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1.5">
                            Capture(s) de preuve envoyée(s)
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {p.proof_urls.map((url, index) => (
                              <a
                                key={`${p.id}-proof-${index}`}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-20 h-16 rounded-lg overflow-hidden border border-slate-200 block"
                              >
                                <img src={url} alt={`Preuve ${index + 1}`} className="w-full h-full object-cover" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {canManage && (
                        <button
                          type="button"
                          onClick={() => openPaymentForExisting(p)}
                          className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2"
                        >
                          <Wallet className="w-4 h-4" />
                          <span>Gérer ce paiement / envoyer une preuve</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: OFFERS & NEGOTIATIONS (4-Way Connected)          */}
      {/* ======================================================== */}
      {activeTab === 'offers' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Offres d'Achat & Négociations Transparentes
              </h2>
              <p className="text-xs text-slate-500">
                Chaque offre est transmise simultanément au propriétaire et au commissionnaire pour garantir l'équité.
              </p>
            </div>

            {/* 4-Way Perspective Filter */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-bold no-scrollbar">
              <button
                onClick={() => setOfferFilter('all')}
                className={`px-3 py-1.5 rounded-xl transition ${
                  offerFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                Toutes ({offers.length})
              </button>
              <button
                onClick={() => setOfferFilter('buyer')}
                className={`px-3 py-1.5 rounded-xl transition ${
                  offerFilter === 'buyer'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                Mes Offres (Acheteur)
              </button>
              <button
                onClick={() => setOfferFilter('seller')}
                className={`px-3 py-1.5 rounded-xl transition ${
                  offerFilter === 'seller'
                    ? 'bg-purple-700 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                Offres Reçues (Propriétaire)
              </button>
              <button
                onClick={() => setOfferFilter('commissioner')}
                className={`px-3 py-1.5 rounded-xl transition ${
                  offerFilter === 'commissioner'
                    ? 'bg-blue-700 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                Négociations Suivies (Agent)
              </button>
            </div>
          </div>

          {filteredOffers.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/90 shadow-xs space-y-3">
              <DollarSign className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-800">Aucune offre active dans ce filtre</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Soumettez des propositions d'achat depuis la fiche détaillée de n'importe quel bien immobilier ou véhicule.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredOffers.map(o => {
                const isBuyer = o.buyer_id === user.id || o.role_in_offer === 'buyer';
                const isSellerSide =
                  o.seller_id === user.id ||
                  o.agent_id === user.id ||
                  o.role_in_offer === 'seller' ||
                  o.role_in_offer === 'commissioner';
                const isPending = o.status === 'pending';
                const initiatedBy = o.initiated_by || 'buyer';
                const canRespondAsSellerSide = isPending && initiatedBy === 'buyer' && isSellerSide;
                const canRespondAsBuyer = isPending && initiatedBy !== 'buyer' && isBuyer;

                return (
                  <div key={o.id} className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-4 text-xs">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          {o.role_in_offer === 'buyer' && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              {initiatedBy === 'buyer'
                                ? '💼 Votre Proposition (Acheteur)'
                                : initiatedBy === 'seller'
                                  ? '🏠 Proposition du propriétaire'
                                  : '🛡️ Proposition du commissionnaire'}
                            </span>
                          )}
                          {o.role_in_offer === 'seller' && (
                            <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10px] font-bold">
                              {initiatedBy === 'seller'
                                ? '🏠 Votre Proposition (Propriétaire)'
                                : initiatedBy === 'agent'
                                  ? '🛡️ Proposition du commissionnaire'
                                  : '🏠 Offre sur Votre Bien (Propriétaire)'}
                            </span>
                          )}
                          {o.role_in_offer === 'commissioner' && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10px] font-bold">
                              {initiatedBy === 'agent'
                                ? '🛡️ Votre Proposition (Commissionnaire)'
                                : initiatedBy === 'seller'
                                  ? '🏠 Proposition du propriétaire'
                                  : '🛡️ Dossier Suivi (Commissionnaire)'}
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm line-clamp-1">{o.listing_title}</h4>
                      </div>

                      <span className={`px-2.5 py-1 rounded-full font-black text-[10px] uppercase tracking-wider shrink-0 ${
                        o.status === 'accepted'
                          ? 'bg-emerald-100 text-emerald-800'
                          : o.status === 'rejected'
                          ? 'bg-red-100 text-red-800'
                          : o.status === 'countered'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {o.status === 'accepted' ? 'Acceptée' : o.status === 'rejected' ? 'Refusée' : o.status === 'countered' ? 'Contre-offre' : 'En examen'}
                      </span>
                    </div>

                    {/* Financial Amount Banner */}
                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/70 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Montant Proposé</span>
                        <span className="text-base font-black text-emerald-700">{formatPrice(o.offer_amount, o.currency)}</span>
                      </div>
                      {o.counter_amount && (
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 font-bold uppercase block">Contre-proposition</span>
                          <span className="text-base font-black text-blue-700">{formatPrice(o.counter_amount, o.currency)}</span>
                        </div>
                      )}
                    </div>

                    {/* 4-Way Relationship Box */}
                    <div className="bg-slate-50/70 p-3 rounded-2xl space-y-1 text-[11px] text-slate-600">
                      <p className="flex justify-between">
                        <span>Acheteur / Demandeur :</span>
                        <strong className="text-slate-800">{o.buyer_name}</strong>
                      </p>
                      <p className="flex justify-between">
                        <span>Propriétaire :</span>
                        <strong className="text-slate-800">{o.seller_name || 'Propriétaire certifié LC'}</strong>
                      </p>
                      <p className="flex justify-between">
                        <span>Commissionnaire référent :</span>
                        <strong className="text-emerald-700 font-bold">{o.agent_name || 'Commissionnaire Agréé LC'}</strong>
                      </p>
                      {o.notes && (
                        <p className="pt-1 text-slate-500 italic border-t border-slate-200/50">
                          « {o.notes} »
                        </p>
                      )}
                    </div>

                    {/* Seller/commissionnaire response to a buyer offer */}
                    {canRespondAsSellerSide && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          onClick={() => handleOfferStatusChange(o.id, 'accepted')}
                          className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs transition shadow-2xs"
                        >
                          Accepter l'offre
                        </button>
                        <button
                          onClick={() => handleOpenCounterModal(o)}
                          className="py-2 px-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold text-xs transition"
                        >
                          Contre-proposition
                        </button>
                        <button
                          onClick={() => handleOfferStatusChange(o.id, 'rejected')}
                          className="py-2 px-3 bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-600 rounded-xl font-bold text-xs transition border border-slate-200"
                        >
                          Décliner
                        </button>
                      </div>
                    )}

                    {/* Buyer response to a seller/commissionnaire proposal */}
                    {canRespondAsBuyer && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          onClick={() => handleOfferStatusChange(o.id, 'accepted')}
                          className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs transition shadow-2xs"
                        >
                          Accepter la proposition
                        </button>
                        <button
                          onClick={() => handleOfferStatusChange(o.id, 'rejected')}
                          className="py-2 px-3 bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-600 rounded-xl font-bold text-xs transition border border-slate-200"
                        >
                          Décliner
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: FULL-SCREEN MESSAGING & CHAT + NAV SIDEBAR        */}
      {/* ======================================================== */}
      {activeTab === 'messages' && (
        <div className="fixed inset-x-0 top-16 bottom-16 lg:bottom-0 z-30 bg-white flex overflow-hidden border-t border-slate-200">
          
          {/* Left Navigation Sidebar: All Conversations */}
          <aside className={`w-full lg:w-96 border-r border-slate-200 flex flex-col h-full min-h-0 bg-white shrink-0 ${
            mobileChatView === 'thread' ? 'hidden lg:flex' : 'flex'
          }`}>
            <div className="p-3.5 sm:p-4 border-b border-slate-100 space-y-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    onClick={() => setActiveTab('bookings')}
                    className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition shrink-0"
                    title="Retour à mon espace"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <h3 className="font-black text-slate-900 text-sm sm:text-base truncate">{tr('Discussions', 'Chats', 'Mazungumzo')}</h3>
                  <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full shrink-0">
                    {conversations.length}
                  </span>
                </div>
                <button
                  onClick={() => {
                    setChatError(null);
                    setNewChatModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-2xs transition flex items-center gap-1.5 shrink-0"
                  title={tr('Démarrer une nouvelle discussion', 'Start new chat', 'Anza mazungumzo mapya')}
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{tr('Nouveau', 'New', 'Mpya')}</span>
                </button>
              </div>

              {/* Admin Scope Switcher: Own vs All Users */}
              {isAdmin && (
                <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200/80 text-[11px] font-bold">
                  <button
                    onClick={() => setChatScope('all')}
                    className={`flex-1 py-1.5 rounded-lg transition ${
                      chatScope === 'all' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tr('Toutes les discussions (Admin)', 'All Chats (Admin)', 'Mazungumzo Yote (Admin)')}
                  </button>
                  <button
                    onClick={() => setChatScope('mine')}
                    className={`flex-1 py-1.5 rounded-lg transition ${
                      chatScope === 'mine' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tr('Mes échanges', 'My Chats', 'Yangu')}
                  </button>
                </div>
              )}

              {/* Search filter */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={chatSearch}
                  onChange={e => setChatSearch(e.target.value)}
                  placeholder={tr('Rechercher utilisateur, dossier, ville...', 'Search user, listing, city...', 'Tafuta mtumiaji, tangazo, mji...')}
                  className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs focus:outline-none focus:border-emerald-600 text-slate-800"
                />
              </div>
            </div>

            {/* Conversation Items */}
            <div className="overflow-y-auto flex-1 min-h-0 p-2.5 space-y-1.5">
              {(() => {
                const q = chatSearch.trim().toLowerCase();
                const filteredConvs = q
                  ? conversations.filter(c => {
                      const p1Name = c.participant1_name || '';
                      const p2Name = c.participant2_name || '';
                      return (
                        p1Name.toLowerCase().includes(q) ||
                        p2Name.toLowerCase().includes(q) ||
                        (c.participant1_details?.phone || '').toLowerCase().includes(q) ||
                        (c.participant2_details?.phone || '').toLowerCase().includes(q) ||
                        (c.participant1_details?.email || '').toLowerCase().includes(q) ||
                        (c.participant2_details?.email || '').toLowerCase().includes(q) ||
                        (c.listing_title || '').toLowerCase().includes(q) ||
                        (c.last_message || '').toLowerCase().includes(q)
                      );
                    })
                  : conversations;

                if (filteredConvs.length === 0) {
                  return (
                    <div className="p-8 text-center text-slate-400 space-y-2">
                      <MessageSquare className="w-10 h-10 text-slate-200 mx-auto" />
                      <p className="text-xs font-bold text-slate-700">
                        {q ? 'Aucun résultat pour cette recherche' : 'Aucune discussion en cours'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Contactez un propriétaire ou un commissionnaire agréé pour démarrer un échange direct.
                      </p>
                      {!q && (
                        <button
                          onClick={() => {
                            setChatError(null);
                            setNewChatModalOpen(true);
                          }}
                          className="mt-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                        >
                          Nouveau contact
                        </button>
                      )}
                    </div>
                  );
                }

                return filteredConvs.map(c => {
                  const isSelected = activeConvId === c.id;
                  const isParticipant = c.participant1_id === user.id || c.participant2_id === user.id;
                  const displayTitle = isParticipant
                    ? (c.participant1_id === user.id ? c.participant2_name : c.participant1_name) || 'Utilisateur'
                    : `${c.participant1_name || 'Utilisateur'} ↔ ${c.participant2_name || 'Utilisateur'}`;
                  const unread = isParticipant ? (c.unread_count || 0) : 0;

                  return (
                    <div
                      key={c.id}
                      onClick={() => {
                        setActiveConvId(c.id);
                        setMobileChatView('thread');
                        setChatError(null);
                      }}
                      className={`p-3 rounded-2xl cursor-pointer transition flex items-start gap-3 ${
                        isSelected
                          ? 'bg-emerald-50/90 border border-emerald-300 shadow-2xs'
                          : unread > 0
                          ? 'bg-emerald-50/40 hover:bg-slate-50 border border-emerald-200/70'
                          : 'hover:bg-slate-50 border border-transparent'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <UserAvatar
                          name={displayTitle}
                          avatarUrl={isParticipant ? c.other_party_avatar_url : c.participant1_avatar_url}
                          className="w-10 h-10 rounded-xl"
                          textClassName="text-sm"
                        />
                        {isParticipant && formatPresence(c.other_party_last_seen, c.other_party_is_online, language).isOnline && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" title="En ligne" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex justify-between items-center gap-2">
                          <span className="font-black text-xs sm:text-sm text-slate-900 truncate">
                            {displayTitle}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium shrink-0">
                            {new Date(c.last_message_at || c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        {!isParticipant ? (
                          <span className="text-[10px] text-amber-700 font-bold block truncate">
                            Audit Admin • {c.total_messages || 0} messages
                          </span>
                        ) : (
                          <div className="flex items-center gap-1.5 text-[10px] truncate">
                            {(() => {
                              const pres = formatPresence(c.other_party_last_seen, c.other_party_is_online, language);
                              return (
                                <span className={`font-semibold ${pres.isOnline ? 'text-emerald-600' : 'text-slate-400'}`}>
                                  {pres.label}
                                </span>
                              );
                            })()}
                            {c.other_party_role && (
                              <span className="text-slate-400 truncate">• {c.other_party_role}</span>
                            )}
                          </div>
                        )}

                        {c.listing_title && (
                          <span className="text-[10px] text-emerald-800 font-bold block truncate">
                            {c.listing_title}
                          </span>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <p className={`text-xs truncate leading-relaxed ${unread > 0 ? 'font-bold text-slate-800' : 'text-slate-500'}`}>
                            {c.last_message || 'Nouvelle discussion'}
                          </p>
                          {unread > 0 && (
                            <span className="px-1.5 py-0.5 min-w-[18px] text-center rounded-full bg-emerald-600 text-white text-[10px] font-black shrink-0">
                              {unread > 9 ? '9+' : unread}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </aside>

          {/* Right Main Chat Area (Full Height + Fixed Send Bar at Bottom) */}
          <section className={`flex-1 flex flex-col h-full min-h-0 min-w-0 bg-slate-50/70 ${
            mobileChatView === 'list' ? 'hidden lg:flex' : 'flex'
          }`}>
            {activeConvId && activeConv ? (
              (() => {
                const isParticipant = activeConv.participant1_id === user.id || activeConv.participant2_id === user.id;
                const headerTitle = isParticipant
                  ? otherPartyName
                  : `${activeConv.participant1_name || 'Utilisateur'} ↔ ${activeConv.participant2_name || 'Utilisateur'}`;

                return (
                  <>
                    {/* 1. Fixed Top Chat Header */}
                    <div className="p-3 sm:p-4 bg-white border-b border-slate-200/90 space-y-2 shrink-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                          <button
                            onClick={() => setMobileChatView('list')}
                            className="lg:hidden px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1 transition shrink-0"
                            title="Retour à la liste"
                          >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Liste</span>
                          </button>

                          <UserAvatar
                            name={headerTitle}
                            avatarUrl={isParticipant ? activeConv.other_party_avatar_url : activeConv.participant1_avatar_url}
                            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl shadow-xs"
                            textClassName="text-sm"
                          />

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-black text-xs sm:text-sm text-slate-900 truncate">{headerTitle}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                                isParticipant ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                              }`}>
                                {isParticipant ? (activeConv.other_party_role || 'Échange Direct') : 'Supervision Admin'}
                              </span>
                              {isParticipant && (() => {
                                const pres = formatPresence(activeConv.other_party_last_seen, activeConv.other_party_is_online, language);
                                return (
                                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                                    pres.isOnline ? 'text-emerald-600' : 'text-slate-400'
                                  }`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${pres.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                                    {pres.label}
                                  </span>
                                );
                              })()}
                            </div>
                            {activeConv.listing_title && (
                              <span className="text-[11px] text-emerald-700 font-semibold block truncate max-w-[220px] sm:max-w-lg">
                                Dossier : {activeConv.listing_title}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="items-center gap-1.5 text-slate-400 text-[10px] font-medium hidden sm:flex shrink-0">
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                          <span>Surveillance Admin Active</span>
                        </div>
                      </div>

                      {/* Admin Participant Details Card */}
                      {isAdmin && (activeConv.participant1_details || activeConv.participant2_details) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          {[activeConv.participant1_details, activeConv.participant2_details].map((p, idx) => {
                            if (!p) return null;
                            const pres = formatPresence(p.last_seen_at, p.is_online, language);
                            return (
                              <div key={p.id || idx} className="bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-[11px] flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <UserAvatar
                                    name={p.full_name}
                                    avatarUrl={p.avatar_url}
                                    className="w-8 h-8 rounded-lg"
                                    textClassName="text-[11px]"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-900 truncate">
                                      {p.full_name} <span className="text-emerald-700 font-semibold">({p.roles?.join(', ')})</span>
                                    </p>
                                    <p className="text-slate-500 truncate">
                                      {p.phone || 'N/A'} • {p.email || 'N/A'} • {p.city || 'RDC'}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex flex-col items-end gap-1 shrink-0">
                                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${pres.isOnline ? 'text-emerald-600' : 'text-slate-400'}`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${pres.isOnline ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                    {pres.label}
                                  </span>
                                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                    p.kyc_status === 'verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                                  }`}>
                                    {p.kyc_status === 'verified' ? 'Vérifié' : p.kyc_status || 'Standard'}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Fintech Liaison Header: Shows linked reservation or offer status */}
                      {(linkedBooking || linkedOffer) && (
                        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-2.5 flex items-center justify-between text-xs gap-2 flex-wrap">
                          <div className="flex items-center gap-3 flex-wrap">
                            {linkedBooking && (
                              <span className="flex items-center gap-1 font-bold text-emerald-800">
                                <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                                Visite : {linkedBooking.scheduled_date} ({linkedBooking.booking_status})
                              </span>
                            )}
                            {linkedOffer && (
                              <span className="flex items-center gap-1 font-bold text-blue-800">
                                <DollarSign className="w-3.5 h-3.5 text-blue-600" />
                                Offre : {formatPrice(linkedOffer.offer_amount, linkedOffer.currency)} ({linkedOffer.status})
                              </span>
                            )}
                          </div>

                          <button
                            onClick={() => linkedBooking ? setActiveTab('bookings') : setActiveTab('offers')}
                            className="text-[10px] font-bold text-emerald-700 hover:underline"
                          >
                            Consulter dossier &rarr;
                          </button>
                        </div>
                      )}
                    </div>

                    {/* 2. Scrollable Messages Stream */}
                    <div className="p-3 sm:p-5 flex-1 min-h-0 overflow-y-auto space-y-3">
                      {activeMessages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs space-y-1">
                          <MessageSquare className="w-8 h-8 text-slate-200" />
                          <p>Aucun message dans cette conversation. Écrivez le premier message !</p>
                        </div>
                      ) : (
                        activeMessages.map(m => {
                          const isMe = m.sender_id === user.id;
                          const alignRight = isParticipant ? isMe : m.sender_id === activeConv.participant2_id;

                          return (
                            <div
                              key={m.id}
                              className={`flex flex-col ${alignRight ? 'items-end' : 'items-start'}`}
                            >
                              {!isParticipant && (
                                <span className="text-[10px] font-bold text-slate-600 mb-0.5 px-1">
                                  {m.sender_name || 'Utilisateur'}
                                </span>
                              )}

                              <div
                                className={`p-3 sm:p-3.5 rounded-2xl max-w-[85%] sm:max-w-lg text-xs sm:text-sm ${
                                  alignRight
                                    ? 'bg-emerald-600 text-white rounded-br-xs shadow-xs'
                                    : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-xs'
                                }`}
                              >
                                {m.message_type === 'offer' && (
                                  <span className={`inline-flex items-center gap-1 mb-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                    alignRight ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                                  }`}>
                                    <DollarSign className="w-3 h-3" />
                                    Offre officielle
                                  </span>
                                )}
                                <p className="leading-relaxed whitespace-pre-wrap break-words">{m.message_text}</p>
                              </div>

                              <div className="flex items-center gap-1 text-[9px] text-slate-400 mt-1 px-1 font-medium">
                                <span>
                                  {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                {isMe && (
                                  m.is_read ? (
                                    <span title="Lu"><CheckCheck className="w-3 h-3 text-emerald-600" /></span>
                                  ) : (
                                    <span title="Envoyé"><Check className="w-3 h-3 text-slate-400" /></span>
                                  )
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                      <div ref={messagesEndRef} />
                    </div>

                    {/* 3. Anti-Bypass Security Warning Alert */}
                    {chatError && (
                      <div className="mx-3 my-1.5 p-2.5 sm:p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2 shadow-xs shrink-0">
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <p className="font-bold text-[11px]">Règle de sécurité Les Commissionaires</p>
                          <p className="text-[11px] leading-tight">{chatError}</p>
                        </div>
                        <button onClick={() => setChatError(null)} className="text-red-400 hover:text-red-700">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {/* Real-time typing phone detector alert */}
                    {containsPhoneNumber(messageInput) && !chatError && (
                      <div className="mx-3 my-1 p-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-center gap-2 shrink-0">
                        <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>L'échange de numéros de téléphone est restreint pour garantir la sécurité et les commissions officielles.</span>
                      </div>
                    )}

                    {/* 4. Fixed Bottom Send Bar */}
                    {isParticipant ? (
                      <div className="p-2.5 sm:p-3.5 bg-white border-t border-slate-200 shrink-0 space-y-2">
                        {activeConv.can_propose_price && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] sm:text-[11px] text-slate-500 font-semibold flex items-center gap-1.5">
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span className="hidden sm:inline">
                                  Négociez le prix via une offre officielle — aucun numéro à partager.
                                </span>
                                <span className="sm:hidden">Prix via offre officielle</span>
                              </span>
                              <button
                                type="button"
                                onClick={toggleChatOfferComposer}
                                className="shrink-0 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-bold text-[11px] flex items-center gap-1.5"
                              >
                                <DollarSign className="w-3.5 h-3.5" />
                                <span>
                                  {chatOfferComposerOpen
                                    ? tr('Fermer', 'Close', 'Funga')
                                    : tr('Proposer un prix', 'Propose a price', 'Pendekeza bei')}
                                </span>
                              </button>
                            </div>

                            {chatOfferComposerOpen && (
                              <form onSubmit={handleChatOfferSubmit} className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                                {chatOfferListings.length > 1 ? (
                                  <div>
                                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500 block mb-1">
                                      Annonce concernée
                                    </label>
                                    <select
                                      value={chatOfferListingKey}
                                      onChange={e => setChatOfferListingKey(e.target.value)}
                                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-600"
                                    >
                                      {chatOfferListings.map(listing => {
                                        const key = `${listing.listing_type}:${listing.listing_id}`;
                                        return (
                                          <option key={key} value={key}>
                                            {listing.listing_type === 'property' ? 'Bien' : 'Véhicule'} — {listing.title} — {formatPrice(listing.price, listing.currency)}
                                          </option>
                                        );
                                      })}
                                    </select>
                                  </div>
                                ) : selectedChatOfferListing ? (
                                  <div className="flex items-center justify-between gap-2 text-[11px]">
                                    <span className="font-bold text-slate-700">
                                      {selectedChatOfferListing.listing_type === 'property' ? 'Bien' : 'Véhicule'} : {selectedChatOfferListing.title}
                                    </span>
                                    <span className="text-slate-500 shrink-0">
                                      {formatPrice(selectedChatOfferListing.price, selectedChatOfferListing.currency)}
                                    </span>
                                  </div>
                                ) : null}
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <label className="font-bold text-slate-700">
                                    Montant de votre offre ({selectedChatOfferListing?.currency || 'USD'})
                                  </label>
                                  {selectedChatOfferListing && (
                                    <span className="text-slate-500">
                                      Prix demandé : {formatPrice(selectedChatOfferListing.price, selectedChatOfferListing.currency)}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-col sm:flex-row gap-2">
                                  <input
                                    type="number"
                                    min="1"
                                    step="0.01"
                                    value={chatOfferAmount}
                                    onChange={e => setChatOfferAmount(e.target.value)}
                                    placeholder="Ex: 15000"
                                    required
                                    className="flex-1 min-w-0 px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-emerald-600"
                                  />
                                  <button
                                    type="submit"
                                    disabled={chatOfferSending || !chatOfferAmount}
                                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                                  >
                                    <DollarSign className="w-4 h-4" />
                                    <span>{chatOfferSending ? 'Envoi...' : 'Envoyer l’offre'}</span>
                                  </button>
                                </div>
                                <p className="text-[10px] text-slate-500">
                                  Cette action crée une proposition officielle enregistrée dans l’onglet Offres.
                                </p>
                              </form>
                            )}

                            {chatOfferFeedback && (
                              <div className={`p-2.5 rounded-xl text-[11px] font-semibold border ${
                                chatOfferFeedback.ok
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : 'bg-red-50 border-red-200 text-red-700'
                              }`}>
                                {chatOfferFeedback.text}
                              </div>
                            )}
                          </div>
                        )}

                        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={messageInput}
                            onChange={e => {
                              setMessageInput(e.target.value);
                              if (chatError) setChatError(null);
                            }}
                            placeholder={tr('Écrivez librement (sans numéro de téléphone)...', 'Type freely (no phone numbers)...', 'Andika kwa uhuru (bila nambari ya simu)...')}
                            className="flex-1 min-w-0 px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm focus:outline-none focus:border-emerald-600 text-slate-900"
                          />
                          <button
                            type="submit"
                            disabled={!messageInput.trim() || containsPhoneNumber(messageInput) || sendingMessage}
                            className="px-4 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 text-white rounded-2xl transition shadow-xs shrink-0 flex items-center gap-1.5 font-bold text-xs sm:text-sm"
                            title={tr('Envoyer', 'Send', 'Tuma')}
                          >
                            <Send className="w-4 h-4" />
                            <span className="hidden sm:inline">{tr('Envoyer', 'Send', 'Tuma')}</span>
                          </button>
                        </form>
                      </div>
                    ) : (
                      <div className="p-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
                        <div className="flex items-center gap-2 text-slate-600 font-semibold">
                          <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>Mode Supervision Admin (audit complet entre utilisateurs)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setSelectedRecipientId(activeConv.participant1_id);
                              setChatError(null);
                              setNewChatModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] transition"
                          >
                            Écrire à {activeConv.participant1_name?.split(' ')[0]}
                          </button>
                          <button
                            onClick={() => {
                              setSelectedRecipientId(activeConv.participant2_id);
                              setChatError(null);
                              setNewChatModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition"
                          >
                            Écrire à {activeConv.participant2_name?.split(' ')[0]}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()
            ) : (
              <div className="p-8 sm:p-12 text-center text-slate-400 flex flex-col items-center justify-center h-full space-y-3">
                <MessageSquare className="w-12 h-12 text-slate-200" />
                <p className="text-sm font-bold text-slate-700">Sélectionnez une discussion</p>
                <p className="text-xs text-slate-400 max-w-sm">
                  Choisissez une conversation dans la barre latérale ou démarrez un nouvel échange direct.
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 4: MY LISTINGS (Immobilier & Automobile)             */}
      {/* ======================================================== */}
      {activeTab === 'listings' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Mes Annonces Immobilières & Automobiles</h2>
            <button
              onClick={() => onNavigate('publish')}
              className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-500"
            >
              + Déposer une annonce
            </button>
          </div>

          <div className="space-y-4">
            <h3 className="font-bold text-slate-800 text-sm">Biens Immobiliers ({myProperties.length})</h3>
            {myProperties.length === 0 ? (
              <p className="text-xs text-slate-400 italic">Aucune annonce immobilière publiée.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myProperties.map(p => (
                  <div key={p.id} className="bg-white p-4 rounded-2xl border border-slate-200 flex gap-4">
                    <img src={p.images[0]} alt="" className="w-24 h-20 rounded-xl object-cover shrink-0" />
                    <div className="flex-1 text-xs space-y-1">
                      <span className="font-bold text-slate-900 block truncate">{p.title}</span>
                      <p className="text-emerald-700 font-bold">{formatPrice(p.price, p.currency)}</p>
                      <p className="text-slate-400">{p.views_count} vues • Statut : <strong className="text-slate-700 uppercase">{p.status}</strong></p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <h3 className="font-bold text-slate-800 text-sm pt-4">Véhicules ({myVehicles.length})</h3>
            {myVehicles.length === 0 ? (
              <p className="text-xs text-slate-400 italic">Aucun véhicule publié.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myVehicles.map(v => (
                  <div key={v.id} className="bg-white p-4 rounded-2xl border border-slate-200 flex gap-4">
                    <img src={v.images[0]} alt="" className="w-24 h-20 rounded-xl object-cover shrink-0" />
                    <div className="flex-1 text-xs space-y-1">
                      <span className="font-bold text-slate-900 block truncate">{v.title}</span>
                      <p className="text-emerald-700 font-bold">{formatPrice(v.price, v.currency)}</p>
                      <p className="text-slate-400">{v.views_count} vues • Statut : <strong className="text-slate-700 uppercase">{v.status}</strong></p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 5: NOTIFICATIONS CENTER                              */}
      {/* ======================================================== */}
      {activeTab === 'notifications' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Centre de Notifications</h2>
            {notificationsList.length > 0 && (
              <button
                onClick={handleMarkAllNotificationsRead}
                className="text-xs text-emerald-700 font-bold hover:underline"
              >
                Tout marquer comme lu
              </button>
            )}
          </div>

          {notificationsList.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/90 shadow-xs space-y-2">
              <Bell className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-800">Aucune notification</p>
              <p className="text-xs text-slate-400">Vos alertes de visites, offres et messages apparaîtront ici.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {notificationsList.map(n => (
                <div
                  key={n.id}
                  className={`p-4 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    n.is_read
                      ? 'bg-white border-slate-200/80'
                      : 'bg-emerald-50/50 border-emerald-200 shadow-2xs'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div className="space-y-0.5">
                      <h4 className="font-bold text-xs sm:text-sm text-slate-900">{n.title}</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                      <span className="text-[10px] text-slate-400 font-medium">{new Date(n.created_at).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {!n.is_read && (
                      <button
                        onClick={() => handleMarkNotificationRead(n.id)}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                      >
                        Marquer lu
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteNotification(n.id)}
                      className="p-1.5 text-slate-400 hover:text-red-500 transition"
                      title="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 6: FAVORITES                                         */}
      {/* ======================================================== */}
      {activeTab === 'favorites' && (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-slate-900">Mes Biens et Véhicules Favoris</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {favoritesProps.map(p => (
              <div
                key={p.id}
                onClick={() => onNavigate('property_detail', p.id)}
                className="bg-white rounded-2xl overflow-hidden border border-slate-200 cursor-pointer p-4 space-y-2 hover:shadow-md transition"
              >
                <img src={p.images[0]} alt="" className="w-full h-40 object-cover rounded-xl" />
                <h4 className="font-bold text-sm text-slate-900 truncate">{p.title}</h4>
                <p className="text-emerald-700 font-black">{formatPrice(p.price, p.currency)}</p>
              </div>
            ))}
            {favoritesVehs.map(v => (
              <div
                key={v.id}
                onClick={() => onNavigate('vehicle_detail', v.id)}
                className="bg-white rounded-2xl overflow-hidden border border-slate-200 cursor-pointer p-4 space-y-2 hover:shadow-md transition"
              >
                <img src={v.images[0]} alt="" className="w-full h-40 object-cover rounded-xl" />
                <h4 className="font-bold text-sm text-slate-900 truncate">{v.title}</h4>
                <p className="text-emerald-700 font-black">{formatPrice(v.price, v.currency)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 7: COMMISSIONS AGENT                                 */}
      {/* ======================================================== */}
      {isAgent && activeTab === 'commissions' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-emerald-900 text-white p-6 rounded-3xl space-y-2">
              <span className="text-xs uppercase font-bold text-emerald-400">Total Commissions Acquises</span>
              <h3 className="text-3xl font-black">
                {formatPrice(commissionSummary?.total_earned || 0, 'USD')}
              </h3>
              <p className="text-xs text-emerald-300">Uniquement sur dossiers payés et validés</p>
            </div>

            <div className="bg-teal-900 text-white p-6 rounded-3xl space-y-2">
              <span className="text-xs uppercase font-bold text-teal-300">Commissions Déjà Versées</span>
              <h3 className="text-3xl font-black">
                {formatPrice(commissionSummary?.total_paid || 0, 'USD')}
              </h3>
              <p className="text-xs text-teal-200">Montants effectivement réglés par l’agence</p>
            </div>

            <div className="bg-slate-900 text-white p-6 rounded-3xl space-y-2">
              <span className="text-xs uppercase font-bold text-amber-400">Commissions en Attente de Versement</span>
              <h3 className="text-3xl font-black">
                {formatPrice(commissionSummary?.total_pending || 0, 'USD')}
              </h3>
              <p className="text-xs text-slate-400">Rémunérations validées en attente de paiement</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-900 text-base">Relevé des commissions d'agent</h3>
            <div className="space-y-3">
              {commissions.map(c => (
                <div key={c.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex justify-between items-center text-xs">
                  <div>
                    <span className="font-bold text-slate-900 block">{c.notes || 'Commission transaction'}</span>
                    <span className="text-slate-400">{new Date(c.created_at).toLocaleDateString()}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-black text-emerald-700 text-sm block">
                      +{formatPrice(c.agent_amount, c.currency)}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-slate-500">{c.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 8: KYC VERIFICATION                                  */}
      {/* ======================================================== */}
      {activeTab === 'kyc' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 max-w-2xl">
          <div>
            <h3 className="font-bold text-slate-900 text-lg">Vérification d'Identité & Badge LC Vérifié</h3>
            <p className="text-xs text-slate-500">
              Pour inspirer une confiance maximale aux acheteurs et locataires, téléversez une pièce d'identité officielle ou un titre de propriété.
            </p>
          </div>

          {user.kyc_status === 'verified' ? (
            <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 space-y-2 text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h4 className="font-bold text-base">Compte Certifié LC Vérifié</h4>
              <p className="text-xs text-emerald-700 max-w-md mx-auto">
                Vos pièces justificatives ont été validées par l'administration Cross Pixel. Vos annonces affichent désormais le macaron officiel LC Vérifié.
              </p>
            </div>
          ) : (
            <form
              onSubmit={e => {
                e.preventDefault();
                setKycSuccess(true);
              }}
              className="space-y-4 text-xs sm:text-sm"
            >
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Type de document</label>
                <select
                  value={kycDocType}
                  onChange={e => setKycDocType(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <option value="Carte d’électeur / Passeport RDC">Carte d’électeur / Passeport RDC</option>
                  <option value="Certificat d'Enregistrement Foncier">Certificat d'Enregistrement Foncier (Titre de propriété)</option>
                  <option value="Volet Jaune / Carte Rose Véhicule">Volet Jaune / Carte Rose Véhicule</option>
                  <option value="Agrément Commissionnaire">Agrément Professionnel Commissionnaire</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Lien vers le document numérisé</label>
                <input
                  type="url"
                  value={kycUrl}
                  onChange={e => setKycUrl(e.target.value)}
                  placeholder="https://... ou photo scannée"
                  required
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              {kycSuccess && (
                <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl text-xs font-semibold">
                  Document transmis avec succès. Examen par nos modérateurs sous 24h.
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs sm:text-sm shadow-md"
              >
                Soumettre pour Certification
              </button>
            </form>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: NOUVELLE DISCUSSION (Contacts Agréés)             */}
      {/* ======================================================== */}
      {newChatModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col">
            <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-black text-slate-900 text-base sm:text-lg">Nouvelle Discussion Directe</h3>
                <p className="text-xs text-emerald-700 font-semibold">Échangez en toute liberté avec les acteurs certifiés</p>
              </div>
              <button
                onClick={() => {
                  setNewChatModalOpen(false);
                  setChatError(null);
                }}
                className="p-1 rounded-full hover:bg-slate-200 text-slate-500 hover:text-slate-900 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleStartNewChat} className="p-5 space-y-4 text-xs sm:text-sm">
              {chatError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="flex-1">{chatError}</span>
                </div>
              )}

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  {tr('Partenaire de vos opérations en cours', 'Partner from your active operations', 'Mshirika wa shughuli zako')}
                </label>
                {contacts.length === 0 ? (
                  <p className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                    {tr(
                      'Vous ne pouvez écrire qu’aux personnes impliquées dans une opération commune (visite, offre ou annonce). Réservez une visite ou faites une offre sur un bien pour démarrer un échange.',
                      'You can only message people involved in a shared operation (visit, offer, or listing). Book a visit or make an offer on a listing first.',
                      'Unaweza kuwasiliana tu na watu mlioko kwenye shughuli moja (ziara, ofa au tangazo). Panga ziara au toa ofa kwanza.'
                    )}
                  </p>
                ) : (
                  <select
                    value={selectedRecipientId}
                    onChange={e => setSelectedRecipientId(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 text-xs font-semibold text-slate-800"
                  >
                    <option value="">{tr('Sélectionnez un contact...', 'Select a contact...', 'Chagua mwasiliani...')}</option>
                    {contacts.map(c => {
                      const pres = formatPresence(c.last_seen_at, c.is_online, language);
                      return (
                        <option key={c.id} value={c.id}>
                          {c.full_name} ({c.role_title} • {c.city} • {pres.label})
                        </option>
                      );
                    })}
                  </select>
                )}
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Votre message
                </label>
                <textarea
                  value={newChatMessage}
                  onChange={e => {
                    setNewChatMessage(e.target.value);
                    if (chatError) setChatError(null);
                  }}
                  placeholder="Posez votre question ou détaillez votre projet (l'échange direct de téléphone est restreint)..."
                  rows={3}
                  required
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 text-xs text-slate-900 resize-none"
                />
              </div>

              {containsPhoneNumber(newChatMessage) && (
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Pour des raisons de sécurité des transactions et de commission officielle, l'envoi de numéros de téléphone est restreint dans le chat.
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={containsPhoneNumber(newChatMessage) || sendingMessage || !selectedRecipientId || !newChatMessage.trim()}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 text-white font-bold rounded-xl text-sm transition shadow-sm"
              >
                {sendingMessage ? 'Envoi en cours...' : 'Envoyer le message'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: CONTRE-PROPOSITION (Négociation Propriétaire)    */}
      {/* ======================================================== */}
      {counterModalOpen && selectedOfferForCounter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col">
            <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-black text-slate-900 text-base">Émettre une Contre-Proposition</h3>
                <p className="text-xs text-slate-500">Négociation officielle supervisée par le commissionnaire</p>
              </div>
              <button
                onClick={() => setCounterModalOpen(false)}
                className="p-1 rounded-full hover:bg-slate-200 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitCounterOffer} className="p-5 space-y-4 text-xs sm:text-sm">
              <div className="p-3 bg-slate-50 rounded-2xl space-y-1">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Bien concerné</span>
                <p className="font-bold text-slate-900">{selectedOfferForCounter.listing_title}</p>
                <p className="text-slate-500">
                  Offre initiale de {selectedOfferForCounter.buyer_name} : <strong className="text-emerald-700">{formatPrice(selectedOfferForCounter.offer_amount, selectedOfferForCounter.currency)}</strong>
                </p>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Votre nouveau montant de contre-proposition ({selectedOfferForCounter.currency})
                </label>
                <input
                  type="number"
                  value={counterAmountInput}
                  onChange={e => setCounterAmountInput(e.target.value)}
                  required
                  min={1}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-black text-base text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm transition shadow-sm"
              >
                Transmettre la contre-proposition
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: BOOKING MAP & LOCATION FOLLOW-UP                  */}
      {/* ======================================================== */}
      {mapBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[90dvh]">
            <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                  <h3 className="font-black text-slate-900 text-sm sm:text-base truncate">
                    {tr('Localisation & Suivi du Rendez-vous', 'Booking Location & Follow-up', 'Eneo na Ufuatiliaji wa Miadi')}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 truncate mt-0.5">{mapBooking.listing_title}</p>
              </div>
              <button
                onClick={() => setMapBooking(null)}
                className="p-1.5 rounded-full hover:bg-slate-200 text-slate-500 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
              {/* 3-Step Location Follow-Up Progress */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                  <span className="text-[10px] font-black uppercase block">1. {tr('Rendez-vous', 'Booked', 'Miadi')}</span>
                  <span className="font-semibold text-[11px]">{mapBooking.scheduled_date}</span>
                </div>
                <div className={`p-2.5 rounded-2xl border ${
                  mapBooking.booking_status === 'confirmed'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}>
                  <span className="text-[10px] font-black uppercase block">2. {tr('Validation', 'Confirmation', 'Uthibitisho')}</span>
                  <span className="font-semibold text-[11px]">
                    {mapBooking.booking_status === 'confirmed' ? tr('Confirmé', 'Confirmed', 'Imethibitishwa') : tr('En attente', 'Pending', 'Inasubiri')}
                  </span>
                </div>
                <div className={`p-2.5 rounded-2xl border ${
                  mapBooking.exact_gps_lat
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}>
                  <span className="text-[10px] font-black uppercase flex items-center gap-1">
                    {mapBooking.exact_gps_lat ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    3. GPS
                  </span>
                  <span className="font-semibold text-[11px]">
                    {mapBooking.exact_gps_lat ? tr('Débloqué', 'Unlocked', 'Imefunguliwa') : tr('Protégé', 'Protected', 'Imelindwa')}
                  </span>
                </div>
              </div>

              {/* Address Summary */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-1">
                <p className="text-slate-700">
                  <strong>{tr('Ville / Quartier :', 'City / Area:', 'Mji / Eneo:')}</strong>{' '}
                  {mapBooking.neighborhood_name ? `${mapBooking.neighborhood_name}, ` : ''}{mapBooking.city_name || 'Goma'}
                </p>
                {mapBooking.approximate_address && (
                  <p className="text-slate-600">
                    <strong>{tr('Adresse indicative :', 'Approximate address:', 'Anwani ya karibu:')}</strong> {mapBooking.approximate_address}
                  </p>
                )}
                {mapBooking.exact_address_details && (
                  <p className="text-emerald-800 font-semibold">
                    <strong>{tr('Point de rendez-vous exact :', 'Exact meeting point:', 'Sehemu kamili ya kukutana:')}</strong> {mapBooking.exact_address_details}
                  </p>
                )}
              </div>

              {/* Interactive Map */}
              {(() => {
                const cityCoords = getCityCoords(mapBooking.city_name || 'Goma') || { lat: -1.6792, lng: 29.2228 };
                const hasExact = Boolean(mapBooking.exact_gps_lat && mapBooking.exact_gps_lng);
                const lat = hasExact ? mapBooking.exact_gps_lat! : cityCoords.lat;
                const lng = hasExact ? mapBooking.exact_gps_lng! : cityCoords.lng;

                return (
                  <LocationMap
                    markers={[{
                      lat,
                      lng,
                      title: mapBooking.listing_title || 'Bien réservé',
                      type: hasExact ? 'exact' : 'approximate',
                      popup: hasExact
                        ? `${mapBooking.exact_address_details || mapBooking.approximate_address || ''}<br/>${mapBooking.city_name || 'Goma'}`
                        : `${tr('Zone approximative', 'Approximate zone', 'Eneo la karibu')} — ${mapBooking.city_name || 'Goma'}`
                    }]}
                    zoom={hasExact ? 16 : 13}
                    height="280px"
                    showDirectionsButton={hasExact}
                    exactLocation={hasExact}
                  />
                );
              })()}

              {!mapBooking.exact_gps_lat && (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    {tr(
                      'La zone approximative est affichée. Dès que le rendez-vous est confirmé, les coordonnées GPS exactes et l’itinéraire Google Maps se débloquent ici automatiquement.',
                      'Approximate zone shown. Once your visit is confirmed, exact GPS coordinates and Google Maps directions unlock here automatically.',
                      'Eneo la karibu linaonyeshwa. Miadi ikithibitishwa, kuratibu halisi za GPS na njia ya Google Maps zitafunguka hapa moja kwa moja.'
                    )}
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  onClick={() => {
                    const target = mapBooking;
                    setMapBooking(null);
                    onNavigate(target.listing_type === 'property' ? 'property_detail' : 'vehicle_detail', target.listing_id);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>{tr('Voir la fiche complète', 'View Full Listing', 'Angalia Tangazo Kamili')}</span>
                </button>
                <button
                  onClick={() => setMapBooking(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                >
                  {tr('Fermer', 'Close', 'Funga')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment modal (online payment, proof screenshots, status polling) */}
      {paymentModalOpen && (paymentBooking || paymentExisting) && (
        <PaymentModal
          isOpen={paymentModalOpen}
          onClose={() => {
            setPaymentModalOpen(false);
            setPaymentBooking(null);
            setPaymentExisting(null);
          }}
          bookingId={paymentBooking?.id || paymentExisting?.booking_id}
          amount={paymentExisting?.amount ?? paymentBooking?.fee_amount ?? 0}
          currency={paymentExisting?.currency || paymentBooking?.currency || 'USD'}
          payment={paymentExisting}
          onPaymentSuccess={() => {
            loadBookings();
            loadPayments();
            loadFinanceSummary();
          }}
          onRefresh={() => {
            loadBookings();
            loadPayments();
            loadFinanceSummary();
          }}
        />
      )}

      <PaymentGuideModal
        isOpen={paymentGuideOpen}
        onClose={() => setPaymentGuideOpen(false)}
      />

      {/* Service Client IA (only in Mon Espace, hidden on Messages tab) */}
      {activeTab !== 'messages' && <CustomerServiceWidget onNavigate={onNavigate} />}

    </div>
  );
};
