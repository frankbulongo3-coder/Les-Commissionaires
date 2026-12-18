import React, { useEffect, useState } from 'react';
import { Building2, Car, ShieldCheck, Phone, Mail, MapPin } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';

interface FooterProps {
  onNavigate: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { t, tr } = useApp();
  const [supportContact, setSupportContact] = useState({
    admin_support_phone: '+243 990 000 001',
    admin_support_email: 'admin@commissionaires243.store'
  });

  useEffect(() => {
    api.settings.getPublic().then(res => {
      if (res.success && res.settings) {
        setSupportContact({
          admin_support_phone: res.settings.admin_support_phone || '+243 990 000 001',
          admin_support_email: res.settings.admin_support_email || 'admin@commissionaires243.store'
        });
      }
    }).catch(() => {});
  }, []);
  return (
    <footer className="bg-slate-100 text-slate-600 pt-12 pb-24 md:pb-12 border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
          
          {/* Column 1: Brand & Operating Agency */}
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              <img
                src="/assets/logo-stacked.png"
                alt="Les Commissionaires"
                className="w-36 h-auto"
              />
            </div>
            <p className="text-emerald-700 text-xs font-bold italic mb-3">
              {t('brand.slogan')}
            </p>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              {tr(
                'Plateforme commerciale officielle exploitée par Cross Pixel Agency. Raccordement direct entre clients, propriétaires et commissionnaires agréés en République Démocratique du Congo.',
                'Official commercial platform operated by Cross Pixel Agency. Direct connection between clients, owners, and accredited commissionaires in the Democratic Republic of the Congo.',
                'Jukwaa rasmi la biashara linaloendeshwa na Cross Pixel Agency. Kuunganisha moja kwa moja wateja, wamiliki na makomisioneri walioidhinishwa nchini Jamhuri ya Kidemokrasia ya Kongo.'
              )}
            </p>
            <div className="flex items-center gap-1.5 text-xs text-slate-700 font-medium">
              <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{tr('Siège : Goma, Nord-Kivu, RD Congo', 'Headquarters: Goma, North Kivu, DR Congo', 'Makao Makuu: Goma, Kivu Kaskazini, DRC')}</span>
            </div>
          </div>

          {/* Column 2: Exclusive Sectors */}
          <div>
            <h4 className="text-slate-900 font-bold text-sm mb-4 uppercase tracking-wider">
              {tr('Nos Deux Secteurs', 'Our Two Sectors', 'Sekta Zetu Mbili')}
            </h4>
            <ul className="space-y-2.5 text-xs">
              <li>
                <button
                  onClick={() => onNavigate('immobilier')}
                  className="hover:text-emerald-700 font-medium flex items-center gap-2 text-left transition"
                >
                  <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{tr('Immobilier (Vente, Location & Terrains)', 'Real Estate (Sale, Rent & Land)', 'Nyumba na Viwanja (Kuuza, Kupangisha & Ardhi)')}</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('automobile')}
                  className="hover:text-emerald-700 font-medium flex items-center gap-2 text-left transition"
                >
                  <Car className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{tr('Automobile (Véhicules & Engins)', 'Automotive (Vehicles & Machinery)', 'Magari (Magari & Mitambo)')}</span>
                </button>
              </li>
              <li className="pt-2 text-[11px] text-slate-500 italic">
                {tr('Spécialisation exclusive : Aucun article d’électronique ou produit généraliste.', 'Exclusive specialization: No electronics or general merchandise.', 'Utaalamu maalum: Hakuna vifaa vya elektroniki au bidhaa za kawaida.')}
              </li>
            </ul>

            <h4 className="text-slate-900 font-bold text-sm mt-6 mb-3 uppercase tracking-wider">
              {tr('Marchés de Déploiement', 'Active Markets', 'Masoko Yetu')}
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {['Goma', 'Bukavu', 'Kinshasa', 'Lubumbashi'].map(city => (
                <span
                  key={city}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] text-emerald-800 font-bold shadow-2xs"
                >
                  {city}
                </span>
              ))}
            </div>
          </div>

          {/* Column 3: Trust & Commission Guarantee */}
          <div>
            <h4 className="text-slate-900 font-bold text-sm mb-4 uppercase tracking-wider">
              {tr('Garantie & Sécurité', 'Trust & Security', 'Usalama na Dhamana')}
            </h4>
            <ul className="space-y-2.5 text-xs">
              <li className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span><strong className="text-slate-800">{tr('Badge LC Vérifié :', 'LC Verified Badge:', 'Beji ya LC Iliyothibitishwa:')}</strong> {tr('Documents de propriété et pièces d’identité contrôlés par nos juristes.', 'Property titles and IDs verified by our legal team.', 'Hati za umiliki na vitambulisho hukaguliwa na wanasheria wetu.')}</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span><strong className="text-slate-800">{tr('Localisation Protégée :', 'Protected Location:', 'Eneo Lililolindwa:')}</strong> {tr('Coordonnées GPS exactes sécurisées jusqu’à la confirmation de visite.', 'Exact GPS coordinates protected until visit confirmation.', 'Kuratibu halisi za GPS hulindwa hadi ziara itakapothibitishwa.')}</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span><strong className="text-slate-800">{tr('Commission Équitable :', 'Fair Commission:', 'Kamisheni ya Haki:')}</strong> {tr('Barèmes officiels transparents enregistrés et audités.', 'Transparent official rates recorded and audited.', 'Viwango rasmi vya uwazi vilivyosajiliwa na kukaguliwa.')}</span>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact & DRC Mobile Payments */}
          <div>
            <h4 className="text-slate-900 font-bold text-sm mb-4 uppercase tracking-wider">
              {tr('Paiements & Contact', 'Payments & Contact', 'Malipo na Mawasiliano')}
            </h4>
            <div className="space-y-2 text-xs mb-4">
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span className="font-semibold text-slate-800">{supportContact.admin_support_phone}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-emerald-600" />
                <span className="font-semibold text-slate-800">{supportContact.admin_support_email}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 mb-2 font-medium">{tr('Moyens de paiement acceptés en RDC :', 'Accepted payment methods in DRC:', 'Njia za malipo zinazokubalika DRC:')}</p>
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <span className="px-2.5 py-1 bg-white text-red-700 border border-red-200 rounded-lg font-bold shadow-2xs">Vodacom M-Pesa</span>
              <span className="px-2.5 py-1 bg-white text-red-600 border border-red-200 rounded-lg font-bold shadow-2xs">Airtel Money</span>
              <span className="px-2.5 py-1 bg-white text-orange-600 border border-orange-200 rounded-lg font-bold shadow-2xs">Orange Money</span>
              <span className="px-2.5 py-1 bg-white text-blue-700 border border-blue-200 rounded-lg font-bold shadow-2xs">Rawbank / Equity</span>
            </div>
          </div>

        </div>

        {/* Bottom credits */}
        <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500">
          <p>© {new Date().getFullYear()} Les Commissionaires — Une filiale de Cross Pixel Agency. Tous droits réservés.</p>
          <p className="mt-2 sm:mt-0 text-[11px] font-medium text-emerald-700">Plateforme sécurisée haute performance RDC</p>
        </div>
      </div>
    </footer>
  );
};
