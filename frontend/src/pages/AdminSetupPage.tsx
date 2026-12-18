import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { ShieldCheck, Mail, Lock, User, Phone, AlertCircle, CheckCircle2 } from 'lucide-react';

interface AdminSetupPageProps {
  onNavigate: (tab: string, param?: string) => void;
}

function readRecoveryTokenFromHash(): string | null {
  const hash = window.location.hash || '';
  const queryIndex = hash.indexOf('?');
  if (queryIndex === -1) return null;
  return new URLSearchParams(hash.slice(queryIndex + 1)).get('recovery');
}

export const AdminSetupPage: React.FC<AdminSetupPageProps> = ({ onNavigate }) => {
  const { tr } = useApp();
  const [recoveryToken] = useState<string | null>(() => readRecoveryTokenFromHash());
  const isRecovery = Boolean(recoveryToken);
  const [checking, setChecking] = useState(!isRecovery);
  const [recoveryChecking, setRecoveryChecking] = useState(isRecovery);
  const [recoveryValid, setRecoveryValid] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [recoveryEmail, setRecoveryEmail] = useState<string | null>(null);
  const [available, setAvailable] = useState(false);
  const [requiresSecret, setRequiresSecret] = useState(false);
  const [setupDisabled, setSetupDisabled] = useState(false);
  const [databaseReady, setDatabaseReady] = useState(false);
  const [setupUsed, setSetupUsed] = useState(false);
  const [statusCheckFailed, setStatusCheckFailed] = useState(false);

  const [fullName, setFullName] = useState('Les Commissionnaires Administrator');
  const [email, setEmail] = useState('admin@commissionaires243.store');
  const [phone, setPhone] = useState('+243');
  const [city, setCity] = useState('Goma');
  const [setupSecret, setSetupSecret] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(false);

  useEffect(() => {
    if (isRecovery) return;
    api.auth.getAdminSetupStatus()
      .then(res => {
        setRequiresSecret(Boolean(res.requires_secret));
        setSetupDisabled(Boolean(res.requires_secret && !res.configured));
        setDatabaseReady(Boolean(res.database_connected));
        setSetupUsed(Boolean(res.used));
        setAvailable(Boolean(res.success && res.available));
      })
      .catch(() => {
        setAvailable(false);
        setStatusCheckFailed(true);
      })
      .finally(() => setChecking(false));
  }, [isRecovery]);

  useEffect(() => {
    if (!recoveryToken) return;
    let cancelled = false;
    api.auth.validateAdminRecovery(recoveryToken)
      .then(res => {
        if (cancelled) return;
        if (res.success) {
          setRecoveryValid(true);
          const boundEmail = typeof res.email === 'string' ? res.email : '';
          setRecoveryEmail(boundEmail || null);
          setEmail(boundEmail);
          setDatabaseReady(Boolean(res.database_connected));
        } else {
          setRecoveryValid(false);
          setRecoveryError(res.error || tr(
            'Lien de récupération invalide ou expiré.',
            'Invalid or expired recovery link.',
            'Kiungo cha urejeshaji si sahihi au kimeisha.'
          ));
        }
      })
      .catch(() => {
        if (cancelled) return;
        setRecoveryValid(false);
        setRecoveryError(tr(
          'Impossible de vérifier le lien de récupération. Vérifiez que l’API fonctionne puis réessayez.',
          'Could not verify the recovery link. Confirm the API is running, then try again.',
          'Imeshindwa kuthibitisha kiungo cha urejeshaji. Hakikisha API inafanya kazi kisha ujaribu tena.'
        ));
      })
      .finally(() => {
        if (!cancelled) setRecoveryChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [recoveryToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        full_name: fullName,
        email,
        phone,
        city,
      };
      const res = recoveryToken
        ? await api.auth.recoverAdmin({ token: recoveryToken, ...payload })
        : await api.auth.setupAdminOnce(payload, setupSecret);
      if (res.success && res.token && typeof res.temporary_password === 'string') {
        setSetupSecret('');
        setTemporaryPassword(res.temporary_password);
        localStorage.setItem('lc_auth_token', res.token);
        setCreated(true);
        if (recoveryToken) {
          window.history.replaceState(
            null,
            '',
            `${window.location.pathname}${window.location.search}#/admin-setup`
          );
        }
      } else {
        setError(res.error || tr('Impossible de créer le compte.', 'Unable to create account.', 'Imeshindwa kutengeneza akaunti.'));
      }
    } catch {
      setError(tr('Erreur de connexion au serveur.', 'Server connection error.', 'Hitilafu ya kuunganisha na seva.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (checking || (isRecovery && recoveryChecking)) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center text-xs text-slate-500">
        {isRecovery
          ? tr('Vérification du lien de récupération...', 'Verifying recovery link...', 'Inakagua kiungo cha urejeshaji...')
          : tr('Vérification du lien unique...', 'Verifying one-time link...', 'Inakagua kiungo cha mara moja...')}
      </div>
    );
  }

  if (isRecovery && !recoveryValid) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-slate-900 flex items-center justify-center mx-auto shadow-md">
          <Lock className="w-7 h-7 text-amber-400" />
        </div>
        <h1 className="text-xl font-black text-slate-900">
          {tr('Lien de Récupération Invalide', 'Invalid Recovery Link', 'Kiungo cha Urejeshaji Batili')}
        </h1>
        <p className="text-xs text-slate-500 leading-relaxed">
          {recoveryError || tr(
            'Ce lien est invalide, expiré ou déjà utilisé. Générez un nouveau lien sur le serveur.',
            'This link is invalid, expired or already used. Generate a new link on the server.',
            'Kiungo hiki si sahihi, kimeisha au kimeshatumika. Tengeneza kiungo kipya kwenye seva.'
          )}
        </p>
        <button
          onClick={() => onNavigate('admin-access')}
          className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition"
        >
          {tr('Aller à la connexion Admin', 'Go to Admin Login', 'Nenda kwenye Kuingia kwa Admin')}
        </button>
      </div>
    );
  }

  if (!isRecovery && !available && !created) {
    const unavailableMessage = statusCheckFailed
      ? tr(
          'Impossible de vérifier le serveur. Vérifiez que l’API Node.js fonctionne puis rechargez cette page.',
          'Could not check the server. Confirm the Node.js API is running, then reload this page.',
          'Imeshindwa kuthibitisha seva. Hakikisha API ya Node.js inafanya kazi, kisha pakia ukurasa upya.'
        )
      :
      (!databaseReady
        ? tr(
            'La base de données MySQL n’est pas connectée. Configurez les variables MYSQL_* dans Setup Node.js App et redémarrez avant de créer le compte.',
            'MySQL is not connected. Set the MYSQL_* variables in Setup Node.js App and restart it before creating the account.',
            'MySQL haijaunganishwa. Weka vigezo vya MYSQL_* katika Setup Node.js App na uwashe upya kabla ya kutengeneza akaunti.'
          )
        : setupDisabled
          ? tr(
              'Ajoutez ADMIN_SETUP_SECRET dans les variables privées de Setup Node.js App puis redémarrez. Saisissez cette clé dans le formulaire; ne l’ajoutez jamais à l’URL.',
              'Add ADMIN_SETUP_SECRET in the private Setup Node.js App environment variables and restart. Enter the key in the form; never put it in the URL.',
              'Ongeza ADMIN_SETUP_SECRET kwenye vigezo vya siri vya Setup Node.js App na uwashe upya. Weka ufunguo kwenye fomu; usiuweke kwenye URL.'
            )
          : tr(
              'Le lien unique de création a déjà été utilisé. Connectez-vous avec le compte administrateur créé.',
              'The one-time setup has already been used. Sign in with the administrator account you created.',
              'Usanidi wa mara moja tayari umetumika. Ingia kwa akaunti ya msimamizi uliyounda.'
            ));

    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-slate-900 flex items-center justify-center mx-auto shadow-md">
          <Lock className="w-7 h-7 text-amber-400" />
        </div>
        <h1 className="text-xl font-black text-slate-900">
          {statusCheckFailed
            ? tr('Serveur Indisponible', 'Server Unavailable', 'Seva Haipatikani')
            : !databaseReady
              ? tr('Base de Données Requise', 'Database Required', 'Hifadhidata Inahitajika')
              : setupDisabled
            ? tr('Configuration Administrateur Requise', 'Admin Setup Configuration Required', 'Usanidi wa Admin Unahitajika')
            : setupUsed
              ? tr('Lien Unique Déjà Utilisé', 'One-Time Link Already Used', 'Kiungo Kimeshatumika')
              : tr('Configuration Indisponible', 'Setup Unavailable', 'Usanidi Haupatikani')}
        </h1>
        <p className="text-xs text-slate-500 leading-relaxed">
          {unavailableMessage}
        </p>
        {setupUsed && (
          <button
            onClick={() => onNavigate('admin-access')}
            className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition"
          >
            {tr('Aller à la connexion Admin', 'Go to Admin Login', 'Nenda kwenye Kuingia kwa Admin')}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12 space-y-6">
      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-slate-900 flex items-center justify-center mx-auto shadow-md">
          <ShieldCheck className="w-7 h-7 text-emerald-400" />
        </div>
        <h1 className="text-2xl font-black text-slate-900">
          {isRecovery
            ? tr('Récupération Administrateur', 'Admin Account Recovery', 'Urejeshaji wa Akaunti ya Admin')
            : tr('Création Unique Administrateur', 'One-Time Admin Account Setup', 'Usanidi wa Mara Moja wa Admin')}
        </h1>
        <p className="text-xs text-slate-500">
          {isRecovery
            ? tr(
                'Lien spécial à usage unique. Il crée un nouvel administrateur ou réinitialise le mot de passe de l’administrateur existant. Le mot de passe temporaire sera affiché une seule fois.',
                'One-time special link. It creates a new administrator or resets the existing administrator password. The temporary password is shown once.',
                'Kiungo maalum cha mara moja. Hutengeneza msimamizi mpya au hubadilisha nenosiri la msimamizi aliyepo. Nenosiri la muda linaonyeshwa mara moja.'
              )
            : tr(
                'Création sécurisée, une seule fois. Votre mot de passe temporaire sera généré et affiché une seule fois. Changez-le après connexion.',
                'Secure, one-time setup. A temporary password will be generated and shown once. Change it after signing in.',
                'Usanidi salama wa mara moja. Nenosiri la muda litatengenezwa na kuonyeshwa mara moja. Libadilishe baada ya kuingia.'
              )}
        </p>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
        {created ? (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs space-y-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
            <p className="text-center font-bold">
              {isRecovery
                ? tr('Compte super-administrateur récupéré et connexion ouverte.', 'Super-admin recovered and signed in.', 'Msimamizi mkuu amerejeshwa na umeingia.')
                : tr('Compte super-administrateur créé et connexion ouverte.', 'Super-admin created and signed in.', 'Msimamizi mkuu ameundwa na umeingia.')}
            </p>
            <div className="rounded-xl border border-emerald-200 bg-white p-3 space-y-2">
              <div>
                <span className="block text-slate-500">{tr('Compte administrateur', 'Admin account', 'Akaunti ya admin')}</span>
                <strong className="block text-slate-900">{fullName}</strong>
                <strong className="select-all text-slate-900">{email}</strong>
                <span className="block text-[10px] text-slate-500">admin · super_admin</span>
              </div>
              <div>
                <span className="block text-slate-500">{tr('Mot de passe temporaire — affiché une seule fois', 'Temporary password — shown once only', 'Nenosiri la muda — linaonyeshwa mara moja tu')}</span>
                <strong className="block select-all break-all font-mono text-slate-900">{temporaryPassword}</strong>
              </div>
            </div>
            <p className="text-center text-[11px]">
              {tr(
                'Enregistrez-le dans un gestionnaire de mots de passe maintenant. Vous êtes déjà connecté; changez-le depuis Gestion des utilisateurs.',
                'Save it in a password manager now. You are already signed in; change it from User Management.',
                'Ihifadhi kwenye kidhibiti cha nywila sasa. Tayari umeingia; libadilishe kwenye Usimamizi wa Watumiaji.'
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                setTemporaryPassword('');
                window.location.hash = '#/admin';
                window.location.reload();
              }}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-sm transition"
            >
              {tr('Continuer vers le tableau de bord Admin', 'Continue to Admin Dashboard', 'Endelea kwenye Dashibodi ya Admin')}
            </button>
          </div>
        ) : (
          <>
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {isRecovery && !databaseReady && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs">
                {tr(
                  'La base de données n’est pas connectée. La récupération sera refusée jusqu’à ce que MySQL soit disponible.',
                  'The database is not connected. Recovery will be refused until MySQL is available.',
                  'Hifadhidata haijaunganishwa. Urejeshaji utakataliwa hadi MySQL ipatikane.'
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs sm:text-sm">
              {requiresSecret && !isRecovery && (
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    {tr('Clé d’initialisation *', 'Setup Secret *', 'Siri ya Usanidi *')}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="password"
                      value={setupSecret}
                      onChange={e => setSetupSecret(e.target.value)}
                      required
                      autoComplete="off"
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="font-semibold text-slate-700 block mb-1">{tr('Nom complet *', 'Full Name *', 'Jina Kamili *')}</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="Directeur Général"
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
                    readOnly={!isRecovery || Boolean(recoveryEmail)}
                    placeholder="admin@commissionaires243.store"
                    required
                    className={`w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-xl font-medium ${
                      !isRecovery || recoveryEmail
                        ? 'bg-slate-100'
                        : 'bg-slate-50 focus:outline-none focus:border-emerald-600'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">{tr('Téléphone', 'Phone', 'Simu')}</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">{tr('Ville', 'City', 'Mji')}</label>
                  <select
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-medium"
                  >
                    <option value="Goma">Goma</option>
                    <option value="Kinshasa">Kinshasa</option>
                    <option value="Bukavu">Bukavu</option>
                    <option value="Lubumbashi">Lubumbashi</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-sm transition shadow-md disabled:opacity-50"
              >
                {submitting
                  ? tr('Création...', 'Creating...', 'Inatengeneza...')
                  : isRecovery
                    ? tr('Créer / réinitialiser l’admin', 'Create / Reset Admin', 'Tengeneza / Badilisha Admin')
                    : tr('Créer et afficher le mot de passe', 'Create Admin and Show Password', 'Tengeneza Admin na Uonyeshe Nenosiri')}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
