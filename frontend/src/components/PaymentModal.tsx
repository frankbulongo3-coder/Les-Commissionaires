import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { Currency, PaymentMethod, PaymentRecord } from '../types';
import { CopyButton } from './CopyButton';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Image as ImageIcon,
  Loader2,
  Phone,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X
} from 'lucide-react';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId?: string;
  amount: number;
  currency?: Currency;
  payment?: PaymentRecord | null;
  onPaymentSuccess?: (payment: PaymentRecord) => void;
  onRefresh?: () => void;
}

interface PaymentDisplay {
  payment: PaymentRecord;
  instructions?: string;
  providerStatus?: string;
  receiverNumber?: string;
  ussdCode?: string;
}

const PAYMENT_METHODS: Array<{
  id: PaymentMethod;
  label: string;
  note: string;
}> = [
  { id: 'mpesa', label: 'Vodacom M-Pesa', note: 'Mobile Money' },
  { id: 'airtel_money', label: 'Airtel Money', note: 'Mobile Money' },
  { id: 'orange_money', label: 'Orange Money', note: 'Mobile Money' },
  { id: 'bank_transfer', label: 'Virement bancaire', note: 'Banque' },
  { id: 'cash_agency', label: 'Paiement à l’agence', note: 'Espèces / agence' }
];

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  mpesa: 'Vodacom M-Pesa',
  airtel_money: 'Airtel Money',
  orange_money: 'Orange Money',
  bank_transfer: 'Virement bancaire',
  cash_agency: 'Paiement à l’agence'
};

function buildPaymentDisplay(payment: PaymentRecord): PaymentDisplay {
  const meta = payment.metadata || {};
  return {
    payment,
    instructions: meta.instructions,
    providerStatus: meta.provider_status ||
      (meta.unipay
        ? (meta.unipay.sandbox ? 'unipay_sandbox' : 'unipay_pending')
        : payment.status === 'processing'
          ? 'processing'
          : 'manual'),
    receiverNumber: meta.receiver_number,
    ussdCode: meta.ussd_code
  };
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  bookingId,
  amount,
  currency = 'USD',
  payment,
  onPaymentSuccess,
  onRefresh
}) => {
  const { formatPrice } = useApp();
  const { user } = useAuth();

  const [method, setMethod] = useState<PaymentMethod>('airtel_money');
  const [phone, setPhone] = useState(user?.phone || '+243');
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [paymentData, setPaymentData] = useState<PaymentDisplay | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const [proofCode, setProofCode] = useState('');
  const [proofFiles, setProofFiles] = useState<File[]>([]);
  const [proofPreviews, setProofPreviews] = useState<string[]>([]);
  const [proofSending, setProofSending] = useState(false);
  const [proofDone, setProofDone] = useState<string | null>(null);
  const [publicSettings, setPublicSettings] = useState<any | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMethod('airtel_money');
    setPhone(user?.phone || '+243');
    setError(null);
    setStatusNote(null);
    setProofCode('');
    setProofFiles([]);
    setProofDone(null);
    setLoading(false);
    setVerifying(false);
    if (payment) {
      setPaymentData(buildPaymentDisplay(payment));
      setConfirmed(payment.status === 'confirmed');
    } else {
      setPaymentData(null);
      setConfirmed(false);
    }
    api.settings.getPublic()
      .then(res => { if (res.success && res.settings) setPublicSettings(res.settings); })
      .catch(() => {});
  }, [isOpen, payment?.id]);

  useEffect(() => {
    const previews = proofFiles.map(file => URL.createObjectURL(file));
    setProofPreviews(previews);
    return () => previews.forEach(url => URL.revokeObjectURL(url));
  }, [proofFiles]);

  useEffect(() => {
    if (
      !paymentData?.payment?.id ||
      !paymentData?.providerStatus ||
      !(paymentData.providerStatus.startsWith('unipay') || paymentData.providerStatus.startsWith('pawapay')) ||
      paymentData.providerStatus === 'unipay_sandbox' ||
      confirmed
    ) {
      return;
    }

    let attempts = 0;
    const interval = setInterval(async () => {
      attempts += 1;
      if (attempts > 75) {
        clearInterval(interval);
        return;
      }
      try {
        const res = await api.payments.syncStatus(paymentData.payment.id);
        if (res.payment?.status === 'confirmed') {
          setPaymentData(prev => prev ? { ...prev, payment: res.payment } : prev);
          setConfirmed(true);
          setStatusNote(null);
          if (onPaymentSuccess) onPaymentSuccess(res.payment);
          if (onRefresh) onRefresh();
          clearInterval(interval);
        } else if (res.payment?.status === 'failed') {
          setError('Le paiement en ligne a échoué ou a été annulé. Vous pouvez envoyer une preuve ou réessayer.');
          clearInterval(interval);
        }
      } catch {
        // The next poll retries automatically.
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [paymentData?.payment?.id, paymentData?.providerStatus, confirmed]);

  if (!isOpen) return null;

  const isOnlineStatus = Boolean(
    paymentData?.providerStatus &&
    (paymentData.providerStatus.startsWith('unipay') || paymentData.providerStatus.startsWith('pawapay'))
  );
  const isSandbox = paymentData?.providerStatus === 'unipay_sandbox';

  const fallbackInstructions = (display: PaymentDisplay): string => {
    const ref = display.payment.provider_reference || display.payment.id;
    switch (display.payment.payment_method) {
      case 'mpesa':
        return `Composez *1222# (Vodacom M-Pesa) ou utilisez le menu M-Pesa et envoyez ` +
          `${formatPrice(display.payment.amount, display.payment.currency)} au ` +
          `${display.receiverNumber || publicSettings?.mpesa_number || '+243810000001'} avec la référence ${ref}.`;
      case 'airtel_money':
        return `Composez *501# (Airtel Money) et envoyez ` +
          `${formatPrice(display.payment.amount, display.payment.currency)} au ` +
          `${display.receiverNumber || publicSettings?.airtel_money_number || '+243999228985'} avec la référence ${ref}.`;
      case 'orange_money':
        return `Composez *144# (Orange Money) et envoyez ` +
          `${formatPrice(display.payment.amount, display.payment.currency)} au ` +
          `${display.receiverNumber || publicSettings?.orange_money_number || '+243890000001'} avec la référence ${ref}.`;
      case 'bank_transfer':
        return `Effectuez le virement bancaire avec la communication obligatoire ${ref}. ` +
          `Puis envoyez votre preuve de paiement ci-dessous.`;
      default:
        return `Présentez-vous à l’agence Cross Pixel avec la référence ${ref}, ` +
          `puis envoyez votre preuve de paiement ci-dessous.`;
    }
  };

  const handleInitiate = async (e: React.FormEvent) => {
    e.preventDefault();
    const needsPhone = ['mpesa', 'airtel_money', 'orange_money'].includes(method);
    if (needsPhone && (!phone.trim() || phone.replace(/\D/g, '').length < 9)) {
      setError('Veuillez saisir un numéro de téléphone RDC valide pour le paiement Mobile Money.');
      return;
    }
    setLoading(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await api.payments.initiate({
        booking_id: bookingId,
        amount,
        currency,
        payment_method: method,
        customer_phone: phone
      });
      if (res.success && res.payment) {
        setPaymentData({
          payment: res.payment,
          instructions: res.instructions,
          providerStatus: res.providerStatus,
          receiverNumber: res.receiverNumber,
          ussdCode: res.ussdCode
        });
        if (res.payment.status === 'confirmed') {
          setConfirmed(true);
          if (onPaymentSuccess) onPaymentSuccess(res.payment);
        }
      } else {
        setError(res.error || 'Impossible d’initier le paiement. Vérifiez les informations et réessayez.');
      }
    } catch {
      setError('Erreur réseau lors de l’initiation du paiement. Vérifiez votre connexion et réessayez.');
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    if (!paymentData?.payment?.id) return;
    setVerifying(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await api.payments.syncStatus(paymentData.payment.id);
      if (res.payment?.status === 'confirmed') {
        setPaymentData(prev => prev ? { ...prev, payment: res.payment } : prev);
        setConfirmed(true);
        if (onPaymentSuccess) onPaymentSuccess(res.payment);
        if (onRefresh) onRefresh();
      } else if (res.payment?.status === 'failed') {
        setError('Le paiement a échoué ou a été annulé. Vous pouvez envoyer une preuve de paiement.');
      } else if (res.unipayStatus || res.pawapayStatus) {
        setStatusNote(`Statut actuel : ${res.unipayStatus || res.pawapayStatus}`);
      } else {
        setStatusNote('Paiement toujours en attente de confirmation.');
      }
    } catch {
      setError('Impossible de vérifier le statut pour le moment. Réessayez dans quelques instants.');
    } finally {
      setVerifying(false);
    }
  };

  const handleProofFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    const remaining = Math.max(0, 3 - proofFiles.length);
    if (remaining === 0) {
      setError('Vous pouvez joindre jusqu’à 3 captures d’écran.');
      e.target.value = '';
      return;
    }
    setProofFiles(prev => [...prev, ...selected.slice(0, remaining)]);
    setError(null);
    e.target.value = '';
  };

  const handleSubmitProof = async () => {
    if (!paymentData?.payment?.id) return;
    if (!proofCode.trim() && proofFiles.length === 0) {
      setError('Saisissez le code/ID de transaction ou joignez une capture d’écran de votre paiement.');
      return;
    }
    setProofSending(true);
    setError(null);
    try {
      let proofUrls: string[] = [];
      if (proofFiles.length > 0) {
        const uploadRes = await api.uploadImages(proofFiles);
        if (!uploadRes.success || !Array.isArray(uploadRes.urls) || uploadRes.urls.length === 0) {
          setError(uploadRes.error || 'Impossible de téléverser la capture d’écran. Réessayez.');
          return;
        }
        proofUrls = uploadRes.urls;
      }
      const res = await api.payments.submitProof({
        payment_id: paymentData.payment.id,
        tx_reference: proofCode.trim() || undefined,
        proof_image_urls: proofUrls
      });
      if (res.success) {
        setProofDone(res.message || 'Preuve envoyée. L’administration va vérifier votre paiement.');
        setProofCode('');
        setProofFiles([]);
        if (res.payment) {
          setPaymentData(prev => prev ? { ...prev, payment: res.payment } : prev);
        }
        if (onRefresh) onRefresh();
      } else {
        setError(res.error || 'Impossible d’envoyer la preuve de paiement.');
      }
    } catch {
      setError('Erreur réseau lors de l’envoi de la preuve. Vérifiez votre connexion et réessayez.');
    } finally {
      setProofSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[94vh]">

        {/* Header */}
        <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-black text-slate-900 text-base sm:text-lg">
              {confirmed ? 'Paiement Confirmé' : 'Paiement Sécurisé RDC'}
            </h3>
            <p className="text-xs text-emerald-700 font-semibold">
              Mobile Money, virement ou agence • Preuve par capture d’écran acceptée
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-200 text-slate-500 hover:text-slate-900 transition"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 text-xs sm:text-sm overflow-y-auto flex-1">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 flex items-start gap-2 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {confirmed ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div>
                <h4 className="text-lg font-bold text-slate-900">Paiement confirmé</h4>
                <p className="text-xs text-slate-600 mt-1">
                  Le paiement a été confirmé. La demande de visite doit maintenant être validée par le
                  commissionnaire ou l’administration pour débloquer les coordonnées.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-sm shadow-sm transition"
              >
                Fermer
              </button>
            </div>
          ) : paymentData ? (
            <>
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                      Référence de paiement
                    </span>
                    <span className="font-mono font-black text-emerald-950 text-sm break-all">
                      {paymentData.payment.provider_reference || paymentData.payment.id}
                    </span>
                  </div>
                  <CopyButton
                    text={paymentData.payment.provider_reference || paymentData.payment.id}
                    label="Copier"
                    title="Copier la référence de paiement"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100 font-bold text-[11px] shrink-0"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                  <span className="px-2 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-900">
                    {formatPrice(paymentData.payment.amount, paymentData.payment.currency)}
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-900">
                    {PAYMENT_METHOD_LABELS[paymentData.payment.payment_method] || paymentData.payment.payment_method}
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-emerald-600 text-white uppercase">
                    {paymentData.payment.status}
                  </span>
                </div>
                {paymentData.payment.proof_urls && paymentData.payment.proof_urls.length > 0 && (
                  <p className="text-[11px] text-emerald-800 font-semibold">
                    Une preuve de paiement a déjà été envoyée ({paymentData.payment.proof_urls.length} capture(s)).
                  </p>
                )}
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-700 space-y-2">
                <p className="font-bold text-slate-900">Instructions de paiement</p>
                <p className="leading-relaxed">
                  {paymentData.instructions || fallbackInstructions(paymentData)}
                </p>
                {paymentData.receiverNumber && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold text-red-700 uppercase block">
                        Numéro de réception {paymentData.ussdCode ? `(${paymentData.ussdCode})` : ''}
                      </span>
                      <span className="font-mono font-black text-red-900 text-sm">{paymentData.receiverNumber}</span>
                    </div>
                    <CopyButton
                      text={paymentData.receiverNumber}
                      label="Copier"
                      title="Copier le numéro de réception"
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 font-bold text-[10px] hover:bg-red-100"
                    />
                  </div>
                )}
                {isOnlineStatus && (
                  <p className={`p-2.5 rounded-xl text-[11px] font-semibold ${
                    isSandbox
                      ? 'bg-amber-50 border border-amber-200 text-amber-800'
                      : 'bg-blue-50 border border-blue-200 text-blue-800'
                  }`}>
                    {isSandbox
                      ? 'Compte de paiement en mode test : aucun débit réel. Envoyez votre preuve ou utilisez le paiement manuel.'
                      : 'Paiement en ligne envoyé. Confirmez sur votre téléphone ; le statut se met à jour automatiquement.'}
                  </p>
                )}
              </div>

              {statusNote && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-800 text-xs font-semibold">
                  {statusNote}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {isOnlineStatus && (
                  <>
                    <button
                      type="button"
                      onClick={handleSync}
                      disabled={verifying}
                      className="flex-1 min-w-[140px] py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                      <span>{verifying ? 'Vérification...' : 'Vérifier le statut'}</span>
                    </button>
                    <span className="self-center text-[10px] text-slate-500 font-semibold">
                      Suivi automatique actif
                    </span>
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Envoyer une preuve de paiement</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Saisissez l’ID de transaction reçu par SMS et/ou joignez une capture d’écran.
                    L’administration vérifie ensuite votre paiement.
                  </p>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Code / ID de transaction (optionnel)
                  </label>
                  <input
                    type="text"
                    value={proofCode}
                    onChange={e => setProofCode(e.target.value)}
                    placeholder="Ex: MP241215.1234.A98765"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-xs focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Capture d’écran du paiement
                  </label>
                  <label className="flex items-center justify-center gap-2 w-full py-3 px-3 rounded-xl border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/40 cursor-pointer text-xs font-bold text-slate-600">
                    <Upload className="w-4 h-4 text-emerald-600" />
                    <span>Ajouter une capture (jusqu’à 3)</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={handleProofFileSelect}
                    />
                  </label>
                  {proofPreviews.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {proofPreviews.map((preview, index) => (
                        <div key={preview} className="relative w-20 h-16 rounded-lg overflow-hidden border border-slate-200">
                          <img src={preview} alt={`Preuve ${index + 1}`} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setProofFiles(prev => prev.filter((_, i) => i !== index))}
                            className="absolute top-1 right-1 p-1 rounded-full bg-red-600 text-white"
                            aria-label="Retirer la capture"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {proofFiles.length > 0 && (
                    <p className="text-[10px] text-slate-500 mt-1.5 flex items-center gap-1">
                      <ImageIcon className="w-3 h-3" />
                      {proofFiles.length} capture(s) prête(s) à être envoyée(s)
                    </p>
                  )}
                </div>

                {proofDone && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{proofDone}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSubmitProof}
                  disabled={proofSending || (!proofCode.trim() && proofFiles.length === 0)}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition shadow-md disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {proofSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>{proofSending ? 'Envoi de la preuve...' : 'Envoyer ma preuve de paiement'}</span>
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleInitiate} className="space-y-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Montant à régler</label>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl font-black text-lg text-emerald-700">
                  {formatPrice(amount, currency)}
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1.5">
                  Mode de paiement
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PAYMENT_METHODS.map(option => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setMethod(option.id)}
                      className={`p-2.5 rounded-xl border text-center transition ${
                        method === option.id
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <span className="block text-[11px] leading-tight">{option.label}</span>
                      <span className="block text-[9px] text-slate-500 mt-0.5">{option.note}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Numéro de téléphone payeur
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="+243 99..."
                    required={['mpesa', 'airtel_money', 'orange_money'].includes(method)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 text-xs sm:text-sm"
                  />
                </div>
                <p className="text-[10px] text-slate-500 mt-1.5">
                  Pour Airtel Money / Orange Money, une demande de paiement en ligne peut être envoyée sur ce numéro.
                </p>
              </div>

              <div className="flex items-start gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-500">
                <CreditCard className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Le paiement en ligne et la preuve par capture d’écran sont disponibles.
                  Votre rendez-vous et les coordonnées protégées seront débloqués après confirmation
                  du paiement et validation de la visite par le commissionnaire ou l’administration.
                </span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition shadow-md disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                <span>{loading ? 'Initialisation du paiement...' : 'Continuer vers le paiement'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
