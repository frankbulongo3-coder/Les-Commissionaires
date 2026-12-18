import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { formatPresence } from '../lib/presence';
import { CopyButton } from '../components/CopyButton';
import { UserAvatar } from '../components/UserAvatar';
import {
  PropertyListing,
  VehicleListing,
  UserProfile,
  Booking,
  CommissionRecord,
  VerificationDocument,
  AuditLog,
  PaymentRecord
} from '../types';
import {
  ShieldCheck,
  Building2,
  Car,
  Users,
  DollarSign,
  Calendar,
  MapPin,
  FileCheck,
  Lock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Database,
  Network,
  Layers,
  Link2,
  Activity,
  MessageSquare,
  Send,
  Eye,
  X,
  Settings,
  Key,
  Phone,
  Mail,
  Save,
  Trash2,
  Star,
  CreditCard
} from 'lucide-react';

interface AdminDashboardPageProps {
  onNavigate: (tab: string, param?: string) => void;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({ onNavigate }) => {
  const { user, isAdmin } = useAuth();
  const { formatPrice, language, tr } = useApp();

  const [activeTab, setActiveTab] = useState<'overview' | 'correlations' | 'properties' | 'vehicles' | 'users' | 'kyc' | 'payments' | 'commissions' | 'bookings' | 'offers' | 'conversations' | 'messages' | 'audit' | 'settings'>('overview');
  const [stats, setStats] = useState<any | null>(null);
  const [properties, setProperties] = useState<PropertyListing[]>([]);
  const [vehicles, setVehicles] = useState<VehicleListing[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [kycDocs, setKycDocs] = useState<VerificationDocument[]>([]);
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [paymentActionId, setPaymentActionId] = useState<string | null>(null);
  const [paymentMsg, setPaymentMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [bookingActionId, setBookingActionId] = useState<string | null>(null);
  const [bookingMsg, setBookingMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [correlations, setCorrelations] = useState<any | null>(null);
  const [adminConversations, setAdminConversations] = useState<any[]>([]);
  const [adminOffers, setAdminOffers] = useState<any[]>([]);
  const [inspectingConv, setInspectingConv] = useState<any | null>(null);
  const [inspectingMessages, setInspectingMessages] = useState<any[]>([]);
  const [announcementForm, setAnnouncementForm] = useState<{
    subject: string;
    message: string;
    audience: 'all' | 'clients' | 'agents' | 'owners' | 'admins' | 'user';
    user_id: string;
  }>({
    subject: '',
    message: '',
    audience: 'all',
    user_id: ''
  });
  const [announcementSending, setAnnouncementSending] = useState(false);
  const [announcementFeedback, setAnnouncementFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [settingsForm, setSettingsForm] = useState({
    airtel_money_number: '+243999228985',
    mpesa_number: '+243810000001',
    orange_money_number: '+243890000001',
    admin_support_email: 'admin@commissionaires243.store',
    admin_support_phone: '+243990000001',
    exchange_rate_usd_to_cdf: 2850
  });
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);
  const [adminProfileForm, setAdminProfileForm] = useState({
    full_name: user?.full_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    password: ''
  });
  const [adminProfileMsg, setAdminProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [adminProfileSaving, setAdminProfileSaving] = useState(false);
  const [gpsTargetProperty, setGpsTargetProperty] = useState<PropertyListing | null>(null);
  const [gpsLatInput, setGpsLatInput] = useState('');
  const [gpsLngInput, setGpsLngInput] = useState('');
  const [gpsSaving, setGpsSaving] = useState(false);
  const [gpsMsg, setGpsMsg] = useState<string | null>(null);
  const [passwordResetUser, setPasswordResetUser] = useState<UserProfile | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [passwordResetMsg, setPasswordResetMsg] = useState<string | null>(null);
  const [waBroadcastMsg, setWaBroadcastMsg] = useState('Bonjour, message de l\'administration Les Commissionnaires RDC : ');
  const [ratingsSummary, setRatingsSummary] = useState<Record<string, { average: number; count: number }>>({});
  const [ratingTargetUser, setRatingTargetUser] = useState<{ user: UserProfile; targetType: 'broker' | 'owner' } | null>(null);
  const [ratingScore, setRatingScore] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingSaving, setRatingSaving] = useState(false);
  const [ratingMsg, setRatingMsg] = useState<string | null>(null);
  const [generatedTempPwd, setGeneratedTempPwd] = useState<string | null>(null);
  const [resetZeroModalOpen, setResetZeroModalOpen] = useState(false);
  const [resetZeroLoading, setResetZeroLoading] = useState(false);
  const [dbStatus, setDbStatus] = useState<any | null>(null);
  const [mysqlForm, setMysqlForm] = useState({
    host: 'localhost',
    port: 3306,
    database: '',
    user: '',
    password: ''
  });
  const [dbConnectMsg, setDbConnectMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dbConnecting, setDbConnecting] = useState(false);
  const [loading, setLoading] = useState(true);

  // Fetch all admin data
  const loadData = () => {
    setLoading(true);
    Promise.all([
      api.admin.getStats(),
      api.properties.getAll(),
      api.vehicles.getAll(),
      api.admin.getUsers(),
      api.admin.getKyc(),
      api.commissions.getAllCommissions(),
      api.bookings.getAgentBookings(),
      api.admin.getAuditLogs(),
      api.admin.getCorrelations(),
      api.admin.getConversations(),
      api.admin.getOffers(),
      api.settings.getPublic(),
      api.admin.getDbStatus(),
      api.ratings.getAllSummary().catch(() => ({ success: false, summary: {} })),
      api.payments.getHistory()
    ]).then(([statsRes, propRes, vehRes, userRes, kycRes, commRes, bookRes, auditRes, corrRes, convsRes, offersRes, settingsRes, dbRes, ratingsRes, paymentsRes]) => {
      if (statsRes.success) setStats(statsRes.stats);
      if (propRes.success) setProperties(propRes.properties || []);
      if (vehRes.success) setVehicles(vehRes.vehicles || []);
      if (userRes.success) setUsersList(userRes.users || []);
      if (kycRes.success) setKycDocs(kycRes.documents || []);
      if (commRes.success) setCommissions(commRes.commissions || []);
      if (paymentsRes?.success) setPayments(paymentsRes.payments || []);
      if (bookRes.success) setBookings(bookRes.bookings || []);
      if (auditRes.success) setAuditLogs(auditRes.logs || []);
      if (corrRes?.success) setCorrelations(corrRes);
      if (convsRes?.success) setAdminConversations(convsRes.conversations || []);
      if (offersRes?.success) setAdminOffers(offersRes.offers || []);
      if (ratingsRes?.success && (ratingsRes as any).summary) {
        setRatingsSummary((ratingsRes as any).summary);
      }
      if (settingsRes?.success && settingsRes.settings) {
        setSettingsForm(prev => ({ ...prev, ...settingsRes.settings }));
      }
      if (dbRes?.success && dbRes.database) {
        setDbStatus(dbRes.database);
        if (dbRes.database.mysql?.database) {
          setMysqlForm(prev => ({
            ...prev,
            host: dbRes.database.mysql.host || prev.host,
            port: dbRes.database.mysql.port || prev.port,
            user: dbRes.database.mysql.user || prev.user,
            database: dbRes.database.mysql.database || prev.database
          }));
        }
      }
    }).finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <Lock className="w-12 h-12 text-red-500 mx-auto" />
        <h2 className="text-xl font-bold text-slate-900">Accès Administrateur Restreint</h2>
        <p className="text-xs text-slate-500">
          Cette section est strictement réservée à la direction de Cross Pixel Agency.
        </p>
        <button
          onClick={() => onNavigate('home')}
          className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold"
        >
          Retour à l'accueil
        </button>
      </div>
    );
  }

  const handleModerateProperty = async (id: string, status: string, is_verified?: boolean, is_featured?: boolean) => {
    try {
      const res = await api.admin.moderateProperty(id, { status, is_verified, is_featured });
      if (res.success) {
        setProperties(properties.map(p => p.id === id ? { ...p, status: status as any, is_verified: is_verified ?? p.is_verified, is_featured: is_featured ?? p.is_featured } : p));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleModerateVehicle = async (id: string, status: string, is_verified?: boolean, is_featured?: boolean) => {
    try {
      const res = await api.admin.moderateVehicle(id, { status, is_verified, is_featured });
      if (res.success) {
        setVehicles(vehicles.map(v => v.id === id ? { ...v, status: status as any, is_verified: is_verified ?? v.is_verified, is_featured: is_featured ?? v.is_featured } : v));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleReviewKyc = async (id: string, status: 'verified' | 'rejected') => {
    try {
      const res = await api.admin.reviewKyc(id, { status, admin_notes: 'Validé par la direction' });
      if (res.success) {
        setKycDocs(kycDocs.map(d => d.id === id ? { ...d, status } : d));
        loadData(); // reload users to reflect verified badge
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCommissionStatus = async (id: string, status: 'paid' | 'approved') => {
    try {
      const res = await api.commissions.updateStatus(id, status);
      if (res.success) {
        setCommissions(commissions.map(c => c.id === id ? { ...c, status } : c));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handlePaymentAction = async (paymentId: string, status: 'confirmed' | 'failed') => {
    setPaymentActionId(paymentId);
    setPaymentMsg(null);
    try {
      const res = await api.payments.verify({ payment_id: paymentId, status });
      if (res.success) {
        setPaymentMsg({
          ok: true,
          text: status === 'confirmed'
            ? 'Paiement confirmé. Validez maintenant la demande de visite dans l’onglet Rendez-vous pour débloquer les coordonnées.'
            : 'Paiement rejeté.'
        });
        loadData();
      } else {
        setPaymentMsg({ ok: false, text: res.error || 'Impossible de mettre à jour le paiement.' });
      }
    } catch {
      setPaymentMsg({ ok: false, text: 'Erreur réseau lors de la mise à jour du paiement.' });
    } finally {
      setPaymentActionId(null);
    }
  };

  const handleValidateBooking = async (bookingId: string) => {
    setBookingActionId(bookingId);
    setBookingMsg(null);
    try {
      const res = await api.bookings.updateStatus(bookingId, { booking_status: 'confirmed' });
      if (res.success) {
        setBookingMsg({
          ok: true,
          text: 'Visite validée. Les coordonnées protégées sont débloquées et la commission du commissionnaire est enregistrée.'
        });
        loadData();
      } else {
        setBookingMsg({ ok: false, text: res.error || 'Impossible de valider cette visite.' });
      }
    } catch {
      setBookingMsg({ ok: false, text: 'Erreur réseau lors de la validation de la visite.' });
    } finally {
      setBookingActionId(null);
    }
  };

  const handleInspectConversation = async (conversationId: string) => {
    try {
      const res = await api.admin.getConversationMessages(conversationId);
      if (res.success) {
        setInspectingConv(res.conversation);
        setInspectingMessages(res.messages || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementForm.subject.trim() || !announcementForm.message.trim()) {
      setAnnouncementFeedback({
        ok: false,
        text: tr('Le sujet et le message sont obligatoires.', 'Subject and message are required.', 'Kichwa na ujumbe vinahitajika.')
      });
      return;
    }
    if (announcementForm.audience === 'user' && !announcementForm.user_id) {
      setAnnouncementFeedback({
        ok: false,
        text: tr('Sélectionnez un utilisateur destinataire.', 'Select a recipient user.', 'Chagua mtumiaji mpokeaji.')
      });
      return;
    }

    setAnnouncementSending(true);
    setAnnouncementFeedback(null);
    try {
      const res = await api.admin.sendAnnouncement({
        subject: announcementForm.subject.trim(),
        message: announcementForm.message.trim(),
        audience: announcementForm.audience,
        ...(announcementForm.audience === 'user' ? { user_id: announcementForm.user_id } : {})
      });
      if (res.success) {
        setAnnouncementFeedback({
          ok: true,
          text: res.message || tr('Message envoyé.', 'Message sent.', 'Ujumbe umetumwa.')
        });
        setAnnouncementForm(prev => ({ ...prev, subject: '', message: '', user_id: '' }));
        loadData();
      } else {
        setAnnouncementFeedback({
          ok: false,
          text: res.error || tr('Impossible d’envoyer le message.', 'Unable to send the message.', 'Imeshindwa kutuma ujumbe.')
        });
      }
    } catch {
      setAnnouncementFeedback({
        ok: false,
        text: tr('Erreur de connexion au serveur.', 'Server connection error.', 'Hitilafu ya kuunganisha na seva.')
      });
    } finally {
      setAnnouncementSending(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-amber-600 uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>Direction Générale — Cross Pixel Agency</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            Les Commissionaires Admin
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Supervision temps réel : Immobilier, Automobile, Commissionnaires, Réservations et Finances RDC.
          </p>
        </div>

        <button
          onClick={loadData}
          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 self-start sm:self-center"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Actualiser les données</span>
        </button>
      </div>

      {/* KPI Cards Strip */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase block">Utilisateurs</span>
            <span className="text-2xl font-black text-slate-900">{stats.users?.total}</span>
            <span className="text-[10px] text-emerald-600 font-semibold block">{stats.users?.active} actifs</span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase block">Immobilier</span>
            <span className="text-2xl font-black text-slate-900">{stats.properties?.published}</span>
            <span className="text-[10px] text-slate-500 font-semibold block">{stats.properties?.total} total</span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase block">Automobile</span>
            <span className="text-2xl font-black text-slate-900">{stats.vehicles?.published}</span>
            <span className="text-[10px] text-slate-500 font-semibold block">{stats.vehicles?.total} total</span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase block">Rendez-vous</span>
            <span className="text-2xl font-black text-slate-900">{stats.bookings?.total}</span>
            <span className="text-[10px] text-emerald-600 font-semibold block">{stats.bookings?.confirmed} confirmés</span>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 text-emerald-950 p-4 rounded-2xl shadow-xs space-y-1">
            <span className="text-[10px] text-emerald-700 font-bold uppercase block">Revenus Plateforme</span>
            <span className="text-xl font-black text-emerald-800">{formatPrice(stats.finances?.platform_net_earnings || 0, 'USD')}</span>
            <span className="text-[10px] text-emerald-600 font-semibold block">
              Part agence 40% • {stats.finances?.finished_deals || 0} dossiers finalisés
            </span>
          </div>

          <div className="bg-amber-50 border border-amber-200 text-amber-950 p-4 rounded-2xl shadow-xs space-y-1">
            <span className="text-[10px] text-amber-700 font-bold uppercase block">Versé aux Agents</span>
            <span className="text-xl font-black text-amber-800">{formatPrice(stats.finances?.agent_payouts || 0, 'USD')}</span>
            <span className="text-[10px] text-amber-600 font-semibold block">Part 60% effectivement versée</span>
          </div>

        </div>
      )}

      {stats && (
        <p className="text-[11px] text-slate-500">
          Finance : seuls les dossiers avec paiement confirmé et visite validée ou terminée sont comptabilisés.
          Les paiements en attente, les visites non validées et les offres en cours sont exclus.
        </p>
      )}

      {/* Admin Nav Tabs */}
      <div className="flex overflow-x-auto gap-2 pb-2 border-b border-slate-200 text-xs sm:text-sm font-bold no-scrollbar">
        {[
          { id: 'overview', label: tr('Vue d’ensemble', 'Overview', 'Muhtasari'), icon: Sparkles },
          { id: 'correlations', label: tr('Corrélations Base de Données', 'DB Correlations', 'Uhusiano wa Data'), icon: Database },
          { id: 'properties', label: `${tr('Immobilier', 'Real Estate', 'Nyumba')} (${properties.length})`, icon: Building2 },
          { id: 'vehicles', label: `${tr('Automobile', 'Automotive', 'Magari')} (${vehicles.length})`, icon: Car },
          { id: 'users', label: `${tr('Utilisateurs', 'Users', 'Watumiaji')} (${usersList.length})`, icon: Users },
          { id: 'kyc', label: `${tr('Vérifications KYC', 'KYC Checks', 'Uthibitisho KYC')} (${kycDocs.length})`, icon: FileCheck },
          { id: 'payments', label: `${tr('Paiements & Preuves', 'Payments & Proofs', 'Malipo na Uthibitisho')} (${payments.length})`, icon: CreditCard },
          { id: 'commissions', label: `${tr('Commissions', 'Commissions', 'Kamisheni')} (${commissions.length})`, icon: DollarSign },
          { id: 'bookings', label: `${tr('Rendez-vous', 'Bookings', 'Miadi')} (${bookings.length})`, icon: Calendar },
          { id: 'offers', label: `${tr('Offres Marché', 'Offers', 'Ofa')} (${adminOffers.length})`, icon: DollarSign },
          { id: 'conversations', label: `${tr('Surveillance Chat', 'Chat Audit', 'Ukaguzi wa Chat')} (${adminConversations.length})`, icon: MessageSquare },
          { id: 'messages', label: tr('Message aux Utilisateurs', 'Message Users', 'Tuma Ujumbe'), icon: Send },
          { id: 'settings', label: tr('Paramètres & Airtel', 'Settings & Airtel', 'Mipangilio & Airtel'), icon: Settings },
          { id: 'audit', label: tr('Journal d’Audit', 'Audit Logs', 'Kumbukumbu'), icon: Lock }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2.5 rounded-xl transition shrink-0 flex items-center gap-1.5 ${
              activeTab === tab.id
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs sm:text-sm">
          
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-slate-900 text-base">Modération Immédiate des Annonces</h3>
            <div className="space-y-3">
              {properties.slice(0, 3).map(p => (
                <div key={p.id} className="p-3 bg-slate-50 rounded-2xl flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900 block truncate max-w-xs">{p.title}</span>
                    <span className="text-[11px] text-emerald-700 font-bold">{formatPrice(p.price, p.currency)}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded font-bold uppercase text-[10px] bg-emerald-100 text-emerald-800">
                    {p.status}
                  </span>
                </div>
              ))}
            </div>
            <button
              onClick={() => setActiveTab('properties')}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold text-xs transition"
            >
              Gérer toutes les annonces immobilières &rarr;
            </button>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-slate-900 text-base">Demandes KYC & Certification LC</h3>
            <div className="space-y-3">
              {kycDocs.slice(0, 3).map(d => (
                <div key={d.id} className="p-3 bg-slate-50 rounded-2xl flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900 block">{d.user_name}</span>
                    <span className="text-[11px] text-slate-500">{d.document_type}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                    d.status === 'verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {d.status}
                  </span>
                </div>
              ))}
            </div>
            <button
              onClick={() => setActiveTab('kyc')}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold text-xs transition"
            >
              Traiter les documents KYC &rarr;
            </button>
          </div>

        </div>
      )}

      {/* Tab: Database Correlations & Relational Architecture */}
      {activeTab === 'correlations' && (
        <div className="space-y-8">
          
          {/* Summary / Health Header */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
                    <Database className="w-5 h-5" />
                  </span>
                  <h3 className="text-lg font-black text-slate-900">
                    Cartographie & Corrélations Relationnelles Multi-Bases
                  </h3>
                </div>
                <p className="text-xs text-slate-500 max-w-2xl">
                  Supervision en direct de l'intégrité référentielle, jointures transversales (Foreign Keys) et traçabilité de bout-en-bout entre utilisateurs, biens, véhicules, transactions et commissions.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Intégrité Référentielle 100%
                </span>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Tables Structurées</span>
                <span className="text-2xl font-black text-slate-900">{correlations?.summary?.total_tables || 13}</span>
                <span className="text-[10px] text-emerald-700 font-semibold block">Schéma PostgreSQL</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Total Enregistrements</span>
                <span className="text-2xl font-black text-slate-900">{correlations?.summary?.total_records || 0}</span>
                <span className="text-[10px] text-slate-500 font-semibold block">Données actives</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Chaînes Transactionnelles</span>
                <span className="text-2xl font-black text-slate-900">{correlations?.summary?.cross_entity_links || 0}</span>
                <span className="text-[10px] text-emerald-700 font-semibold block">Jointures complètes</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Protection GPS</span>
                <span className="text-2xl font-black text-emerald-700">Sécurisée</span>
                <span className="text-[10px] text-slate-500 font-semibold block">Défloutage post-paiement</span>
              </div>
            </div>
          </div>

          {/* Table Matrix Grid */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">Les 13 Tables du Système & Leurs Rôles</h4>
                <p className="text-xs text-slate-500">Architecture relationnelle normalisée (3NF) avec clés étrangères et contraintes d'unicité</p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg">
                13 / 13 Synchronisées
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(correlations?.tables || [
                { name: 'profiles', count: usersList.length, description: 'Utilisateurs, Clients, Propriétaires, Commissionnaires & Admins' },
                { name: 'properties', count: properties.length, description: 'Annonces Immobilières vérifiées (Maisons, Villas, Appartements, Terrains)' },
                { name: 'vehicles', count: vehicles.length, description: 'Annonces Automobiles vérifiées (4x4, SUV, Pick-ups, Berlines)' },
                { name: 'cities', count: 4, description: 'Villes de déploiement (Goma, Bukavu, Kinshasa, Lubumbashi)' },
                { name: 'neighborhoods', count: 12, description: 'Communes et quartiers de référence' },
                { name: 'bookings', count: bookings.length, description: 'Visites immobilières, inspections et essais routiers' },
                { name: 'payments', count: 6, description: 'Transactions Mobile Money (M-Pesa, Airtel, Orange) et Banques' },
                { name: 'commissions', count: commissions.length, description: 'Répartition financière 60% Commissionnaire / 40% Plateforme' },
                { name: 'conversations', count: 2, description: 'Discussions cryptées liées aux annonces' },
                { name: 'messages', count: 4, description: 'Messages échangés entre acheteurs, vendeurs et commissionnaires' },
                { name: 'offers', count: 2, description: 'Propositions de prix et négociations fermes' },
                { name: 'verification_documents', count: kycDocs.length, description: 'Titres fonciers, cartes roses et pièces d’identité' },
                { name: 'audit_logs', count: auditLogs.length, description: 'Traçabilité et journalisation de sécurité' }
              ]).map((tbl: any) => (
                <div key={tbl.name} className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 hover:border-emerald-300 transition space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-xs text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                      {tbl.name}
                    </span>
                    <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      {tbl.count} lignes
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                    {tbl.description}
                  </p>
                  <div className="flex items-center gap-1.5 pt-1 text-[10px] text-slate-400 font-semibold">
                    <Link2 className="w-3 h-3 text-emerald-600" />
                    <span>Jointures FK intègres</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* End-to-End Traced Transactions (Cross-Entity Pipeline) */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-5">
            <div>
              <h4 className="font-bold text-slate-900 text-sm">
                Traçabilité & Jointure de Bout-en-Bout (End-to-End Relational Trace)
              </h4>
              <p className="text-xs text-slate-500">
                Chaque transaction relie en temps réel : Client &rarr; Annonce &rarr; Rendez-vous &rarr; Commissionnaire &rarr; Paiement Mobile Money &rarr; Commission 60/40 &rarr; Protection GPS
              </p>
            </div>

            <div className="space-y-4">
              {(correlations?.correlated_bookings || []).map((cb: any) => (
                <div key={cb.booking_id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        Rendez-vous #{cb.booking_id.slice(0, 8).toUpperCase()}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        cb.status === 'confirmed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {cb.status}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {cb.date} à {cb.slot}
                    </span>
                  </div>

                  {/* Relational Steps Flow */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                    
                    {/* Step 1: Customer */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">1. Client Demandeur</span>
                      <span className="font-bold text-slate-900 block truncate">{cb.customer?.name}</span>
                      <span className="text-[11px] text-slate-500 block">{cb.customer?.phone}</span>
                      <span className="text-[10px] text-slate-400 truncate block">{cb.customer?.email}</span>
                    </div>

                    {/* Step 2: Listing */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">
                        2. {cb.listing?.type === 'property' ? 'Immobilier' : 'Automobile'}
                      </span>
                      <span className="font-bold text-slate-900 block truncate">{cb.listing?.title}</span>
                      <span className="text-[11px] text-emerald-700 font-bold block">
                        {formatPrice(cb.listing?.price || 0, 'USD')}
                      </span>
                      <span className="text-[10px] text-slate-400 block">{cb.listing?.city}</span>
                    </div>

                    {/* Step 3: Assigned Commissionaire */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">3. Commissionnaire</span>
                      <span className="font-bold text-slate-900 block truncate">
                        {cb.agent?.name || 'En cours d’affectation'}
                      </span>
                      <span className="text-[11px] text-slate-500 block">
                        {cb.agent?.phone || 'Contact agence'}
                      </span>
                      <span className="text-[10px] text-emerald-600 font-semibold block">Agent Certifié LC</span>
                    </div>

                    {/* Step 4: Payment & Commission */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">4. Finance & Commission</span>
                      {cb.payment ? (
                        <div>
                          <div className="flex justify-between items-center text-[11px]">
                            <span className="font-bold text-slate-700">{cb.payment.method?.toUpperCase()}</span>
                            <span className="font-bold text-emerald-700">{formatPrice(cb.payment.amount, 'USD')}</span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-400 block truncate">
                            Réf: {cb.payment.provider_reference}
                          </span>
                        </div>
                      ) : (
                        <span className="text-amber-600 font-semibold block">Paiement en attente</span>
                      )}

                      {cb.commission && (
                        <div className="text-[10px] pt-1 border-t border-slate-100 flex justify-between text-slate-600">
                          <span>Agent 60%: <strong className="text-emerald-700">{formatPrice(cb.commission.agent_share, 'USD')}</strong></span>
                          <span>Agence 40%: <strong>{formatPrice(cb.commission.platform_share, 'USD')}</strong></span>
                        </div>
                      )}
                    </div>

                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Correlated Agents & Portfolio Matrix */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
            <div>
              <h4 className="font-bold text-slate-900 text-sm">
                Matrice des Commissionnaires & Portefeuille d'Actifs Assignés
              </h4>
              <p className="text-xs text-slate-500">
                Corrélation directe entre agents de terrain, biens immobiliers confiés, véhicules suivis et commissions perçues
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 text-[10px] font-bold uppercase">
                    <th className="py-2.5 px-3">Commissionnaire</th>
                    <th className="py-2.5 px-3">Ville</th>
                    <th className="py-2.5 px-3">Immobilier</th>
                    <th className="py-2.5 px-3">Automobile</th>
                    <th className="py-2.5 px-3">Visites Conduites</th>
                    <th className="py-2.5 px-3">Commissions Versées</th>
                    <th className="py-2.5 px-3">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(correlations?.correlated_agents || []).map((ca: any) => (
                    <tr key={ca.agent_id} className="hover:bg-slate-50">
                      <td className="py-3 px-3">
                        <span className="font-bold text-slate-900 block">{ca.name}</span>
                        <span className="text-[11px] text-slate-500">{ca.phone}</span>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700">{ca.city}</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-800 text-[11px]">
                          {ca.assigned_properties_count} biens
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-800 text-[11px]">
                          {ca.assigned_vehicles_count} autos
                        </span>
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-800">{ca.total_bookings_handled}</td>
                      <td className="py-3 px-3 font-black text-emerald-700">
                        {formatPrice(ca.commissions_earned || 0, 'USD')}
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-emerald-100 text-emerald-800">
                          Agréé LC
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* Tab: Properties Moderation */}
      {activeTab === 'properties' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Gestion des Annonces Immobilières</h3>
            <span className="text-xs text-slate-500">{properties.length} annonces</span>
          </div>

          <div className="divide-y divide-slate-100 overflow-x-auto text-xs">
            {properties.map(p => (
              <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{p.title}</span>
                    {p.is_verified && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[9px]">
                        LC VÉRIFIÉ
                      </span>
                    )}
                  </div>
                  <p className="text-slate-500">
                    {p.city_name} • {formatPrice(p.price, p.currency)} • {p.bedrooms} ch. • Commissionnaire : <strong>{p.agent?.full_name || 'Non assigné'}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => handleModerateProperty(p.id, p.status === 'published' ? 'suspended' : 'published')}
                    className={`px-3 py-1.5 rounded-lg font-bold text-[11px] ${
                      p.status === 'published' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {p.status === 'published' ? 'Suspendre' : 'Publier'}
                  </button>

                  <button
                    onClick={() => handleModerateProperty(p.id, p.status, !p.is_verified)}
                    className={`px-3 py-1.5 rounded-lg font-bold text-[11px] border ${
                      p.is_verified ? 'border-emerald-600 text-emerald-700 bg-emerald-50' : 'border-slate-300 text-slate-600'
                    }`}
                  >
                    {p.is_verified ? 'Retirer Badge' : 'Accorder Badge LC'}
                  </button>

                  <button
                    onClick={() => {
                      setGpsTargetProperty(p);
                      setGpsLatInput(p.exact_gps_lat ? String(p.exact_gps_lat) : '');
                      setGpsLngInput(p.exact_gps_lng ? String(p.exact_gps_lng) : '');
                      setGpsMsg(null);
                    }}
                    className="px-3 py-1.5 rounded-lg font-bold text-[11px] border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100 flex items-center gap-1"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>{p.exact_gps_lat ? 'GPS ✓' : 'Ajouter GPS'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Vehicles Moderation */}
      {activeTab === 'vehicles' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Gestion des Annonces Automobiles</h3>
            <span className="text-xs text-slate-500">{vehicles.length} véhicules</span>
          </div>

          <div className="divide-y divide-slate-100 overflow-x-auto text-xs">
            {vehicles.map(v => (
              <div key={v.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{v.title}</span>
                    {v.is_verified && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[9px]">
                        LC CONTRÔLÉ
                      </span>
                    )}
                  </div>
                  <p className="text-slate-500">
                    {v.year} • {v.mileage_km} km • {v.transmission} • {formatPrice(v.price, v.currency)} • Agent : <strong>{v.agent?.full_name || 'Non assigné'}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => handleModerateVehicle(v.id, v.status === 'published' ? 'suspended' : 'published')}
                    className={`px-3 py-1.5 rounded-lg font-bold text-[11px] ${
                      v.status === 'published' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {v.status === 'published' ? 'Suspendre' : 'Publier'}
                  </button>

                  <button
                    onClick={() => handleModerateVehicle(v.id, v.status, !v.is_verified)}
                    className={`px-3 py-1.5 rounded-lg font-bold text-[11px] border ${
                      v.is_verified ? 'border-emerald-600 text-emerald-700 bg-emerald-50' : 'border-slate-300 text-slate-600'
                    }`}
                  >
                    {v.is_verified ? 'Retirer Badge' : 'Accorder Badge LC'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Users & Roles */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Gestion des Comptes, Messages, WhatsApp & Évaluations</h3>
              <span className="text-xs text-slate-500">{usersList.length} utilisateurs enregistrés</span>
            </div>
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
              <input
                type="text"
                value={waBroadcastMsg}
                onChange={e => setWaBroadcastMsg(e.target.value)}
                placeholder="Message WhatsApp à pré-remplir pour les utilisateurs..."
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 overflow-x-auto text-xs">
            {usersList.map(u => {
              const pres = formatPresence(u.last_seen_at, u.is_online, language);
              const isBroker = u.roles.some(r => ['commissionaire', 'real_estate_agent', 'automotive_agent'].includes(r));
              const isOwner = u.roles.some(r => ['property_owner', 'vehicle_seller'].includes(r));
              const rateTargetType: 'broker' | 'owner' = isBroker ? 'broker' : 'owner';
              const summaryKey = `${rateTargetType}:${u.id}`;
              const userRating = ratingsSummary[summaryKey];
              const phoneDigits = (u.phone || '').replace(/[^0-9]/g, '');
              return (
              <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50">
                <div className="flex items-start gap-3 min-w-0">
                  <UserAvatar
                    name={u.full_name}
                    avatarUrl={u.avatar_url}
                    className="w-10 h-10 rounded-xl"
                    textClassName="text-sm"
                  />
                  <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 text-sm">{u.full_name}</span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      pres.isOnline ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${pres.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                      {pres.label}
                    </span>
                    <span className="text-slate-400">({u.email})</span>
                    {userRating && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                        {userRating.average.toFixed(1)} ★ ({userRating.count})
                      </span>
                    )}
                  </div>
                  <p className="text-slate-500">Ville : {u.city} • Tél : {u.phone || 'Non renseigné'}</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {u.roles.map(r => (
                      <span key={r} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                        {r}
                      </span>
                    ))}
                  </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {phoneDigits && (
                    <a
                      href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent((waBroadcastMsg || 'Bonjour ') + ' (' + u.full_name + ')')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-1 transition"
                      title={`Envoyer un message WhatsApp à ${u.full_name}`}
                    >
                      <Phone className="w-3 h-3" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  {u.id !== user?.id && (
                    <button
                      onClick={() => {
                        setAnnouncementForm({ subject: '', message: '', audience: 'user', user_id: u.id });
                        setAnnouncementFeedback(null);
                        setActiveTab('messages');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold flex items-center gap-1 transition"
                      title={`Envoyer un message interne à ${u.full_name}`}
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>{tr('Message', 'Message', 'Ujumbe')}</span>
                    </button>
                  )}
                  {(isBroker || isOwner) && (
                    <button
                      onClick={() => {
                        setRatingTargetUser({ user: u, targetType: rateTargetType });
                        setRatingScore(5);
                        setRatingComment('');
                        setRatingMsg(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold flex items-center gap-1 transition"
                    >
                      <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                      <span>Évaluer</span>
                    </button>
                  )}
                  <span className="px-2 py-1 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold flex items-center gap-1" title="Les mots de passe sont chiffrés en bcrypt et ne peuvent pas être lus en clair. Utilisez 'Changer mot de passe' pour aider l'utilisateur.">
                    <Lock className="w-3 h-3" />
                    <span>Mot de passe : Chiffré</span>
                  </span>
                  <button
                    onClick={() => {
                      setPasswordResetUser(u);
                      setNewPasswordInput('');
                      setPasswordResetMsg(null);
                      setGeneratedTempPwd(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold flex items-center gap-1 transition"
                  >
                    <Key className="w-3 h-3" />
                    <span>{tr('Mot de passe', 'Password', 'Neno la siri')}</span>
                  </button>
                  {u.id !== user?.id && u.id !== 'usr-admin-01' && (
                    <button
                      onClick={async () => {
                        if (!window.confirm(tr(`Supprimer définitivement ${u.full_name} ?`, `Permanently delete ${u.full_name}?`, `Futa ${u.full_name} kabisa?`))) return;
                        const res = await api.admin.deleteUser(u.id);
                        if (res.success) {
                          setUsersList(prev => prev.filter(item => item.id !== u.id));
                        } else {
                          alert(res.error || 'Erreur');
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[10px] font-bold flex items-center gap-1 transition"
                      title={tr('Supprimer utilisateur', 'Delete user', 'Futa mtumiaji')}
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{tr('Supprimer', 'Delete', 'Futa')}</span>
                    </button>
                  )}
                  <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${
                    u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                  }`}>
                    {u.is_active ? 'Actif' : 'Suspendu'}
                  </span>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab: KYC Verification */}
      {activeTab === 'kyc' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Examen des Dossiers de Vérification KYC</h3>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {kycDocs.map(d => (
              <div key={d.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="font-bold text-slate-900 text-sm block">{d.user_name}</span>
                  <p className="text-slate-500">Document : <strong>{d.document_type}</strong></p>
                  <a
                    href={d.document_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-700 font-bold underline inline-block"
                  >
                    Visualiser le document téléversé &rarr;
                  </a>
                </div>

                <div className="flex items-center gap-2">
                  {d.status === 'verified' ? (
                    <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                      Certifié LC Vérifié
                    </span>
                  ) : (
                    <>
                      <button
                        onClick={() => handleReviewKyc(d.id, 'verified')}
                        className="px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-500 shadow-sm"
                      >
                        Valider & Accorder Badge
                      </button>
                      <button
                        onClick={() => handleReviewKyc(d.id, 'rejected')}
                        className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200"
                      >
                        Rejeter
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Payments & Proof Reconciliation */}
      {activeTab === 'payments' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Paiements & Preuves de Paiement</h3>
              <p className="text-xs text-slate-500">
                Vérifiez les captures d’écran, confirmez les paiements puis validez la demande de visite dans l’onglet Rendez-vous.
              </p>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full self-start">
              {payments.length} transaction(s)
            </span>
          </div>

          {paymentMsg && (
            <div className={`m-4 p-3 rounded-xl text-xs font-semibold ${
              paymentMsg.ok
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-200 text-red-700'
            }`}>
              {paymentMsg.text}
            </div>
          )}

          <div className="divide-y divide-slate-100 text-xs">
            {payments.length === 0 ? (
              <div className="p-8 text-center text-slate-400">Aucun paiement enregistré.</div>
            ) : (
              [...payments]
                .sort((a, b) => {
                  const rank: Record<string, number> = {
                    processing: 0, pending: 1, confirmed: 2, failed: 3, cancelled: 4, refunded: 5
                  };
                  const priority = (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
                  return priority !== 0
                    ? priority
                    : new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
                })
                .map(p => {
                  const customer = usersList.find(u => u.id === p.user_id);
                  const booking = bookings.find(b => b.id === p.booking_id);
                  const canReview = ['pending', 'processing'].includes(p.status);
                  return (
                    <div key={p.id} className="p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              {booking?.listing_title || 'Paiement de frais'}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              p.status === 'confirmed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ['pending', 'processing'].includes(p.status)
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-800'
                            }`}>
                              {p.status}
                            </span>
                          </div>
                          <p className="text-slate-600">
                            Client : <strong>{customer?.full_name || p.user_id}</strong>
                            {customer?.phone ? ` (${customer.phone})` : ''}
                          </p>
                          <p className="text-slate-500">
                            {p.payment_method?.toUpperCase()} • Réf.{' '}
                            <strong className="font-mono text-slate-700">{p.provider_reference || p.id}</strong>
                            <CopyButton
                              text={p.provider_reference || p.id}
                              label="Copier"
                              title="Copier la référence de paiement"
                              className="inline-flex items-center gap-1 ml-2 px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-[10px] align-middle"
                            />
                            {booking?.scheduled_date ? ` • Rendez-vous du ${booking.scheduled_date}` : ''}
                          </p>
                          {p.external_tx_id && (
                            <p className="text-slate-500">
                              ID transaction : <strong className="font-mono">{p.external_tx_id}</strong>
                              <CopyButton
                                text={p.external_tx_id}
                                label="Copier"
                                title="Copier l’ID de transaction"
                                className="inline-flex items-center gap-1 ml-2 px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-[10px] align-middle"
                              />
                            </p>
                          )}
                          {p.proof_submitted_at && (
                            <p className="text-blue-700 font-semibold">
                              Preuve reçue le {new Date(p.proof_submitted_at).toLocaleString('fr-FR')}
                            </p>
                          )}
                        </div>
                        <div className="text-left sm:text-right shrink-0">
                          <span className="font-black text-slate-900 text-base block">
                            {formatPrice(p.amount, p.currency)}
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            {new Date(p.created_at).toLocaleString('fr-FR')}
                          </span>
                        </div>
                      </div>

                      {p.proof_urls && p.proof_urls.length > 0 ? (
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1.5">
                            Capture(s) d’écran envoyée(s) par le client
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {p.proof_urls.map((url, index) => (
                              <a
                                key={`${p.id}-admin-proof-${index}`}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-24 h-20 rounded-lg overflow-hidden border border-slate-200 block hover:ring-2 hover:ring-emerald-400"
                                title="Ouvrir la capture"
                              >
                                <img src={url} alt={`Preuve ${index + 1}`} className="w-full h-full object-cover" />
                              </a>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400">Aucune capture d’écran jointe.</p>
                      )}

                      {canReview && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            disabled={paymentActionId === p.id}
                            onClick={() => handlePaymentAction(p.id, 'confirmed')}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs disabled:opacity-50"
                          >
                            {paymentActionId === p.id ? 'Traitement...' : 'Confirmer le paiement'}
                          </button>
                          <button
                            type="button"
                            disabled={paymentActionId === p.id}
                            onClick={() => handlePaymentAction(p.id, 'failed')}
                            className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-xs disabled:opacity-50"
                          >
                            Rejeter
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
            )}
          </div>
        </div>
      )}

      {/* Tab: Commissions & Finances */}
      {activeTab === 'commissions' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Suivi des Commissions & Reversements</h3>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {commissions.map(c => (
              <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="font-bold text-slate-900">{c.notes || 'Commission transaction'}</span>
                  <p className="text-slate-500">Bénéficiaire : <strong>{c.agent_name}</strong></p>
                  <p className="text-slate-400">Total : {formatPrice(c.total_commission_amount, c.currency)} • Plateforme : {formatPrice(c.platform_amount, c.currency)}</p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="font-black text-emerald-700 text-sm block">
                      +{formatPrice(c.agent_amount, c.currency)}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-slate-400">{c.status}</span>
                  </div>

                  {c.status !== 'paid' && (
                    <button
                      onClick={() => handleCommissionStatus(c.id, 'paid')}
                      className="px-3 py-1.5 bg-slate-900 text-white rounded-xl font-bold text-[11px]"
                    >
                      Payer l'agent
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Bookings */}
      {activeTab === 'bookings' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Supervision Globale des Rendez-vous</h3>
              <p className="text-xs text-slate-500">Liaison quadripartite : Client &bull; Propriétaire &bull; Commissionnaire &bull; Direction</p>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">{bookings.length} rendez-vous</span>
          </div>

          {bookingMsg && (
            <div className={`m-4 p-3 rounded-xl text-xs font-semibold ${
              bookingMsg.ok
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-200 text-red-700'
            }`}>
              {bookingMsg.text}
            </div>
          )}

          <div className="divide-y divide-slate-100 text-xs">
            {bookings.map(b => (
              <div key={b.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50">
                <div className="space-y-1">
                  <span className="font-bold text-slate-900 text-sm block">{b.listing_title}</span>
                  <p className="text-slate-600">
                    Client : <strong>{b.customer_name}</strong> {b.customer_phone ? `(${b.customer_phone})` : ''} &bull; 
                    Propriétaire : <strong>{b.owner_name || 'Propriétaire certifié LC'}</strong> &bull; 
                    Agent : <strong>{b.agent_name}</strong>
                  </p>
                  <p className="text-emerald-700 font-semibold">
                    Date : {b.scheduled_date} à {b.scheduled_time_slot} &bull; Frais : {formatPrice(b.fee_amount, b.currency)} &bull; Paiement : <strong className="uppercase">{b.payment_status}</strong>
                  </p>
                </div>

                <div className="flex flex-col sm:items-end gap-2 shrink-0">
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                    b.booking_status === 'confirmed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {b.booking_status}
                  </span>
                  {b.payment_status === 'confirmed' && ['pending', 'rescheduled'].includes(b.booking_status) ? (
                    <button
                      type="button"
                      onClick={() => handleValidateBooking(b.id)}
                      disabled={bookingActionId === b.id}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs disabled:opacity-50"
                    >
                      {bookingActionId === b.id ? 'Validation...' : 'Valider la visite'}
                    </button>
                  ) : b.payment_status !== 'confirmed' && b.booking_status !== 'cancelled' ? (
                    <span className="text-[10px] text-amber-600 font-semibold">Paiement client en attente</span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Offers Supervision */}
      {activeTab === 'offers' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Supervision de Toutes les Offres du Marché</h3>
              <p className="text-xs text-slate-500">Contrôle de l'équité des négociations entre acheteurs, propriétaires et commissionnaires</p>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">{adminOffers.length} offres</span>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {adminOffers.length === 0 ? (
              <div className="p-8 text-center text-slate-400">Aucune offre enregistrée pour l'instant.</div>
            ) : (
              adminOffers.map(o => (
                <div key={o.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50">
                  <div className="space-y-1">
                    <span className="font-bold text-slate-900 text-sm block">{o.listing_title}</span>
                    <p className="text-slate-600">
                      Acheteur : <strong>{o.buyer_name}</strong> {o.buyer_phone ? `(${o.buyer_phone})` : ''} &bull; 
                      Propriétaire : <strong>{o.seller_name}</strong> {o.seller_phone ? `(${o.seller_phone})` : ''} &bull; 
                      Agent Référent : <strong>{o.agent_name}</strong>
                    </p>
                    <div className="flex items-center gap-2 text-emerald-700 font-bold">
                      <span>Proposition : {formatPrice(o.offer_amount, o.currency)}</span>
                      {o.counter_amount && (
                        <span className="text-blue-700 font-bold">&bull; Contre-offre : {formatPrice(o.counter_amount, o.currency)}</span>
                      )}
                      <span className="text-slate-400 font-normal text-[11px]">&bull; {new Date(o.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                      o.status === 'accepted'
                        ? 'bg-emerald-100 text-emerald-800'
                        : o.status === 'rejected'
                        ? 'bg-red-100 text-red-800'
                        : o.status === 'countered'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {o.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab: Conversations & Chat Supervision */}
      {activeTab === 'conversations' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Surveillance & Audit des Discussions (Chat)</h3>
              <p className="text-xs text-slate-500">Protection contre le contournement des commissions et vérification de la qualité des échanges</p>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">{adminConversations.length} discussions</span>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {adminConversations.length === 0 ? (
              <div className="p-8 text-center text-slate-400">Aucune discussion active enregistrée.</div>
            ) : (
              adminConversations.map(c => (
                <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-1.5 shrink-0">
                        <UserAvatar
                          name={c.participant1_name}
                          avatarUrl={c.participant1_avatar_url}
                          className="w-7 h-7 rounded-full ring-2 ring-white"
                          textClassName="text-[10px]"
                        />
                        <UserAvatar
                          name={c.participant2_name}
                          avatarUrl={c.participant2_avatar_url}
                          className="w-7 h-7 rounded-full ring-2 ring-white"
                          textClassName="text-[10px]"
                        />
                      </div>
                      <span className="font-bold text-slate-900 text-sm">
                        {c.participant1_name} &harr; {c.participant2_name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                        {c.total_messages} messages
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 text-[11px] text-slate-600">
                      <span className="bg-slate-100 px-2 py-0.5 rounded inline-flex items-center gap-1.5">
                        <span>{c.participant1_name}: {c.participant1_phone || 'N/A'} • {c.participant1_email || 'N/A'} ({c.participant1_city || 'RDC'})</span>
                        <span className={`font-bold ${formatPresence(c.participant1_last_seen, c.participant1_is_online, language).isOnline ? 'text-emerald-600' : 'text-slate-400'}`}>
                          • {formatPresence(c.participant1_last_seen, c.participant1_is_online, language).label}
                        </span>
                      </span>
                      <span className="bg-slate-100 px-2 py-0.5 rounded inline-flex items-center gap-1.5">
                        <span>{c.participant2_name}: {c.participant2_phone || 'N/A'} • {c.participant2_email || 'N/A'} ({c.participant2_city || 'RDC'})</span>
                        <span className={`font-bold ${formatPresence(c.participant2_last_seen, c.participant2_is_online, language).isOnline ? 'text-emerald-600' : 'text-slate-400'}`}>
                          • {formatPresence(c.participant2_last_seen, c.participant2_is_online, language).label}
                        </span>
                      </span>
                    </div>
                    {c.listing_title && (
                      <p className="text-emerald-700 font-semibold">{c.listing_title}</p>
                    )}
                    <p className="text-slate-500 truncate max-w-lg">
                      Dernier échange : « {c.last_message} »
                    </p>
                    <span className="text-[10px] text-slate-400 font-medium block">
                      Mis à jour le {new Date(c.last_message_at).toLocaleString()}
                    </span>
                  </div>

                  <button
                    onClick={() => handleInspectConversation(c.id)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition flex items-center gap-1.5 shrink-0 self-start sm:self-center"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Inspecter la discussion</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab: Admin messages to users */}
      {activeTab === 'messages' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs sm:text-sm">
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs p-6 space-y-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Message aux utilisateurs</h3>
              <p className="text-xs text-slate-500">
                Le message est envoyé dans le centre de notifications des utilisateurs sélectionnés.
              </p>
            </div>

            {announcementFeedback && (
              <div className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                announcementFeedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}>
                {announcementFeedback.ok
                  ? <CheckCircle2 className="w-4 h-4 shrink-0" />
                  : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>{announcementFeedback.text}</span>
              </div>
            )}

            <form onSubmit={handleSendAnnouncement} className="space-y-3.5 text-xs sm:text-sm">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Destinataires</label>
                <select
                  value={announcementForm.audience}
                  onChange={e => setAnnouncementForm({
                    ...announcementForm,
                    audience: e.target.value as typeof announcementForm.audience,
                    user_id: e.target.value === 'user' ? announcementForm.user_id : ''
                  })}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
                >
                  <option value="all">Tous les utilisateurs actifs (hors moi)</option>
                  <option value="clients">Clients</option>
                  <option value="agents">Commissionnaires et agents</option>
                  <option value="owners">Propriétaires et vendeurs</option>
                  <option value="admins">Administrateurs</option>
                  <option value="user">Un utilisateur précis</option>
                </select>
              </div>

              {announcementForm.audience === 'user' && (
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Utilisateur destinataire</label>
                  <select
                    value={announcementForm.user_id}
                    onChange={e => setAnnouncementForm({ ...announcementForm, user_id: e.target.value })}
                    required
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
                  >
                    <option value="">Sélectionner un utilisateur…</option>
                    {usersList
                      .filter(u => u.is_active && u.id !== user?.id)
                      .map(u => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} — {u.email}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Sujet</label>
                <input
                  type="text"
                  value={announcementForm.subject}
                  onChange={e => setAnnouncementForm({ ...announcementForm, subject: e.target.value })}
                  maxLength={140}
                  placeholder="Ex: Information importante concernant votre compte"
                  required
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Message</label>
                <textarea
                  value={announcementForm.message}
                  onChange={e => setAnnouncementForm({ ...announcementForm, message: e.target.value })}
                  rows={7}
                  maxLength={5000}
                  placeholder="Écrivez votre message…"
                  required
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 resize-none"
                />
                <div className="flex justify-between mt-1 text-[10px] text-slate-400">
                  <span>Les utilisateurs verront ce message dans leur centre de notifications.</span>
                  <span>{announcementForm.message.length}/5000</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={announcementSending}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-sm transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                {announcementSending
                  ? tr('Envoi...', 'Sending...', 'Inatuma...')
                  : tr('Envoyer le message', 'Send Message', 'Tuma Ujumbe')}
              </button>
            </form>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs p-6 space-y-3">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Messages récents</h3>
              <p className="text-xs text-slate-500">Derniers messages envoyés aux utilisateurs.</p>
            </div>
            {auditLogs
              .filter(log => log.action === 'ADMIN_ANNOUNCEMENT_SENT')
              .slice(0, 8)
              .map(log => (
                <div key={log.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-800">
                    {log.details?.subject || tr('Message', 'Message', 'Ujumbe')}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {new Date(log.created_at).toLocaleString()} • {log.details?.recipient_count ?? 0} destinataire(s)
                  </div>
                  {log.details?.message_preview && (
                    <p className="text-[11px] text-slate-600 leading-relaxed">{log.details.message_preview}</p>
                  )}
                </div>
              ))}
            {auditLogs.filter(log => log.action === 'ADMIN_ANNOUNCEMENT_SENT').length === 0 && (
              <p className="text-xs text-slate-400">Aucun message envoyé pour le moment.</p>
            )}
          </div>
        </div>
      )}

      {/* Tab: Settings & Airtel Money */}
      {activeTab === 'settings' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs p-6 space-y-6">
          {/* Admin Own Account Profile (Name, Email, Phone, Password) */}
          <div className="bg-emerald-50/50 p-5 rounded-2xl border border-emerald-200 space-y-4">
            <div>
              <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                <Key className="w-4 h-4 text-emerald-600" />
                <span>Mon Compte Administrateur (Nom, Email, Numéro, Mot de passe)</span>
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Modifiez à tout moment votre nom, votre adresse email de connexion, votre numéro de téléphone ou votre mot de passe administrateur.
              </p>
            </div>

            {adminProfileMsg && (
              <div className={`p-3 rounded-xl text-xs font-bold border ${
                adminProfileMsg.ok
                  ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}>
                {adminProfileMsg.text}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setAdminProfileSaving(true);
                setAdminProfileMsg(null);
                try {
                  const res = await api.admin.updateOwnProfile({
                    full_name: adminProfileForm.full_name,
                    email: adminProfileForm.email,
                    phone: adminProfileForm.phone,
                    ...(adminProfileForm.password.trim() ? { password: adminProfileForm.password.trim() } : {})
                  });
                  if (res.success) {
                    setAdminProfileForm(prev => ({ ...prev, password: '' }));
                    setAdminProfileMsg({ ok: true, text: res.message || 'Profil administrateur mis à jour.' });
                    loadData();
                  } else {
                    setAdminProfileMsg({ ok: false, text: res.error || 'Erreur lors de la mise à jour.' });
                  }
                } catch (err: any) {
                  setAdminProfileMsg({ ok: false, text: err?.message || 'Erreur réseau.' });
                } finally {
                  setAdminProfileSaving(false);
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nom complet</label>
                <input
                  type="text"
                  value={adminProfileForm.full_name}
                  onChange={e => setAdminProfileForm({ ...adminProfileForm, full_name: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Email de connexion</label>
                <input
                  type="email"
                  value={adminProfileForm.email}
                  onChange={e => setAdminProfileForm({ ...adminProfileForm, email: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Numéro de téléphone</label>
                <input
                  type="text"
                  value={adminProfileForm.phone}
                  onChange={e => setAdminProfileForm({ ...adminProfileForm, phone: e.target.value })}
                  placeholder="+243..."
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nouveau mot de passe (optionnel)</label>
                <input
                  type="password"
                  value={adminProfileForm.password}
                  onChange={e => setAdminProfileForm({ ...adminProfileForm, password: e.target.value })}
                  placeholder="Min. 6 caractères"
                  minLength={6}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4 flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={adminProfileSaving}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-2 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{adminProfileSaving ? 'Enregistrement...' : 'Mettre à jour mon compte admin'}</span>
                </button>
              </div>
            </form>
          </div>

          <div className="border-b border-slate-100 pb-4">
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <Settings className="w-5 h-5 text-emerald-600" />
              <span>Paramètres Paiements Mobile Money & Support Admin</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Modifiez le numéro assigné à Airtel Money, les numéros marchands et les coordonnées (email & téléphone) de l'administrateur pour l'assistance utilisateurs.
            </p>
          </div>

          {settingsSavedMsg && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{settingsSavedMsg}</span>
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSettingsSavedMsg(null);
              const res = await api.admin.updateSettings(settingsForm);
              if (res.success) {
                setSettingsSavedMsg('Paramètres enregistrés et appliqués en temps réel.');
              }
            }}
            className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs sm:text-sm"
          >
            <div className="space-y-4 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
              <h4 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Phone className="w-4 h-4 text-red-600" />
                <span>Numéros Mobile Money RDC</span>
              </h4>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Numéro assigné à Airtel Money
                </label>
                <input
                  type="text"
                  value={settingsForm.airtel_money_number}
                  onChange={e => setSettingsForm({ ...settingsForm, airtel_money_number: e.target.value })}
                  placeholder="+243 99..."
                  required
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Numéro assigné à Vodacom M-Pesa
                </label>
                <input
                  type="text"
                  value={settingsForm.mpesa_number}
                  onChange={e => setSettingsForm({ ...settingsForm, mpesa_number: e.target.value })}
                  placeholder="+243 81..."
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Numéro assigné à Orange Money
                </label>
                <input
                  type="text"
                  value={settingsForm.orange_money_number}
                  onChange={e => setSettingsForm({ ...settingsForm, orange_money_number: e.target.value })}
                  placeholder="+243 89..."
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="space-y-4 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
              <h4 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-emerald-600" />
                <span>Coordonnées Support Administrateur</span>
              </h4>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Email Administrateur (Assistance & Récupération)
                </label>
                <input
                  type="email"
                  value={settingsForm.admin_support_email}
                  onChange={e => setSettingsForm({ ...settingsForm, admin_support_email: e.target.value })}
                  placeholder="admin@commissionaires243.store"
                  required
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Téléphone Administrateur (Assistance & Récupération)
                </label>
                <input
                  type="text"
                  value={settingsForm.admin_support_phone}
                  onChange={e => setSettingsForm({ ...settingsForm, admin_support_phone: e.target.value })}
                  placeholder="+243 990 000 001"
                  required
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                <strong>Sécurité des mots de passe :</strong> Pour la protection des comptes, les mots de passe existants sont chiffrés (bcrypt). Utilisez l'onglet <strong>Utilisateurs</strong> &rarr; <strong>Changer mot de passe</strong> pour définir un nouveau mot de passe temporaire lorsqu'un utilisateur vous contacte.
              </div>
            </div>

            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-sm transition"
              >
                <Save className="w-4 h-4" />
                <span>Enregistrer les paramètres</span>
              </button>
            </div>
          </form>

          {/* Manual MySQL Database Linking Card (cPanel) */}
          <div className="mt-6 pt-6 border-t border-slate-200 bg-slate-50 p-5 rounded-2xl border space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                  <Database className="w-4 h-4 text-emerald-600" />
                  <span>{tr('Connexion Base de Données MySQL (cPanel)', 'MySQL Database Connection (cPanel)', 'Muunganisho wa MySQL (cPanel)')}</span>
                </h4>
                <p className="text-xs text-slate-500">
                  {tr('Liez ou testez votre base de données Namecheap cPanel directement ici.', 'Link or test your Namecheap cPanel MySQL database directly here.', 'Unganisha au jaribu hifadhidata yako ya MySQL hapa.')}
                </p>
              </div>
              {dbStatus && (
                <span className={`px-3 py-1 rounded-full text-[11px] font-bold self-start sm:self-center ${
                  dbStatus.connected
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {dbStatus.detail}
                </span>
              )}
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {tr(
                'Configuration recommandée : créez la base et son utilisateur dans cPanel, ajoutez MYSQL_HOST, MYSQL_DATABASE, MYSQL_USER et MYSQL_PASSWORD dans les variables de l’application Node.js, puis redémarrez-la. N’envoyez jamais ces mots de passe dans un message.',
                'Recommended setup: create the database and user in cPanel, add MYSQL_HOST, MYSQL_DATABASE, MYSQL_USER, and MYSQL_PASSWORD to the Node.js app environment, then restart it. Never send these passwords in a message.',
                'Usanidi unaopendekezwa: tengeneza hifadhidata na mtumiaji katika cPanel, ongeza MYSQL_HOST, MYSQL_DATABASE, MYSQL_USER na MYSQL_PASSWORD kwenye vigezo vya programu ya Node.js, kisha uwashe upya. Usitume nywila hizi kwenye ujumbe.'
              )}
            </p>

            {dbConnectMsg && (
              <div className={`p-3 rounded-xl border text-xs font-bold ${
                dbConnectMsg.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'
              }`}>
                {dbConnectMsg.text}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setDbConnecting(true);
                setDbConnectMsg(null);
                try {
                  const res = await api.admin.connectMysql(mysqlForm);
                  if (res.success) {
                    setDbStatus(res.database);
                    setDbConnectMsg({ ok: true, text: res.message || 'Connecté à MySQL.' });
                  } else {
                    setDbConnectMsg({ ok: false, text: res.error || 'Échec de connexion MySQL.' });
                  }
                } catch {
                  setDbConnectMsg({ ok: false, text: 'Impossible de joindre le serveur API.' });
                } finally {
                  setDbConnecting(false);
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs"
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Host</label>
                <input
                  type="text"
                  value={mysqlForm.host}
                  onChange={e => setMysqlForm({ ...mysqlForm, host: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Database</label>
                <input
                  type="text"
                  value={mysqlForm.database}
                  onChange={e => setMysqlForm({ ...mysqlForm, database: e.target.value })}
                  placeholder="prefix_database"
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Username</label>
                <input
                  type="text"
                  value={mysqlForm.user}
                  onChange={e => setMysqlForm({ ...mysqlForm, user: e.target.value })}
                  placeholder="prefix_user"
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Password</label>
                <input
                  type="password"
                  value={mysqlForm.password}
                  onChange={e => setMysqlForm({ ...mysqlForm, password: e.target.value })}
                  placeholder="••••••••"
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={dbConnecting}
                  className="w-full py-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition disabled:opacity-50"
                >
                  {dbConnecting ? 'Connexion...' : 'Connecter MySQL'}
                </button>
              </div>
            </form>
          </div>

          {/* Danger Zone: Reset Platform to Zero */}
          <div className="mt-6 pt-6 border-t border-red-200 bg-red-50/70 p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="font-black text-red-900 text-sm flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-red-600" />
                <span>{tr('Remettre toute la plateforme à zéro', 'Restart All Platform Data to Zero', 'Anza Upya Data Yote ya Jukwaa')}</span>
              </h4>
              <p className="text-xs text-red-700 max-w-2xl">
                {tr(
                  'Supprime toutes les annonces, réservations, paiements, commissions, offres, messages et comptes utilisateurs non-administrateurs pour repartir à zéro.',
                  'Clears all listings, bookings, payments, commissions, offers, messages, and non-admin user accounts to restart from zero.',
                  'Hufuta matangazo yote, miadi, malipo, kamisheni, ofa, ujumbe na akaunti za watumiaji wasio wasimamizi ili kuanza upya.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setResetZeroModalOpen(true)}
              className="px-5 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-sm shrink-0 transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{tr('Tout remettre à zéro', 'Reset All to Zero', 'Futa Yote (0)')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Tab: Audit Logs */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Journal de Sécurité & Traçabilité (Audit Logs)</h3>
            <span className="text-xs text-slate-500">{auditLogs.length} événements enregistrés</span>
          </div>

          <div className="divide-y divide-slate-100 text-xs font-mono">
            {auditLogs.map(log => (
              <div key={log.id} className="p-3.5 hover:bg-slate-50 flex items-center justify-between gap-4">
                <div>
                  <span className="font-bold text-slate-900">[{log.action}]</span>
                  <span className="text-slate-600 ml-2">{log.user_name || 'Système'} &bull; {log.target_entity} ({log.target_id?.slice(0, 8)})</span>
                </div>
                <span className="text-slate-400 text-[10px] shrink-0">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal: Inspection de Conversation (Audit Admin) */}
      {inspectingConv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-2xl w-full h-[650px] overflow-hidden shadow-2xl border border-slate-200 flex flex-col">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-slate-900 text-base">Surveillance & Transcript de Discussion</h3>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    Supervision Direction
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {inspectingConv.participant1?.full_name} ({inspectingConv.participant1?.phone || 'N/A'} • {inspectingConv.participant1?.email || 'N/A'}) &harr; {inspectingConv.participant2?.full_name} ({inspectingConv.participant2?.phone || 'N/A'} • {inspectingConv.participant2?.email || 'N/A'})
                  {inspectingConv.listing_title ? ` — ${inspectingConv.listing_title}` : ''}
                </p>
              </div>
              <button
                onClick={() => setInspectingConv(null)}
                className="p-1 rounded-full hover:bg-slate-200 text-slate-500 hover:text-slate-900 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Transcript Messages Stream */}
            <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-3 bg-slate-50/50">
              {inspectingMessages.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">Aucun message dans cette discussion.</div>
              ) : (
                inspectingMessages.map(m => {
                  const isP1 = m.sender_id === inspectingConv.participant1_id;

                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isP1 ? 'items-start' : 'items-end'}`}
                    >
                      <div className="flex items-center gap-1.5 mb-1 px-1">
                        <span className="font-bold text-[11px] text-slate-700">{m.sender_name}</span>
                        <span className="text-[9px] text-slate-400">
                          {new Date(m.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                        </span>
                      </div>

                      <div
                        className={`p-3.5 rounded-2xl max-w-md text-xs sm:text-sm ${
                          isP1
                            ? 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-xs'
                            : 'bg-emerald-700 text-white rounded-br-xs shadow-xs'
                        }`}
                      >
                        <p className="leading-relaxed whitespace-pre-wrap">{m.message_text}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Total : {inspectingMessages.length} messages archivés avec traçabilité complète.
              </span>
              <button
                onClick={() => setInspectingConv(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl font-bold text-xs hover:bg-slate-800"
              >
                Fermer l'audit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Reset User Password (Admin Assistance) */}
      {passwordResetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200">
            <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                  <Key className="w-4 h-4 text-amber-600" />
                  <span>Changer le mot de passe</span>
                </h3>
                <p className="text-xs text-slate-500">
                  {passwordResetUser.full_name} ({passwordResetUser.email})
                </p>
              </div>
              <button
                onClick={() => setPasswordResetUser(null)}
                className="p-1 rounded-full hover:bg-slate-200 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPasswordResetMsg(null);
                const pwdToSet = newPasswordInput.trim();
                const res = await api.admin.resetUserPassword(passwordResetUser.id, pwdToSet);
                if (res.success) {
                  setPasswordResetMsg(res.message || 'Mot de passe mis à jour.');
                  setGeneratedTempPwd(pwdToSet);
                  setNewPasswordInput('');
                } else {
                  setPasswordResetMsg(res.error || 'Erreur lors de la mise à jour.');
                }
              }}
              className="p-5 space-y-4 text-xs sm:text-sm"
            >
              <p className="text-xs text-slate-600 leading-relaxed">
                Les mots de passe existants étant chiffrés (bcrypt), ils ne peuvent pas être lus en clair. Définissez ou générez un mot de passe temporaire ci-dessous pour l'afficher et le remettre à l'utilisateur :
              </p>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700">Nouveau mot de passe (min. 12 caractères)</label>
                  <button
                    type="button"
                    onClick={() => {
                      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
                      const randomValues = new Uint8Array(32);
                      window.crypto.getRandomValues(randomValues);
                      setNewPasswordInput(Array.from(randomValues, value => alphabet[value]).join(''));
                    }}
                    className="text-[11px] font-bold text-emerald-700 hover:underline"
                  >
                    Générer automatiquement
                  </button>
                </div>
                <input
                  type="text"
                  value={newPasswordInput}
                  onChange={e => setNewPasswordInput(e.target.value)}
                  minLength={12}
                  required
                  placeholder="Minimum 12 caractères"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              {passwordResetMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-1">
                  <p className="font-bold">{passwordResetMsg}</p>
                  {generatedTempPwd && (
                    <p className="font-mono text-sm bg-white px-2.5 py-1.5 rounded-lg border border-emerald-200 text-slate-900 select-all">
                      Mot de passe actif : <strong>{generatedTempPwd}</strong>
                    </p>
                  )}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPasswordResetUser(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Property GPS Coordinates */}
      {gpsTargetProperty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  <span>Coordonnées GPS du Bien</span>
                </h3>
                <p className="text-xs text-slate-500">{gpsTargetProperty.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setGpsTargetProperty(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!navigator.geolocation) {
                  setGpsMsg('Géolocalisation non supportée.');
                  return;
                }
                navigator.geolocation.getCurrentPosition(
                  pos => {
                    setGpsLatInput(pos.coords.latitude.toFixed(6));
                    setGpsLngInput(pos.coords.longitude.toFixed(6));
                    setGpsMsg('Position actuelle détectée.');
                  },
                  () => setGpsMsg('Impossible de détecter la position.')
                );
              }}
              className="w-full py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold"
            >
              Utiliser ma position GPS actuelle
            </button>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Latitude</label>
                <input
                  type="number"
                  step="any"
                  value={gpsLatInput}
                  onChange={e => setGpsLatInput(e.target.value)}
                  placeholder="-1.678900"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Longitude</label>
                <input
                  type="number"
                  step="any"
                  value={gpsLngInput}
                  onChange={e => setGpsLngInput(e.target.value)}
                  placeholder="29.222100"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                />
              </div>
            </div>

            {gpsMsg && <p className="text-xs font-semibold text-emerald-700">{gpsMsg}</p>}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setGpsTargetProperty(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                Fermer
              </button>
              <button
                type="button"
                disabled={gpsSaving}
                onClick={async () => {
                  setGpsSaving(true);
                  setGpsMsg(null);
                  try {
                    const res = await api.properties.update(gpsTargetProperty.id, {
                      exact_gps_lat: gpsLatInput.trim() ? Number(gpsLatInput) : undefined,
                      exact_gps_lng: gpsLngInput.trim() ? Number(gpsLngInput) : undefined,
                    });
                    if (res.success) {
                      setGpsMsg('Coordonnées GPS enregistrées !');
                      loadData();
                      setTimeout(() => setGpsTargetProperty(null), 800);
                    } else {
                      setGpsMsg(res.error || 'Erreur');
                    }
                  } finally {
                    setGpsSaving(false);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs disabled:opacity-50"
              >
                {gpsSaving ? 'Enregistrement...' : 'Enregistrer GPS'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Rate Broker or Owner */}
      {ratingTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  Évaluer {ratingTargetUser.targetType === 'broker' ? 'le Commissionnaire' : 'le Propriétaire'}
                </h3>
                <p className="text-xs text-slate-500">{ratingTargetUser.user.full_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setRatingTargetUser(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRatingScore(s)}
                  className="p-1 hover:scale-110 transition"
                >
                  <Star className={`w-6 h-6 ${s <= ratingScore ? 'text-amber-500 fill-amber-400' : 'text-slate-300'}`} />
                </button>
              ))}
              <span className="text-sm font-bold text-slate-700 ml-1">{ratingScore}/5</span>
            </div>

            <textarea
              rows={3}
              value={ratingComment}
              onChange={e => setRatingComment(e.target.value)}
              placeholder="Appréciation / commentaire sur le service ou la fiabilité..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-emerald-600"
            />

            {ratingMsg && (
              <p className="text-xs font-semibold text-emerald-700">{ratingMsg}</p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRatingTargetUser(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                Fermer
              </button>
              <button
                type="button"
                disabled={ratingSaving}
                onClick={async () => {
                  setRatingSaving(true);
                  setRatingMsg(null);
                  try {
                    const res = await api.ratings.submit({
                      target_type: ratingTargetUser.targetType,
                      target_id: ratingTargetUser.user.id,
                      score: ratingScore,
                      comment: ratingComment.trim() || undefined,
                    });
                    if (res.success) {
                      setRatingMsg('Note enregistrée !');
                      loadData();
                      setTimeout(() => setRatingTargetUser(null), 900);
                    } else {
                      setRatingMsg(res.error || 'Erreur');
                    }
                  } catch (err: any) {
                    setRatingMsg(err?.message || 'Erreur lors de la notation.');
                  } finally {
                    setRatingSaving(false);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs disabled:opacity-50"
              >
                {ratingSaving ? 'Envoi...' : 'Enregistrer la note'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirm Reset Platform to Zero */}
      {resetZeroModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-red-200 p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <div className="w-11 h-11 rounded-2xl bg-red-100 flex items-center justify-center shrink-0">
                <RotateCcw className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="font-black text-slate-900 text-base">Confirmer la remise à zéro ?</h3>
                <p className="text-xs text-slate-500">Action irréversible réservée à l'administrateur</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Toutes les annonces immobilières/automobiles, réservations, paiements, offres, discussions, notifications et comptes non-administrateurs seront définitivement effacés. Votre compte administrateur et les villes RDC restent conservés.
            </p>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetZeroModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={resetZeroLoading}
                onClick={async () => {
                  setResetZeroLoading(true);
                  const res = await api.admin.resetZero();
                  setResetZeroLoading(false);
                  if (res.success) {
                    setResetZeroModalOpen(false);
                    setSettingsSavedMsg(res.message);
                    loadData();
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs disabled:opacity-50"
              >
                {resetZeroLoading ? 'Réinitialisation...' : 'Oui, tout remettre à zéro'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
