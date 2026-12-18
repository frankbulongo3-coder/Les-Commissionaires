import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { PropertyListing, VehicleListing } from '../types';
import { PropertyCard } from '../components/PropertyCard';
import { VehicleCard } from '../components/VehicleCard';
import {
  Building2,
  Car,
  Search,
  MapPin,
  ShieldCheck,
  Calculator,
  ArrowRight,
  Sparkles
} from 'lucide-react';

interface HomePageProps {
  onNavigate: (tab: string, param?: string) => void;
  onOpenCalculator: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onOpenCalculator }) => {
  const { cities, t, tr } = useApp();
  const [activeSector, setActiveSector] = useState<'immobilier' | 'automobile'>('immobilier');
  const [searchCity, setSearchCity] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [featuredProperties, setFeaturedProperties] = useState<PropertyListing[]>([]);
  const [featuredVehicles, setFeaturedVehicles] = useState<VehicleListing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.properties.getAll({ limit: '6', sort: 'newest' }),
      api.vehicles.getAll({ limit: '6', sort: 'newest' })
    ]).then(([propsRes, vehRes]) => {
      if (propsRes.success && propsRes.properties) {
        setFeaturedProperties(propsRes.properties);
      }
      if (vehRes.success && vehRes.vehicles) {
        setFeaturedVehicles(vehRes.vehicles);
      }
    }).finally(() => setLoading(false));
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeSector === 'immobilier') {
      onNavigate('immobilier', searchKeyword);
    } else {
      onNavigate('automobile', searchKeyword);
    }
  };

  return (
    <div className="space-y-12 pb-16 bg-slate-50">
      
      {/* Hero Section (Bright Luminous Theme) */}
      <section className="relative bg-gradient-to-b from-white via-emerald-50/40 to-slate-100/70 text-slate-900 pt-10 pb-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200/80">
        <div className="max-w-5xl mx-auto text-center space-y-6">
          
          {/* Sleek Light-Theme Animated DRC Network Map & Live Mobility Strip */}
          <div className="max-w-3xl mx-auto rounded-3xl bg-white/85 backdrop-blur-md border border-emerald-200/70 shadow-sm p-3 sm:p-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              {/* Left: Official DRC Map from cd-01.ai */}
              <div className="sm:col-span-5 rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-teal-50/60 border border-emerald-100 p-2 relative overflow-hidden">
                <svg
                  viewBox="0 0 240 160"
                  className="w-full h-28 sm:h-32 block"
                  role="img"
                  aria-label="Carte officielle RDC — Réseau des Commissionnaires"
                >
                  <defs>
                    <linearGradient id="drcFill" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#d1fae5" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#a7f3d0" stopOpacity="0.5" />
                    </linearGradient>
                  </defs>

                  {/* Exact DRC Vector Outline (from cd-01.ai) */}
                  <path
                    d="M97,24.1 L96.8,22.3 L97.1,20.7 L97,18.9 L97.7,17.4 L98.5,16 L99.6,14.7 L100.6,13.3 L102.5,12.1 L104.2,11.8 L105.9,12.1 L107.4,13.1 L108.8,14.1 L110.1,15.2 L111.3,17 L113,17 L115,17.2 L116.6,17.7 L118.2,18.3 L119.9,18 L121.5,18.5 L123.1,18.9 L125,19.2 L126.1,17.7 L127.1,16.4 L127.7,14.9 L129.1,14 L130.7,14.8 L132,15.8 L133.5,14.8 L135.2,14.2 L137,13.6 L138.6,13.3 L139.6,11.9 L141.1,12.6 L142.5,13.4 L144.1,12.9 L145.7,12.7 L146.5,11.2 L147.8,10.2 L149.5,10.9 L151.1,11.3 L152.7,11 L154.1,11.8 L155.7,12.2 L157.4,12.5 L158.8,11.5 L160.6,11.7 L162.1,12.3 L163.6,13.6 L164.4,15.2 L165.8,16.1 L167.2,17.4 L168.8,17.9 L170.4,17.4 L171.6,16.2 L173.5,16.5 L174.9,17.6 L176.5,16.5 L177.6,15.3 L179.1,15.9 L179.4,17.5 L180.7,18.5 L182,19.6 L183.5,20.7 L185.1,22.4 L186.7,23 L187.7,24.4 L186.9,25.8 L186.6,27.4 L187.1,29.2 L186.4,30.7 L187,32.2 L188.7,32.5 L190.3,33.7 L188.8,34.9 L187,36.5 L185.7,37.6 L184.6,38.8 L183.9,40.3 L182.7,41.4 L182.1,43 L180.6,43.6 L180.4,45.2 L179.9,47 L179.4,48.6 L178.7,50.2 L178.4,51.9 L178.4,53.5 L178,55.1 L177.7,56.7 L177.7,58.5 L177.6,60.1 L176.2,60.9 L175.2,62.3 L174.5,63.9 L174.7,65.6 L173.5,66.7 L172.7,68.1 L173.4,69.6 L174.2,71 L175.3,72.2 L175.2,73.8 L174.7,76.9 L174.4,78.5 L174.3,80.2 L174.4,81.8 L175.2,80.2 L175.2,82 L174.6,83.5 L174.4,86.5 L174.7,88.3 L175.5,89.7 L176.3,91.2 L175.9,92.8 L175,94.5 L176,96 L176.7,97.7 L177.3,99.3 L178.6,100.9 L180.1,102.2 L181.8,103.2 L182.5,104.9 L182.7,106.8 L183.6,108.2 L184.8,109.3 L183.4,110.9 L179.9,111.4 L178,111.7 L176.3,112 L173.8,112.4 L173.1,114 L171.9,115.9 L170.6,117.2 L169,118.2 L170,119.5 L170.7,121 L171.1,122.6 L170.8,124.7 L170.8,126.4 L171,128 L170.6,129.7 L170,131.2 L169.7,132.8 L168.8,134.8 L169.3,136.4 L169.9,137.9 L171.3,138.8 L172.5,139.9 L173.8,141.6 L175.5,141.7 L177,142.3 L177.2,140.7 L178.8,140.4 L179.5,141.9 L179.5,144.2 L179.5,146.7 L179.5,148.9 L178.1,149.7 L175.9,149.2 L174.3,149.4 L172.9,147.8 L171.9,146.3 L170.4,145.7 L170,144 L168.7,142.4 L167,142.1 L165.3,141 L163.7,141.2 L162.3,139.3 L160.6,137.5 L160.3,135.9 L158.9,136.8 L158.2,138.5 L156.7,139.1 L155.1,138.7 L153.4,138.4 L151.4,138.2 L149.6,137.5 L148,137.1 L146.6,136.3 L146.2,134.6 L146.4,133 L143.9,133.5 L141.9,133.9 L140.3,134.9 L138.8,134.3 L139.6,132.9 L138.4,131.8 L137,130.5 L135.7,131.6 L134,131.5 L132.4,131.2 L130.8,132 L129.1,132.2 L127.3,132.2 L125.6,131.8 L124.3,132.9 L123.5,131.5 L123.6,129.9 L124.2,128.4 L124.2,126.8 L123.6,125.2 L123.2,123.6 L121.9,122.5 L120.8,121.1 L120.4,119.5 L120.8,117.9 L120.8,116.3 L121.1,114.3 L121.5,112.7 L121,111.1 L120.5,109.5 L120.2,107.9 L120.6,106.3 L120.8,104.7 L119.4,103.6 L117.8,103.6 L115.6,103.6 L114,103.7 L111.9,103.7 L111.2,102.2 L110,100.9 L108.4,101.5 L106.8,101.5 L104.9,101.5 L103.5,102.3 L103.3,103.9 L103.2,105.7 L102.4,107.4 L102.2,109 L100.3,109 L98.4,109 L96.7,108.5 L95.2,109.1 L93.4,109.1 L91.7,109.3 L89.7,109.7 L88.5,108.6 L87.5,107.3 L86.6,105.9 L85.7,104.5 L84.7,103.2 L84.8,101.6 L83.8,100.3 L83.2,98.8 L82.9,97.2 L83,95.6 L82,94 L80.4,93.2 L78.4,93.1 L76.8,93.1 L74.8,93.1 L72.8,93.1 L70.8,93.2 L68.8,93.2 L67.1,93.4 L65.4,93.3 L63,93.2 L61.4,93 L59.6,93 L58,93.3 L56.4,93.1 L54.7,92.7 L53.4,93.9 L51.6,94.4 L50.1,93 L51.9,92.1 L51.9,90 L52,87.9 L52.6,86.4 L53.8,85.2 L55.7,84.3 L57.4,84.8 L59,85.2 L60.5,84.6 L60.7,82.7 L62.4,83 L63.9,82.2 L65.6,81.3 L66.1,82.9 L65.9,84.5 L67.1,85.7 L68.9,85.4 L70.3,83.5 L71.6,82 L73.1,81.1 L74.2,79.7 L75.8,79.2 L77.1,78.2 L78,76.5 L79.2,74.6 L79,73 L78.9,71 L79.3,69.2 L79.1,67.4 L79.1,65.8 L80.5,64.5 L82.1,62.7 L82.7,61 L83.7,59.4 L84.9,58.2 L86.5,57.4 L88.1,56.5 L89.5,54.8 L90.5,52.3 L90.6,49.8 L91.3,48 L92,46.2 L91.7,44.5 L91.5,42.7 L92.1,41.1 L92.4,39.4 L92.9,36 L93,34.3 L93.4,32.7 L94.2,31.1 L95.3,29.7 L95.9,28.1 L96.8,26.7 L97.1,24.3 Z"
                    fill="url(#drcFill)"
                    stroke="#059669"
                    strokeWidth="1.4"
                    strokeLinejoin="round"
                  />

                  {/* Smooth Animated Connection Arcs */}
                  <path
                    d="M72.6,82.2 Q122,42 175,62.5 M72.6,82.2 Q115,118 162.3,136.8 M175,62.5 L172.3,68.7 Q166,102 162.3,136.8"
                    fill="none"
                    stroke="#059669"
                    strokeWidth="1.4"
                    strokeOpacity="0.65"
                    strokeDasharray="4 4"
                    className="lc-dash-flow"
                  />

                  {/* Kinshasa */}
                  <g transform="translate(72.6, 82.2)">
                    <circle r="6" fill="#10b981" className="lc-pin-pulse" />
                    <circle r="3.5" fill="#059669" stroke="#ffffff" strokeWidth="1.2" />
                    <text x="6" y="3" fill="#0f172a" fontSize="8" fontWeight="700">Kinshasa</text>
                  </g>

                  {/* Goma */}
                  <g transform="translate(175, 62.5)">
                    <circle r="6" fill="#10b981" className="lc-pin-pulse" />
                    <circle r="3.5" fill="#059669" stroke="#ffffff" strokeWidth="1.2" />
                    <text x="-29" y="-3" fill="#0f172a" fontSize="8" fontWeight="700">Goma</text>
                  </g>

                  {/* Bukavu */}
                  <g transform="translate(172.3, 68.7)">
                    <circle r="5" fill="#0d9488" className="lc-pin-pulse" />
                    <circle r="3" fill="#0d9488" stroke="#ffffff" strokeWidth="1" />
                    <text x="-33" y="6" fill="#334155" fontSize="7.5" fontWeight="600">Bukavu</text>
                  </g>

                  {/* Lubumbashi */}
                  <g transform="translate(162.3, 136.8)">
                    <circle r="6" fill="#10b981" className="lc-pin-pulse" />
                    <circle r="3.5" fill="#059669" stroke="#ffffff" strokeWidth="1.2" />
                    <text x="-52" y="3" fill="#0f172a" fontSize="8" fontWeight="700">Lubumbashi</text>
                  </g>
                </svg>
              </div>

              {/* Right: Clean Live Network & Mobility Visual */}
              <div className="sm:col-span-7 text-left px-2 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                    {tr('Réseau Actif RDC', 'Live DRC Network', 'Mtandao Hai DRC')}
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    Kinshasa • Goma • Bukavu • Lubumbashi
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-snug">
                  {tr(
                    'Des commissionnaires vérifiés sur le terrain pour sécuriser vos visites immobilières et inspections automobiles.',
                    'Verified field brokers securing your property visits and vehicle inspections across DR Congo.',
                    'Makomisioneri waliothibitishwa kulinda ziara zako za nyumba na ukaguzi wa magari kote DRC.'
                  )}
                </p>
                {/* CSS-Animated Mobility Flow Bar (works on all desktop & mobile browsers) */}
                <div className="relative h-6 rounded-full bg-slate-100 border border-slate-200/80 overflow-hidden flex items-center">
                  <div className="w-full border-t border-dashed border-slate-300" />
                  <div className="absolute inset-0 flex items-center pointer-events-none">
                    <div className="w-full relative h-4">
                      <div className="lc-car-drive-1 absolute top-0.5 left-0 flex items-center gap-0.5">
                        <span className="inline-block w-5 h-2.5 rounded-full bg-emerald-600 shadow-2xs" />
                      </div>
                      <div className="lc-car-drive-2 absolute top-0.5 left-0 flex items-center gap-0.5">
                        <span className="inline-block w-6 h-2.5 rounded-full bg-slate-900 shadow-2xs" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Slogan & Title */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight text-slate-950">
            {tr('Votre confiance,', 'Your trust,', 'Uaminifu wenu,')} <span className="text-emerald-600">{tr('notre commission.', 'our commission.', 'kamisheni yetu.')}</span>
          </h1>
          <p className="text-slate-600 text-sm sm:text-base max-w-2xl mx-auto font-normal leading-relaxed">
            {t('hero.subtitle')}
          </p>

          {/* Main Sector Switcher & Search Bar */}
          <div className="max-w-3xl mx-auto pt-2">
            
            {/* Sector Tabs */}
            <div className="flex justify-center mb-3">
              <div className="inline-flex p-1 bg-white rounded-2xl border border-slate-200 shadow-sm">
                <button
                  type="button"
                  onClick={() => setActiveSector('immobilier')}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition ${
                    activeSector === 'immobilier'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>{t('sec.real_estate')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSector('automobile')}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition ${
                    activeSector === 'automobile'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Car className="w-4 h-4" />
                  <span>{t('sec.automotive')}</span>
                </button>
              </div>
            </div>

            {/* Unified Search Input (Bright Theme) */}
            <form
              onSubmit={handleSearchSubmit}
              className="bg-white rounded-2xl p-2 sm:p-2.5 shadow-xl flex flex-col sm:flex-row items-center gap-2 text-slate-800 border border-slate-200/90"
            >
              {/* City selector */}
              <div className="w-full sm:w-auto flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 sm:border-0 sm:bg-transparent">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                <select
                  value={searchCity}
                  onChange={e => setSearchCity(e.target.value)}
                  className="bg-transparent text-xs sm:text-sm font-bold text-slate-700 focus:outline-none w-full cursor-pointer"
                >
                  <option value="">{t('common.all_cities')}</option>
                  {cities.map(c => (
                    <option key={c.id} value={c.name}>
                      {c.name} ({c.province}){c.type === 'territoire' ? ' — Territoire' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="hidden sm:block w-px h-8 bg-slate-200" />

              {/* Keyword text */}
              <div className="flex-1 w-full flex items-center gap-2 px-3 py-2">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={e => setSearchKeyword(e.target.value)}
                  placeholder={
                    activeSector === 'immobilier'
                      ? tr('Villa à Himbi, Appartement meublé, Parcelle titrée...', 'Villa in Himbi, Furnished apartment, Titled plot...', 'Nyumba Himbi, Fleti yenye samani, Kiwanja...')
                      : tr('Toyota Land Cruiser Prado, Hilux 4x4, Mercedes GLE...', 'Toyota Land Cruiser Prado, Hilux 4x4, Mercedes GLE...', 'Toyota Land Cruiser Prado, Hilux 4x4, Mercedes GLE...')
                  }
                  className="w-full bg-transparent text-xs sm:text-sm text-slate-900 focus:outline-none placeholder:text-slate-400 font-medium"
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-xs shrink-0"
              >
                <span>{t('common.search')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Popular DRC Cities Shortcuts */}
            <div className="flex items-center justify-center flex-wrap gap-2 pt-4 text-xs text-slate-500">
              <span className="font-semibold text-slate-600">{tr('Marchés actifs :', 'Active markets:', 'Masoko yanayotumika:')}</span>
              {['Goma', 'Bukavu', 'Kinshasa', 'Lubumbashi'].map(c => (
                <button
                  key={c}
                  onClick={() => {
                    setSearchCity(c);
                    onNavigate(activeSector, c);
                  }}
                  className="px-3 py-1 rounded-full bg-white hover:bg-emerald-50 hover:text-emerald-800 text-slate-700 font-medium transition border border-slate-200 shadow-2xs"
                >
                  {c}
                </button>
              ))}
            </div>

          </div>

        </div>
      </section>

      {/* Trust & Methodology Value Cards (Bright Theme) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          
          <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-1">
                {tr('Badge « LC Vérifié »', '“LC Verified” Badge', 'Beji ya « LC Imethibitishwa »')}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {tr('Contrôle physique des biens, vérification des titres de propriété fonciers et immatriculations automobiles par nos experts agréés.', 'Physical inspection of properties, verification of land titles and vehicle registrations by our accredited experts.', 'Ukaguzi wa mali, uthibitishaji wa hati za ardhi na usajili wa magari na wataalamu wetu.')}
              </p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
              <MapPin className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-1">
                {tr('Localisation GPS Protégée', 'Protected GPS Location', 'Eneo la GPS Lililolindwa')}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {tr('Les coordonnées exactes et le contact du propriétaire ne sont déverrouillés qu’après validation du rendez-vous avec le commissionnaire.', 'Exact coordinates and owner contact are unlocked only after appointment confirmation with the broker.', 'Kuratibu halisi na mawasiliano ya mmiliki hufunguliwa tu baada ya uthibitisho wa miadi na komisioneri.')}
              </p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
              <Calculator className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-1">
                {tr('Commissions Claires & Audités', 'Clear & Audited Commissions', 'Kamisheni Wazi na Zilizokaguliwa')}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {tr('Barèmes légaux transparents selon les usages commerciaux en RDC. Aucune commission cachée ni surévaluation abusive.', 'Transparent legal fee scales following DRC commercial standards. No hidden fees or unfair markups.', 'Viwango halali vya uwazi kulingana na sheria za biashara za DRC. Hakuna ada zilizofichwa.')}
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* Section 1: Immobilier Spotlight */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-end justify-between border-b border-slate-200 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">
              <Building2 className="w-4 h-4" />
              <span>{tr('Secteur 1', 'Sector 1', 'Sekta 1')}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              {tr('Immobilier Récent & Vérifié', 'Recent & Verified Real Estate', 'Nyumba na Viwanja Vipya')}
            </h2>
          </div>
          <button
            onClick={() => onNavigate('immobilier')}
            className="text-xs sm:text-sm font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
          >
            <span>{tr("Voir tout l'immobilier", 'View all real estate', 'Angalia nyumba zote')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(n => (
              <div key={n} className="bg-white h-72 rounded-3xl animate-pulse border border-slate-200" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredProperties.map(property => (
              <PropertyCard
                key={property.id}
                property={property}
                onClick={() => onNavigate('property_detail', property.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Commission Model Callout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 rounded-3xl p-6 sm:p-10 text-white shadow-lg flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <span className="px-3 py-1 rounded-full bg-white/20 text-white text-xs font-bold uppercase tracking-wider">
              {tr('Transparence Financière', 'Financial Transparency', 'Uwazi wa Kifedha')}
            </span>
            <h3 className="text-2xl sm:text-3xl font-black tracking-tight">
              {tr('Combien coûte un commissionnaire agréé ?', 'How much does an accredited broker cost?', 'Komisioneri aliyeidhinishwa anagharimu kiasi gani?')}
            </h3>
            <p className="text-emerald-100 text-xs sm:text-sm leading-relaxed">
              {tr('Découvrez la répartition officielle entre la part du commissionnaire de terrain (60%), la garantie juridique de la plateforme (40%) et le montant net qui revient au propriétaire.', 'Discover the official split between the field broker share (60%), platform legal guarantee (40%), and net amount to the owner.', 'Gundua mgawanyo rasmi kati ya sehemu ya komisioneri (60%), dhamana ya kisheria ya jukwaa (40%) na kiasi halisi kwa mmiliki.')}
            </p>
          </div>
          <button
            onClick={onOpenCalculator}
            className="px-6 py-3.5 rounded-2xl bg-white hover:bg-slate-50 text-slate-900 font-black text-sm transition shadow-md shrink-0 flex items-center gap-2"
          >
            <Calculator className="w-5 h-5 text-emerald-600" />
            <span>{tr('Ouvrir le Calculateur', 'Open Calculator', 'Fungua Kikokotoo')}</span>
          </button>
        </div>
      </section>

      {/* Section 2: Automobile Spotlight */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-end justify-between border-b border-slate-200 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">
              <Car className="w-4 h-4" />
              <span>{tr('Secteur 2', 'Sector 2', 'Sekta 2')}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              {tr('Véhicules Certifiés & Prêts pour Terrain', 'Certified Vehicles Ready for the Road', 'Magari Yaliyothibitishwa')}
            </h2>
          </div>
          <button
            onClick={() => onNavigate('automobile')}
            className="text-xs sm:text-sm font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
          >
            <span>{tr("Voir tout l'automobile", 'View all vehicles', 'Angalia magari yote')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(n => (
              <div key={n} className="bg-white h-72 rounded-3xl animate-pulse border border-slate-200" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredVehicles.map(vehicle => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                onClick={() => onNavigate('vehicle_detail', vehicle.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Section: Affiches & Campagnes Officielles (Advertisement Artboards) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-200 pb-4 gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>{tr('Campagnes & Affiches Officielles', 'Official Campaigns & Posters', 'Kampeni na Mabango Rasmi')}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {tr('Nos Campagnes Publicitaires en République Démocratique du Congo', 'Our Advertising Campaigns Across DR Congo', 'Kampeni Zetu za Matangazo Nchini DRC')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              {tr("Retrouvez l'identité visuelle officielle de la plateforme Les Commissionaires déployée à Kinshasa, Goma, Bukavu et Lubumbashi.", 'Explore the official visual identity of Les Commissionaires across Kinshasa, Goma, Bukavu, and Lubumbashi.', 'Gundua utambulisho rasmi wa jukwaa la Les Commissionaires mjini Kinshasa, Goma, Bukavu na Lubumbashi.')}
            </p>
          </div>
        </div>

        {/* 4 High-Resolution Artboards: Horizontal Swipe Slider on Mobile, Grid on Tablet/Desktop */}
        <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
          {/* Artboard 1: Immobilier Villa */}
          <div 
            onClick={() => onNavigate('immobilier')}
            className="shrink-0 w-[82%] sm:w-auto snap-center group bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col"
          >
            <div className="relative aspect-square overflow-hidden bg-slate-100">
              <img 
                src="/advertisements/ad-immobilier-villa.png" 
                alt="Campagne Immobilier Les Commissionaires"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
              />
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-950/80 backdrop-blur-xs text-white text-[10px] font-black uppercase tracking-wider">
                {t('nav.immobilier')}
              </span>
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-emerald-700 transition">
                  {tr('La bonne opportunité, au bon moment !', 'The right opportunity, at the right time!', 'Fursa sahihi, kwa wakati sahihi!')}
                </h4>
                <p className="text-xs text-slate-500 line-clamp-2">
                  {tr('Achat, vente et location de villas et maisons certifiées en RD Congo.', 'Buying, selling, and renting certified villas and houses in DR Congo.', 'Ununuzi, uuzaji na upangishaji wa nyumba zilizothibitishwa nchini DRC.')}
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-700 flex items-center gap-1 pt-1">
                <span>{tr("Découvrir l'immobilier", 'Explore real estate', 'Gundua nyumba')}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </span>
            </div>
          </div>

          {/* Artboard 2: Automobile BMW */}
          <div 
            onClick={() => onNavigate('automobile')}
            className="shrink-0 w-[82%] sm:w-auto snap-center group bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col"
          >
            <div className="relative aspect-square overflow-hidden bg-slate-100">
              <img 
                src="/advertisements/ad-automobile.png" 
                alt="Campagne Automobile Les Commissionaires"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
              />
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-950/80 backdrop-blur-xs text-white text-[10px] font-black uppercase tracking-wider">
                {t('nav.automobile')}
              </span>
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-emerald-700 transition">
                  {tr('Vendre ou Louer votre véhicule', 'Sell or Rent Your Vehicle', 'Uza au Pangisha Gari Lako')}
                </h4>
                <p className="text-xs text-slate-500 line-clamp-2">
                  {tr('La confiance au cœur de chaque transaction automobile.', 'Trust at the heart of every automotive transaction.', 'Uaminifu katika kila shughuli ya magari.')}
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-700 flex items-center gap-1 pt-1">
                <span>{tr('Découvrir les véhicules', 'Explore vehicles', 'Gundua magari')}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </span>
            </div>
          </div>

          {/* Artboard 3: Billboard Facilitateur */}
          <div 
            onClick={() => onNavigate('publish')}
            className="shrink-0 w-[82%] sm:w-auto snap-center group bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col"
          >
            <div className="relative aspect-square overflow-hidden bg-slate-100">
              <img 
                src="/advertisements/ad-platform-billboard.png" 
                alt="Les Commissionnaires vous facilitent la tâche"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
              />
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-emerald-700/90 backdrop-blur-xs text-white text-[10px] font-black uppercase tracking-wider">
                {tr('Plateforme', 'Platform', 'Jukwaa')}
              </span>
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-emerald-700 transition">
                  {tr('Les commissionnaires vous facilitent la tâche', 'Brokers make your life easier', 'Makomisioneri wanakurahisishia kazi')}
                </h4>
                <p className="text-xs text-slate-500 line-clamp-2">
                  {tr("Déposez votre annonce et laissez un commissionnaire agréé s'occuper des visites.", 'Post your listing and let an accredited broker handle the visits.', 'Weka tangazo lako na umwachie komisioneri aliyeidhinishwa asimamie ziara.')}
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-700 flex items-center gap-1 pt-1">
                <span>{tr('Publier un bien', 'Post a listing', 'Weka tangazo')}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </span>
            </div>
          </div>

          {/* Artboard 4: Tekiniki Discrétion & Villes RDC */}
          <div 
            onClick={() => onNavigate('dashboard')}
            className="shrink-0 w-[82%] sm:w-auto snap-center group bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col"
          >
            <div className="relative aspect-square overflow-hidden bg-slate-100">
              <img 
                src="/advertisements/ad-security-cities.png" 
                alt="Discrétion, Sécurité et Confiance Tekiniki"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
              />
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-950/80 backdrop-blur-xs text-white text-[10px] font-black uppercase tracking-wider">
                {tr('Présence RDC', 'DRC Presence', 'Uwepo DRC')}
              </span>
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-emerald-700 transition">
                  {tr('Discrétion, Sécurité & Confiance', 'Discretion, Security & Trust', 'Busara, Usalama & Uaminifu')}
                </h4>
                <p className="text-xs text-slate-500 line-clamp-2">
                  {tr("Kinshasa, Goma, Bukavu, Lubumbashi et l'ensemble des villes de la RDC.", 'Kinshasa, Goma, Bukavu, Lubumbashi, and all cities across DR Congo.', 'Kinshasa, Goma, Bukavu, Lubumbashi na miji yote ya DRC.')}
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-700 flex items-center gap-1 pt-1">
                <span>{tr('Espace Vérification', 'Verification Center', 'Kituo cha Uthibitisho')}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </span>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
};
