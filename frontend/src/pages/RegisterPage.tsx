import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { GoogleAuthButton } from '../components/GoogleAuthButton';
import { Mail, Lock, User, Phone, AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';

interface RegisterPageProps {
  onNavigate: (tab: string, param?: string) => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({ onNavigate }) => {
  const { register } = useAuth();
  const { cities, tr } = useApp();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+243');
  const [city, setCity] = useState('Goma');
  const [role, setRole] = useState('customer');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [welcomeSeconds, setWelcomeSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (welcomeSeconds === null) return;
    if (welcomeSeconds <= 0) {
      onNavigate('home');
      return;
    }
    const timer = setTimeout(() => {
      setWelcomeSeconds(prev => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [welcomeSeconds, onNavigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await register({
      full_name: fullName,
      email,
      phone,
      city,
      role,
      password
    });
    setLoading(false);

    if (res.success) {
      setWelcomeSeconds(4);
    } else {
      setError(res.error || 'Erreur lors de la création de compte');
    }
  };

  if (welcomeSeconds !== null) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl p-8 border border-emerald-200 shadow-2xl text-center space-y-5 relative overflow-hidden">
          {/* Animated floating celebration dots */}
          <div className="absolute top-4 left-6 w-3 h-3 rounded-full bg-emerald-400 animate-ping" />
          <div className="absolute top-6 right-8 w-2.5 h-2.5 rounded-full bg-amber-400 animate-bounce" />
          <div className="absolute bottom-6 left-10 w-2 h-2 rounded-full bg-teal-400 animate-pulse" />

          <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto animate-bounce shadow-inner">
            <CheckCircle2 className="w-12 h-12" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
            <span>{tr('Compte créé avec succès !', 'Account Created Successfully!', 'Akaunti imefunguliwa!')}</span>
          </div>

          <h2 className="text-2xl font-black text-slate-900">
            {tr(`Bienvenue, ${fullName || 'cher membre'} !`, `Welcome, ${fullName || 'valued member'}!`, `Karibu, ${fullName || 'mwanachama'}!`)}
          </h2>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {tr(
              'Votre compte Les Commissionaires est prêt. Découvrez dès maintenant nos biens immobiliers et véhicules vérifiés en RD Congo.',
              'Your Les Commissionaires account is ready. Explore verified real estate and vehicles across DR Congo.',
              'Akaunti yako ya Les Commissionaires iko tayari.'
            )}
          </p>

          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-emerald-600 h-full transition-all duration-1000 ease-linear"
              style={{ width: `${((4 - welcomeSeconds) / 4) * 100}%` }}
            />
          </div>

          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition"
          >
            {tr(`Continuer (${welcomeSeconds}s)`, `Continue (${welcomeSeconds}s)`, `Endelea (${welcomeSeconds}s)`)}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12 space-y-6">
      
      <div className="text-center space-y-2">
        <h1 className="text-2xl font-black text-slate-900">
          {tr('Créer un Compte', 'Create an Account', 'Fungua Akaunti')}
        </h1>
        <p className="text-xs text-slate-500">
          {tr('Rejoignez la communauté Les Commissionaires', 'Join the Les Commissionaires community', 'Jiunge na jumuiya ya Les Commissionaires')}
        </p>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <GoogleAuthButton
          label={tr('Créer mon compte avec Google', 'Create my account with Google', 'Fungua akaunti yangu na Google')}
          mode="register"
          role={role}
          city={city}
        />
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-wide text-slate-400 font-bold">
          <span className="h-px bg-slate-200 flex-1" />
          <span>{tr('ou remplir le formulaire', 'or fill the form', 'au jaza fomu')}</span>
          <span className="h-px bg-slate-200 flex-1" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs sm:text-sm">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">{tr('Nom et Prénom *', 'Full Name *', 'Jina Kamili *')}</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Ex: Patient Kalala"
                required
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">{tr('Adresse e-mail *', 'Email Address *', 'Barua pepe *')}</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="nom@exemple.cd"
                required
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">{tr('Téléphone (RDC)', 'Phone (DRC)', 'Simu (DRC)')}</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="+243 99..."
                required
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Ville', 'City', 'Mji')}</label>
              <select
                value={city}
                onChange={e => setCity(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-medium"
              >
                {cities.map(c => (
                  <option key={c.id} value={c.name}>
                    {c.name} ({c.province}){c.type === 'territoire' ? ' — Territoire' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Profil principal', 'Account Type', 'Aina ya Akaunti')}</label>
              <select
                value={role}
                onChange={e => setRole(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-medium"
              >
                <option value="customer">{tr('Client / Acheteur', 'Client / Buyer', 'Mteja / Mnunuzi')}</option>
                <option value="property_owner">{tr('Propriétaire Bailleur', 'Property Owner', 'Mmiliki wa Nyumba')}</option>
                <option value="vehicle_seller">{tr('Vendeur Véhicules', 'Vehicle Seller', 'Muuzaji wa Magari')}</option>
                <option value="commissionaire">{tr('Commissionnaire Agréé', 'Accredited Broker', 'Komisioneri Aliyeidhinishwa')}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">{tr('Mot de passe *', 'Password *', 'Neno la siri *')}</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={tr('Minimum 6 caractères', 'Minimum 6 characters', 'Angalau herufi 6')}
                required
                minLength={6}
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition shadow-md disabled:opacity-50 mt-2"
          >
            {loading ? tr('Création en cours...', 'Creating...', 'Inatengenezwa...') : tr('Créer mon Compte', 'Create Account', 'Fungua Akaunti')}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-500">
            Déjà inscrit ?{' '}
            <button
              onClick={() => onNavigate('login')}
              className="font-bold text-emerald-700 hover:text-emerald-800"
            >
              Se connecter
            </button>
          </p>
        </div>
      </div>

    </div>
  );
};
