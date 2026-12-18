import React, { useState } from 'react';
import { BookingType, PaymentMethod } from '../types';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { CopyButton } from './CopyButton';
import {
  Calendar,
  Clock,
  Phone,
  ShieldCheck,
  CheckCircle2,
  X,
  AlertCircle
} from 'lucide-react';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingType: BookingType;
  listingType: 'property' | 'vehicle';
  listingId: string;
  listingTitle: string;
  feeAmount: number;
  onSuccess?: () => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  bookingType,
  listingType,
  listingId,
  listingTitle,
  feeAmount,
  onSuccess
}) => {
  const { user } = useAuth();
  const { formatPrice } = useApp();

  const [date, setDate] = useState<string>(
    new Date(Date.now() + 86400000).toISOString().split('T')[0]
  );
  const [timeSlot, setTimeSlot] = useState<string>('14:00 - 15:00');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('airtel_money');
  const [phone, setPhone] = useState<string>(user?.phone || '+243');
  const [notes, setNotes] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<any | null>(null);
  const [txProofSending, setTxProofSending] = useState(false);
  const [txProofDone, setTxProofDone] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setError(null);
      setSuccessData(null);
      setTxProofDone(null);
      setTxProofSending(false);
      setLoading(false);
    }
  }, [isOpen]);

  // Auto-poll gateway confirmation after a Mobile Money push is sent.
  // This hook must stay above the early return so hook order is stable when
  // the modal opens and closes.
  React.useEffect(() => {
    if (
      !isOpen ||
      !successData?.payment?.payment?.id ||
      successData.payment.payment.status === 'confirmed' ||
      successData.payment.payment.status === 'failed'
    ) return;
    const status = successData.payment.providerStatus;
    if (!['pawapay_push_sent', 'unipay_pending'].includes(status)) return;
    const gatewayLabel = status.startsWith('unipay') ? 'UniPayCongo' : 'PawaPay';

    let attempts = 0;
    const interval = setInterval(async () => {
      attempts += 1;
      if (attempts > 30) {
        clearInterval(interval);
        return;
      }
      try {
        const s = await api.payments.syncStatus(successData.payment.payment.id);
        if (s.payment?.status === 'confirmed') {
          setSuccessData((prev: any) => prev ? {
            ...prev,
            payment: { ...prev.payment, payment: s.payment }
          } : prev);
          setTxProofDone(`Déduction Mobile Money confirmée (${gatewayLabel}) ! Réservation validée.`);
          if (onSuccess) onSuccess();
          clearInterval(interval);
        } else if (s.payment?.status === 'failed') {
          setSuccessData((prev: any) => prev ? {
            ...prev,
            payment: { ...prev.payment, payment: s.payment }
          } : prev);
          setError(`Déduction refusée ou expirée (${s.unipayStatus || s.pawapayStatus || 'FAILED'}). Vous pouvez réessayer.`);
          clearInterval(interval);
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [isOpen, successData, txProofDone]);

  if (!isOpen) return null;

  const providerStatus = successData?.payment?.providerStatus || '';
  const isUnipay = providerStatus.startsWith('unipay');
  const isUnipayPending = providerStatus === 'unipay_pending';
  const isUnipaySandbox = providerStatus === 'unipay_sandbox';
  const isPawaPayPending = providerStatus === 'pawapay_push_sent';
  const isOnlineGateway = providerStatus.startsWith('unipay') || providerStatus.startsWith('pawapay');

  const timeSlots = [
    '09:00 - 10:00',
    '11:00 - 12:00',
    '14:00 - 15:00',
    '16:00 - 17:00'
  ];

  const bookingTitles: Record<BookingType, string> = {
    property_visit: 'Réserver une Visite Immobilière',
    vehicle_inspection: 'Demander une Inspection Véhicule',
    test_drive: 'Réserver un Essai Routier'
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('Veuillez vous connecter pour planifier un rendez-vous');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await api.bookings.create({
        booking_type: bookingType,
        listing_type: listingType,
        listing_id: listingId,
        scheduled_date: date,
        scheduled_time_slot: timeSlot,
        customer_notes: notes,
        payment_method: paymentMethod,
        customer_phone: phone
      });

      if (res.success) {
        setSuccessData(res);
        if (onSuccess) onSuccess();
      } else {
        setError(res.error || 'Erreur lors de la réservation');
      }
    } catch {
      setError('Impossible de joindre le serveur de réservation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[92vh]">
        
        {/* Header - Bright Theme */}
        <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider block mb-0.5">
              Les Commissionaires
            </span>
            <h3 className="font-black text-slate-900 text-base sm:text-lg">
              {bookingTitles[bookingType]}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-200 text-slate-500 hover:text-slate-900 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          {successData ? (
            <div className="text-center py-6">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h4 className="text-xl font-bold text-slate-900 mb-2">
                Demande de Rendez-vous Enregistrée !
              </h4>
              <p className="text-sm text-slate-600 mb-4 max-w-sm mx-auto">
                Votre demande a été transmise au commissionnaire agréé. Référence :{' '}
                <strong className="text-slate-900 font-mono">
                  {successData.booking?.id?.slice(0, 8).toUpperCase()}
                </strong>
              </p>

              {successData.payment && (
                <div className="bg-slate-50 p-4 rounded-xl text-left border border-slate-200 mb-6 text-xs space-y-2.5">
                  <div className="flex items-start justify-between gap-2 font-bold text-slate-900">
                    <span className="shrink-0">Référence Paiement :</span>
                    <div className="flex flex-wrap items-center justify-end gap-2 min-w-0">
                      <span className="text-emerald-700 font-mono break-all text-right">
                        {successData.payment.payment?.provider_reference || '—'}
                      </span>
                      <CopyButton
                        text={successData.payment.payment?.provider_reference}
                        label="Copier"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100 font-bold text-[10px]"
                      />
                    </div>
                  </div>
                  {!isOnlineGateway && (successData.payment.receiverNumber || successData.payment.payment?.payment_method === 'airtel_money') && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold text-red-700 uppercase block">Numéro de réception ({successData.payment.ussdCode || '*501#'})</span>
                        <span className="font-mono font-black text-red-900 text-sm">
                          {successData.payment.receiverNumber || '+243999228985'}
                        </span>
                      </div>
                      <CopyButton
                        text={successData.payment.receiverNumber || '+243999228985'}
                        label="Copier"
                        className="px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-700 font-bold text-[10px] hover:bg-red-100"
                      />
                    </div>
                  )}
                  <p className="text-slate-600">{successData.payment.instructions}</p>

                  {['airtel_money', 'mpesa', 'orange_money'].includes(successData.payment.payment?.payment_method) && !txProofDone && successData.payment.payment?.id && (
                    <button
                      type="button"
                      disabled={txProofSending}
                      onClick={async () => {
                        setTxProofSending(true);
                        try {
                          const cRes = await api.payments.createCheckout({
                            payment_id: successData.payment.payment.id,
                            return_url: window.location.origin + '/#/dashboard?tab=bookings'
                          });
                          if (cRes.success && cRes.redirectUrl) {
                            window.open(cRes.redirectUrl, '_blank', 'noopener,noreferrer');
                          } else {
                            setError(cRes.error || 'PawaPay Checkout indisponible en local (IP allowlist). Utilisez le déploiement en ligne.');
                          }
                        } finally {
                          setTxProofSending(false);
                        }
                      }}
                      className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs disabled:opacity-50"
                    >
                      Payer via PawaPay Checkout (Page sécurisée)
                    </button>
                  )}

                  {(isPawaPayPending || isUnipayPending) && !txProofDone && successData.payment.payment?.id && (
                    <button
                      type="button"
                      disabled={txProofSending}
                      onClick={async () => {
                        setTxProofSending(true);
                        try {
                          const s = await api.payments.syncStatus(successData.payment.payment.id);
                          if (s.payment?.status === 'confirmed') {
                            setSuccessData((prev: any) => prev ? {
                              ...prev,
                              payment: { ...prev.payment, payment: s.payment }
                            } : prev);
                            setTxProofDone(`${isUnipay ? 'UniPayCongo' : 'PawaPay'} confirmé. La visite doit maintenant être validée par le commissionnaire ou l’administration.`);
                          } else {
                            setError(`Statut ${isUnipay ? 'UniPayCongo' : 'PawaPay'} actuel : ${s.unipayStatus || s.pawapayStatus || 'EN ATTENTE'}. Validez sur votre téléphone puis réessayez.`);
                          }
                        } finally {
                          setTxProofSending(false);
                        }
                      }}
                      className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs disabled:opacity-50"
                    >
                      {txProofSending ? 'Vérification...' : isUnipay ? 'Vérifier la confirmation UniPayCongo' : 'Vérifier la confirmation PawaPay'}
                    </button>
                  )}

                  {/* BetPawa-Style 3-Step Mobile Money Deduction Tracker */}
                  <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
                    <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                      <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                        1. Demande envoyée ✓
                      </div>
                      <div className={`p-2 rounded-lg border font-bold ${
                        txProofDone || successData.payment.payment?.status === 'confirmed'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : successData.payment.payment?.status === 'failed'
                          ? 'bg-red-50 border-red-200 text-red-700'
                          : 'bg-amber-50 border-amber-200 text-amber-800 animate-pulse'
                      }`}>
                        2. {successData.payment.payment?.status === 'failed' ? 'PIN refusé ✕' : 'Validation PIN'}
                      </div>
                      <div className={`p-2 rounded-lg border font-bold ${
                        txProofDone || successData.payment.payment?.status === 'confirmed'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-100 border-slate-200 text-slate-500'
                      }`}>
                        3. {txProofDone || successData.payment.payment?.status === 'confirmed' ? 'Déduit & Validé ✓' : 'Confirmation'}
                      </div>
                    </div>

                    {txProofDone || successData.payment.payment?.status === 'confirmed' ? (
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold text-xs">
                        {txProofDone || 'Déduction Mobile Money confirmée via PawaPay !'}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-600">
                        {isPawaPayPending
                          ? 'Entrez votre code PIN Mobile Money sur votre téléphone. La validation se fait automatiquement après déduction.'
                          : 'Approuvez la demande sur votre téléphone ou utilisez PawaPay Checkout ci-dessus.'}
                      </p>
                    )}

                    {successData.payment.payment?.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => {
                          setSuccessData(null);
                          setError(null);
                        }}
                        className="w-full py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
                      >
                        Réessayer le paiement
                      </button>
                    )}
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 flex items-center gap-2 text-xs mb-4 text-left">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-xs mb-6 text-left flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  <strong>Protection de l'adresse :</strong> Les coordonnées GPS exactes et le contact direct vous seront déverrouillés après confirmation du paiement et validation de la visite par le commissionnaire ou l’administration.
                </span>
              </div>

              <button
                onClick={onClose}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition shadow-sm"
              >
                Fermer
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
              
              {/* Listing Title Preview */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[11px] text-slate-400 block mb-0.5">Pour le bien / véhicule :</span>
                <p className="font-bold text-slate-900 truncate">{listingTitle}</p>
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 flex items-center gap-2 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Date & Time Slot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Date souhaitée
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={date}
                      min={new Date().toISOString().split('T')[0]}
                      onChange={e => setDate(e.target.value)}
                      required
                      className="w-full pl-3 pr-2 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Créneau horaire
                  </label>
                  <select
                    value={timeSlot}
                    onChange={e => setTimeSlot(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                  >
                    {timeSlots.map(slot => (
                      <option key={slot} value={slot}>{slot}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Phone number with Live DRC Carrier Detection */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700">
                    Numéro Mobile Money (RDC) *
                  </label>
                  {(() => {
                    const d = phone.replace(/[^0-9]/g, '');
                    const p = d.startsWith('243') ? d.slice(3, 5) : d.startsWith('0') ? d.slice(1, 3) : d.slice(0, 2);
                    const carrier =
                      ['97', '98', '99'].includes(p) ? { name: 'Airtel Money', cls: 'bg-red-100 text-red-700' } :
                      ['81', '82', '83'].includes(p) ? { name: 'Vodacom M-Pesa', cls: 'bg-rose-100 text-rose-800' } :
                      ['84', '85', '89'].includes(p) ? { name: 'Orange Money', cls: 'bg-orange-100 text-orange-800' } :
                      null;
                    return carrier ? (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${carrier.cls}`}>
                        {carrier.name} détecté
                      </span>
                    ) : null;
                  })()}
                </div>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="+243 99..."
                    required
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* DRC Payment Method Selection */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-semibold text-slate-700">
                    Frais de dossier / déplacement du commissionnaire
                  </label>
                  <span className="font-black text-emerald-700 text-sm">
                    {formatPrice(feeAmount, 'USD')}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('airtel_money')}
                    className="p-3 rounded-xl border-2 border-emerald-600 bg-emerald-50 text-emerald-900 font-bold text-center transition flex items-center justify-between"
                  >
                    <div className="text-left">
                      <span className="text-emerald-700 font-black text-xs block">PAWAPAY — PAIEMENT MOBILE MONEY</span>
                      <span className="text-[11px] text-slate-600 font-medium">Airtel Money • Vodacom M-Pesa • Orange Money</span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                      Prélèvement direct
                    </span>
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 mt-1.5">
                  Le montant est déduit directement de votre compte Mobile Money via PawaPay après saisie de votre code PIN.
                </p>
              </div>

              {/* Notes */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Notes ou instructions particulières (Optionnel)
                </label>
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Ex: Préfère être appelé 30 minutes avant le rendez-vous..."
                  rows={2}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 text-xs resize-none"
                />
              </div>

              {/* Privacy Notice */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-500 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Pour la sécurité des propriétaires et la sérénité des transactions, les commissionnaires officiels Cross Pixel vous accompagnent physiquement sur place.
                </span>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition shadow-md disabled:opacity-50"
              >
                {loading ? 'Traitement en cours...' : `Confirmer la réservation (${formatPrice(feeAmount, 'USD')})`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
