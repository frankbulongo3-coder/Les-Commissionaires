import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { GoogleAuthButton } from '../components/GoogleAuthButton';
import { ShieldCheck, Mail, Lock, AlertCircle, ArrowRight, UserCheck } from 'lucide-react';

interface LoginPageProps {
  onNavigate: (tab: string, param?: string) => void;
  adminMode?: boolean;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate, adminMode = false }) => {
  const { login } = useAuth();
  const { tr } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await login(email, password);
    setLoading(false);

    if (res.success) {
      if (adminMode) {
        onNavigate('admin');
      } else {
        onNavigate('home');
      }
    } else {
      setError(res.error || tr('Erreur de connexion', 'Login error', 'Hitilafu ya kuingia'));
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 space-y-6">
      
      {/* Brand Header */}
      <div className="text-center space-y-2">
        {adminMode && (
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-black text-2xl mx-auto shadow-md bg-slate-900">
            <ShieldCheck className="w-7 h-7 text-amber-400" />
          </div>
        )}
        <h1 className="text-2xl font-black text-slate-900">
          {adminMode
            ? tr('Accès Privé Administration', 'Private Admin Access', 'Ufikiaji wa Siri wa Utawala')
            : tr('Connexion à votre Espace', 'Sign In to Your Account', 'Ingia kwenye Akaunti Yako')}
        </h1>
        <p className="text-xs text-slate-500">
          {adminMode
            ? tr('Portail réservé à la Direction Générale Cross Pixel', 'Portal restricted to Cross Pixel Management', 'Lango maalum kwa Uongozi wa Cross Pixel')
            : 'Les Commissionaires — Cross Pixel Agency RDC'}
        </p>
      </div>

      {/* Form */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!adminMode && (
          <>
            <GoogleAuthButton
              label={tr('Continuer avec Google', 'Continue with Google', 'Endelea na Google')}
              mode="login"
            />
            <div className="flex items-center gap-2 text-[10px] uppercase tracking-wide text-slate-400 font-bold">
              <span className="h-px bg-slate-200 flex-1" />
              <span>{tr('ou', 'or', 'au')}</span>
              <span className="h-px bg-slate-200 flex-1" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">{tr('Adresse e-mail', 'Email Address', 'Barua pepe')}</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="votre.email@domaine.cd"
                required
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">{tr('Mot de passe', 'Password', 'Neno la siri')}</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition shadow-md disabled:opacity-50"
          >
            {loading ? tr('Connexion en cours...', 'Signing in...', 'Inaingia...') : tr('Se Connecter', 'Sign In', 'Ingia')}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-500">
            {tr('Pas encore de compte ?', "Don't have an account?", 'Huna akaunti bado?')}{' '}
            <button
              onClick={() => onNavigate('register')}
              className="font-bold text-emerald-700 hover:text-emerald-800"
            >
              {tr('Créer un compte', 'Create Account', 'Fungua Akaunti')}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};
