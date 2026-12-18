import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

interface GoogleCallbackPageProps {
  onNavigate: (tab: string, param?: string) => void;
}

const exchangePromises = new Map<string, Promise<{ success: boolean; error?: string }>>();

function parseCallbackParams(): URLSearchParams {
  const hash = window.location.hash;
  const queryIndex = hash.indexOf('?');
  return new URLSearchParams(queryIndex >= 0 ? hash.slice(queryIndex + 1) : '');
}

export const GoogleCallbackPage: React.FC<GoogleCallbackPageProps> = ({ onNavigate }) => {
  const { googleExchange } = useAuth();
  const { tr } = useApp();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [error, setError] = useState('');

  const messageForError = (code: string): string => {
    const messages: Record<string, string> = {
      google_denied: tr(
        'La connexion Google a été annulée.',
        'Google sign-in was cancelled.',
        'Kuingia kwa Google kumeghairiwa.'
      ),
      not_configured: tr(
        'La connexion Google n’est pas configurée sur le serveur.',
        'Google sign-in is not configured on the server.',
        'Kuingia kwa Google hakujasanidiwa kwenye seva.'
      ),
      invalid_state: tr(
        'La session de connexion Google a expiré. Veuillez réessayer.',
        'The Google login session expired. Please try again.',
        'Kipindi cha kuingia kwa Google kimeisha. Tafadhali jaribu tena.'
      ),
      exchange_failed: tr(
        'Impossible de vérifier la réponse de Google. Veuillez réessayer.',
        'Could not verify the Google response. Please try again.',
        'Imeshindwa kuthibitisha jibu la Google. Tafadhali jaribu tena.'
      ),
      profile_failed: tr(
        'Impossible de lire les informations de votre compte Google.',
        'Could not read your Google account information.',
        'Imeshindwa kusoma taarifa za akaunti yako ya Google.'
      ),
      email_unverified: tr(
        'Votre adresse e-mail Google n’est pas vérifiée.',
        'Your Google email address is not verified.',
        'Barua pepe yako ya Google haijathibitishwa.'
      ),
      no_account: tr(
        'Aucun compte Les Commissionnaires n’est associé à ce compte Google. Créez un compte avec Google pour continuer.',
        'No Les Commissionnaires account is linked to this Google account. Create an account with Google to continue.',
        'Hakuna akaunti ya Les Commissionnaires iliyounganishwa na akaunti hii ya Google. Fungua akaunti na Google kuendelea.'
      ),
      inactive: tr(
        'Ce compte a été suspendu.',
        'This account has been suspended.',
        'Akaunti hii imesimamishwa.'
      )
    };
    return messages[code] || tr(
      'Une erreur est survenue pendant la connexion Google. Veuillez réessayer.',
      'Something went wrong during Google sign-in. Please try again.',
      'Hitilafu imetokea wakati wa kuingia na Google. Tafadhali jaribu tena.'
    );
  };

  useEffect(() => {
    const params = parseCallbackParams();
    const returnedError = params.get('error');
    const code = params.get('code');

    if (returnedError) {
      setErrorCode(returnedError);
      setError(messageForError(returnedError));
      setStatus('error');
      return;
    }
    if (!code) {
      setStatus('error');
      setError(tr(
        'Code de connexion Google manquant.',
        'Google login code is missing.',
        'Msimbo wa kuingia wa Google haupo.'
      ));
      return;
    }

    let pending = exchangePromises.get(code);
    if (!pending) {
      pending = googleExchange(code);
      exchangePromises.set(code, pending);
    }

    pending.then(res => {
      if (res.success) {
        setStatus('success');
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}#/home`
        );
        onNavigate('home');
      } else {
        setStatus('error');
        setError(res.error || messageForError('server_error'));
      }
    }).catch(() => {
      setStatus('error');
      setError(messageForError('server_error'));
    });
    // This page runs exactly once per Google callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (status === 'loading' || status === 'success') {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm text-center space-y-4">
          {status === 'loading' ? (
            <Loader2 className="w-10 h-10 text-emerald-600 animate-spin mx-auto" />
          ) : (
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
          )}
          <h1 className="text-lg font-black text-slate-900">
            {status === 'loading'
              ? tr('Connexion Google en cours...', 'Signing in with Google...', 'Inaingia na Google...')
              : tr('Connexion réussie', 'Signed in successfully', 'Umeingia kwa mafanikio')}
          </h1>
          <p className="text-xs text-slate-500">
            {tr(
              'Vérification sécurisée de votre compte Google.',
              'Securely verifying your Google account.',
              'Kuthibitisha akaunti yako ya Google kwa usalama.'
            )}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
        <h1 className="text-lg font-black text-slate-900">
          {tr('Connexion Google impossible', 'Google sign-in failed', 'Kuingia kwa Google kumeshindikana')}
        </h1>
        <p className="text-xs text-slate-500 leading-relaxed">{error}</p>
        <div className="pt-2 flex flex-col gap-2">
          {errorCode === 'no_account' && (
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition"
            >
              {tr('Créer un compte', 'Create an account', 'Fungua akaunti')}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition"
          >
            {tr('Retour à la connexion', 'Back to sign-in', 'Rudi kwenye kuingia')}
          </button>
        </div>
      </div>
    </div>
  );
};
