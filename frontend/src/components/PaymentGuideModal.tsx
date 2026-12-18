import React from 'react';
import { useApp } from '../context/AppContext';
import {
  BookOpen,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Smartphone,
  UserCheck,
  Wallet,
  X
} from 'lucide-react';

interface PaymentGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FRENCH_SECTIONS = [
  {
    title: '1. Pour les clients',
    icon: Smartphone,
    items: [
      'Ouvrez Mon espace → Paiements, puis cliquez sur « Payer maintenant » à côté d’un rendez-vous.',
      'Choisissez un moyen adapté à la RDC : Airtel Money, Orange Money, Vodacom M-Pesa, virement bancaire ou paiement à l’agence.',
      'Paiement en ligne : saisissez votre numéro puis validez la demande avec votre code PIN sur votre téléphone. Le statut se met à jour automatiquement.',
      'Paiement manuel : payez avec la référence et le numéro affichés, puis envoyez l’ID de transaction et/ou une capture d’écran (3 maximum).',
      'Conservez la référence de paiement : elle permet de retrouver et vérifier facilement le dossier.',
      'Une fois le paiement confirmé, la visite doit être validée par le commissionnaire ou l’administration avant le déblocage des coordonnées.'
    ]
  },
  {
    title: '2. Pour les commissionnaires / brokers',
    icon: UserCheck,
    items: [
      'Vous recevez une notification dès que le paiement du client est confirmé.',
      'Ouvrez Mes Rendez-vous : la visite payée affiche « Paiement confirmé — en attente de validation ».',
      'Cliquez sur « Valider la visite ». Seul le commissionnaire assigné ou un administrateur peut valider.',
      'La validation débloque les coordonnées protégées et enregistre la commission de l’agent.'
    ]
  },
  {
    title: '3. Pour l’administration',
    icon: ShieldCheck,
    items: [
      'Admin → Paiements & Preuves : vérifiez la référence, les captures d’écran et l’ID de transaction.',
      'Confirmez le paiement après vérification, ou rejetez-le si la preuve est invalide.',
      'Admin → Rendez-vous : validez la demande de visite après confirmation du paiement.',
      'La visite devient confirmée, les coordonnées sont débloquées et la commission est enregistrée.'
    ]
  },
  {
    title: '4. Règle financière',
    icon: Wallet,
    items: [
      'Seuls les dossiers finalisés comptent : paiement confirmé + visite validée ou terminée.',
      'Les paiements en attente, les visites non validées, les offres en cours et les réservations annulées sont exclus.',
      'Les commissions ne sont comptabilisées que sur les dossiers finalisés.',
      '« Versé aux Agents » ne compte que les commissions effectivement payées aux agents.'
    ]
  },
  {
    title: '5. Sécurité et moyens de paiement',
    icon: Lock,
    items: [
      'Ne partagez jamais votre code PIN Mobile Money, même avec un agent.',
      'Vérifiez que la référence affichée est identique à celle de votre paiement.',
      'Les paiements en ligne passent par UniPayCongo (Airtel/Orange) ou PawaPay lorsqu’ils sont configurés ; les autres moyens restent disponibles avec preuve.',
      'Les montants sont affichés en USD ou en CDF selon le taux configuré par l’administration.'
    ]
  }
];

const ENGLISH_SECTIONS = [
  {
    title: '1. For clients',
    icon: Smartphone,
    items: [
      'Open My Account → Payments, then click “Pay now” next to a booking.',
      'Choose a DRC-friendly method: Airtel Money, Orange Money, Vodacom M-Pesa, bank transfer or agency payment.',
      'Online payment: enter your phone number and validate the prompt with your Mobile Money PIN. The status updates automatically.',
      'Manual payment: pay using the displayed reference and receiving number, then send the transaction ID and/or a screenshot (up to 3).',
      'Keep the payment reference: it is used to find and verify the payment.',
      'After payment confirmation, the visit must still be validated by the commissionnaire or administration before coordinates are unlocked.'
    ]
  },
  {
    title: '2. For commissionnaires / brokers',
    icon: UserCheck,
    items: [
      'You receive a notification as soon as the client payment is confirmed.',
      'Open My Bookings: the paid visit shows “Payment confirmed — awaiting validation”.',
      'Click “Validate visit”. Only the assigned commissionnaire or an administrator can validate.',
      'Validation unlocks protected coordinates and records the agent commission.'
    ]
  },
  {
    title: '3. For administrators',
    icon: ShieldCheck,
    items: [
      'Admin → Payments & Proofs: check the reference, screenshots and transaction ID.',
      'Confirm the payment after verification, or reject it if the proof is invalid.',
      'Admin → Bookings: validate the visit only after the payment is confirmed.',
      'The visit becomes confirmed, coordinates unlock and the commission is recorded.'
    ]
  },
  {
    title: '4. Finance rule',
    icon: Wallet,
    items: [
      'Only finalized deals are counted: confirmed payment + validated or completed visit.',
      'Pending payments, unvalidated visits, pending offers and cancelled bookings are excluded.',
      'Commissions are counted only for finalized deals.',
      '“Paid to Agents” includes only commissions actually paid to agents.'
    ]
  },
  {
    title: '5. Security and payment methods',
    icon: Lock,
    items: [
      'Never share your Mobile Money PIN, even with an agent.',
      'Check that the displayed reference matches your payment.',
      'Online payments use UniPayCongo (Airtel/Orange) or PawaPay when configured; other methods remain available with proof.',
      'Amounts are shown in USD or CDF using the exchange rate configured by the administrator.'
    ]
  }
];

export const PaymentGuideModal: React.FC<PaymentGuideModalProps> = ({ isOpen, onClose }) => {
  const { language } = useApp();
  if (!isOpen) return null;
  const english = language === 'en';
  const sections = english ? ENGLISH_SECTIONS : FRENCH_SECTIONS;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[94vh] overflow-hidden shadow-2xl border border-slate-100 flex flex-col">
        <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-slate-900 text-base sm:text-lg">
                {english ? 'DRC Payment Guide' : 'Guide des paiements — RDC'}
              </h3>
              <p className="text-xs text-slate-500">
                {english
                  ? 'Two-step flow: payment confirmation, then visit validation.'
                  : 'Paiement en deux étapes : confirmation du paiement, puis validation de la visite.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-200 text-slate-500 hover:text-slate-900 transition"
            aria-label={english ? 'Close guide' : 'Fermer le guide'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs sm:text-sm">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2 text-xs">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>
              {english
                ? 'Only finalized deals (confirmed payment + validated or completed visit) are counted in finance.'
                : 'Seuls les dossiers finalisés (paiement confirmé + visite validée ou terminée) sont comptés dans les finances.'}
            </span>
          </div>

          {sections.map(section => {
            const Icon = section.icon;
            return (
              <section key={section.title} className="space-y-2">
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Icon className="w-4 h-4 text-emerald-600" />
                  <span>{section.title}</span>
                </h4>
                <ul className="space-y-1.5 pl-6 list-disc text-slate-600 text-xs leading-relaxed marker:text-emerald-500">
                  {section.items.map(item => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <p className="text-[11px] text-slate-500 flex items-start gap-2">
            <CreditCard className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              {english
                ? 'Never pay outside the official platform process. Verify the payment reference before sending money.'
                : 'Ne payez jamais en dehors du processus officiel de la plateforme. Vérifiez la référence avant d’envoyer de l’argent.'}
            </span>
          </p>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
          >
            {english ? 'Got it' : 'Compris'}
          </button>
        </div>
      </div>
    </div>
  );
};
