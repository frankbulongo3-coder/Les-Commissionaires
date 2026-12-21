import React, { useEffect, useState } from 'react';
import { Leaf, Lock, Mail, User, Loader2, ShieldCheck, ArrowRight, Eye, EyeOff, Store as StoreIcon } from 'lucide-react';
import { api, TOKEN_KEY } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast, fieldCls, labelCls, primaryBtn } from '../components/ui';
import type { NavigateFn } from '../components/Navbar';
import { useLang, goalLabel, type Lang } from '../i18n';
import { LocationSelects, type LocationValue } from '../components/LocationSelects';
import { MapPin } from 'lucide-react';

const Shell: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({ title, subtitle, children }) => {
  const { t } = useLang();
  return (
  <div className="min-h-[calc(100vh-4rem)] grid lg:grid-cols-2 animate-fade-up">
    <div className="hidden lg:block relative overflow-hidden">
      <img src="market.jpg" alt="Fresh organic produce" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-leaf-950/85 via-leaf-950/30 to-transparent" />
      <div className="absolute bottom-0 p-10 text-white max-w-lg">
        <img src="logo.png" alt="Mabi" className="h-14 w-auto bg-white rounded-2xl px-3 py-1.5 object-contain" />
        <p className="mt-5 text-2xl font-black leading-snug">{t('auth.shellTitle')}</p>
        <p className="mt-2 text-sm text-white/90 leading-relaxed">{t('auth.shellSub')}</p>
      </div>
    </div>
    <div className="flex items-center justify-center px-4 py-10 bg-[#f6f8f3]">
      <div className="w-full max-w-md">
        <div className="lg:hidden flex justify-center mb-6">
          <img src="logo.png" alt="Mabi" className="h-14 w-auto object-contain" />
        </div>
        <h1 className="text-3xl font-black text-leaf-950">{title}</h1>
        <p className="text-sm text-slate-500 mt-1.5">{subtitle}</p>
        <div className="mt-7 bg-white border border-leaf-100 rounded-[28px] shadow-sm p-6">{children}</div>
      </div>
    </div>
  </div>
  );
};

const PasswordField: React.FC<{
  label: string; value: string; onChange: (v: string) => void; placeholder: string; autoComplete: string;
}> = ({ label, value, onChange, placeholder, autoComplete }) => {
  const [show, setShow] = useState(false);
  const { t } = useLang();
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="relative">
        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type={show ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)}
          placeholder={placeholder} autoComplete={autoComplete} required
          className={`${fieldCls} pl-10 pr-11`}
        />
        <button type="button" onClick={() => setShow(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-leaf-700" aria-label={show ? t('auth.hidePw') : t('auth.showPw')}>
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};

export const LoginPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { login, continueAsGuest } = useAuth();
  const { t } = useLang();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [needsAdmin, setNeedsAdmin] = useState(false);

  useEffect(() => {
    api.auth.setupStatus().then(r => setNeedsAdmin(!!r.needsAdmin)).catch(() => {});
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(email.trim(), password);
      toast(t('auth.welcomeBack'));
      onNavigate('diary');
    } catch (err) {
      toast(err instanceof Error ? err.message : t('common.tryAgain'), 'error');
    } finally { setBusy(false); }
  };

  const guest = async () => {
    setBusy(true);
    try {
      await continueAsGuest();
      toast(t('auth.guestReady'));
      onNavigate('diary');
    } catch { toast(t('common.tryAgain'), 'error'); }
    finally { setBusy(false); }
  };

  return (
    <Shell title={t('auth.loginTitle')} subtitle={t('auth.loginSub')}>
      <form onSubmit={submit} className="space-y-3.5">
        <div>
          <label className={labelCls}>{t('auth.email')}</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required className={`${fieldCls} pl-10`} />
          </div>
        </div>
        <PasswordField label={t('auth.password')} value={password} onChange={setPassword} placeholder={t('auth.yourPassword')} autoComplete="current-password" />
        <button type="submit" disabled={busy} className={`${primaryBtn} w-full py-3`}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Leaf className="w-4 h-4" />} {t('auth.loginBtn')}
        </button>
      </form>

      <div className="flex items-center gap-3 my-4">
        <span className="flex-1 h-px bg-leaf-100" /><span className="text-[11px] font-bold text-slate-400">{t('common.or')}</span><span className="flex-1 h-px bg-leaf-100" />
      </div>
      <button onClick={() => void guest()} disabled={busy} className="w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-leaf-300 text-leaf-800 font-bold text-sm py-3 hover:bg-leaf-50/90 transition disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-300 disabled:opacity-90 disabled:cursor-not-allowed">
        {t('auth.continueGuest')} <ArrowRight className="w-4 h-4" />
      </button>
      <p className="text-[11px] text-slate-400 text-center mt-2 leading-relaxed">{t('auth.guestNote')}</p>

      <p className="mt-5 text-sm text-center text-slate-500">
        {t('auth.newToMabi')}{' '}
        <button onClick={() => onNavigate('register')} className="font-extrabold text-leaf-700 hover:text-leaf-600">{t('auth.createFree')}</button>
      </p>
      {needsAdmin && (
        <button onClick={() => onNavigate('admin-setup')} className="mt-3 w-full flex items-center justify-center gap-2 text-xs font-extrabold text-amber-700 bg-amber-50/90 border border-amber-200 rounded-xl py-2.5 hover:bg-amber-100 transition">
          <ShieldCheck className="w-4 h-4" /> {t('auth.adminSetupNote')}
        </button>
      )}
    </Shell>
  );
};

export const RegisterPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { register } = useAuth();
  const { t, lang } = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [showBody, setShowBody] = useState(false);
  const [ownerAccount, setOwnerAccount] = useState(false);
  const [location, setLocation] = useState<LocationValue>({ provinceId: '', cityId: '', communeId: '' });
  const [form, setForm] = useState({
    name: '', email: '', password: '', confirm: '',
    sex: 'female', age: '28', heightCm: '165', weightKg: '64', activity: 'moderate', goal: 'lose'
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) return toast(t('auth.pwMismatch'), 'error');
    if (form.password.length < 6) return toast(t('auth.pwShort'), 'error');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { name: form.name.trim(), email: form.email.trim(), password: form.password };
      if (ownerAccount) payload.accountType = 'owner';
      if (location.provinceId || location.cityId || location.communeId) {
        payload.location = {
          provinceId: location.provinceId || null,
          cityId: location.cityId || null,
          communeId: location.communeId || null
        };
      }
      if (showBody) {
        payload.sex = form.sex;
        payload.age = Number(form.age) || 30;
        payload.heightCm = Number(form.heightCm) || 170;
        payload.weightKg = Number(form.weightKg) || 70;
        payload.activity = form.activity;
        payload.goal = form.goal;
      }
      await register(payload);
      toast(t('auth.registeredWelcome'));
      onNavigate(ownerAccount ? 'owner' : 'diary');
    } catch (err) {
      toast(err instanceof Error ? err.message : t('common.tryAgain'), 'error');
    } finally { setBusy(false); }
  };

  return (
    <Shell title={t('auth.registerTitle')} subtitle={t('auth.registerSub')}>
      <form onSubmit={submit} className="space-y-3.5">
        <div>
          <label className={labelCls}>{t('auth.fullName')}</label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder={t('auth.namePh')} autoComplete="name" required className={`${fieldCls} pl-10`} />
          </div>
        </div>
        <div>
          <label className={labelCls}>{t('auth.email')}</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="you@example.com" autoComplete="email" required className={`${fieldCls} pl-10`} />
          </div>
        </div>
        <PasswordField label={t('auth.password')} value={form.password} onChange={v => setForm(f => ({ ...f, password: v }))} placeholder={t('auth.pwMin')} autoComplete="new-password" />
        <PasswordField label={t('auth.confirmPassword')} value={form.confirm} onChange={v => setForm(f => ({ ...f, confirm: v }))} placeholder={t('auth.pwRepeat')} autoComplete="new-password" />
        <div>
          <label className={`${labelCls} flex items-center gap-1.5`}><MapPin className="w-3.5 h-3.5 text-leaf-600" /> {t('geo.title')} <span className="normal-case font-semibold text-slate-400">({t('geo.optional')})</span></label>
          <LocationSelects value={location} onChange={setLocation} />
          <p className="mt-1 text-[11px] text-slate-400">{t('geo.help')}</p>
        </div>

        <label className={`flex items-start gap-3 rounded-2xl border-2 p-3.5 cursor-pointer transition ${ownerAccount ? 'border-amber-400 bg-amber-50/90' : 'border-slate-200 bg-white hover:border-amber-200'}`}>
          <input type="checkbox" checked={ownerAccount} onChange={e => setOwnerAccount(e.target.checked)} className="mt-0.5 w-4 h-4 accent-amber-500" />
          <span>
            <span className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900"><StoreIcon className="w-4 h-4 text-amber-600" /> {t('owner.registerOwner')}</span>
            <span className="block text-xs text-slate-500 mt-0.5">{t('owner.registerOwnerHint')}</span>
          </span>
        </label>

        <button type="button" onClick={() => setShowBody(v => !v)} className="text-xs font-extrabold text-leaf-700 hover:text-leaf-600">
          {showBody ? t('auth.hideBody') : t('auth.showBody')}
        </button>
        {showBody && (
          <div className="grid grid-cols-2 gap-2.5 bg-leaf-50/90 border border-leaf-100 rounded-2xl p-3.5 animate-pop">
            <div>
              <label className={labelCls}>{t('profile.sex')}</label>
              <select value={form.sex} onChange={e => setForm(f => ({ ...f, sex: e.target.value }))} className={fieldCls}>
                <option value="female">{t('profile.female')}</option><option value="male">{t('profile.male')}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{t('profile.goal')}</label>
              <select value={form.goal} onChange={e => setForm(f => ({ ...f, goal: e.target.value }))} className={fieldCls}>
                <option value="lose">{goalLabel('lose', lang)}</option><option value="maintain">{goalLabel('maintain', lang)}</option><option value="gain">{goalLabel('gain', lang)}</option><option value="muscle">{goalLabel('muscle', lang)}</option>
              </select>
            </div>
            <div><label className={labelCls}>{t('profile.age')}</label><input type="number" value={form.age} onChange={e => setForm(f => ({ ...f, age: e.target.value }))} className={fieldCls} /></div>
            <div><label className={labelCls}>{t('profile.heightCm')}</label><input type="number" value={form.heightCm} onChange={e => setForm(f => ({ ...f, heightCm: e.target.value }))} className={fieldCls} /></div>
            <div><label className={labelCls}>{t('profile.weightKg')}</label><input type="number" step="0.1" value={form.weightKg} onChange={e => setForm(f => ({ ...f, weightKg: e.target.value }))} className={fieldCls} /></div>
            <div>
              <label className={labelCls}>{t('profile.activity')}</label>
              <select value={form.activity} onChange={e => setForm(f => ({ ...f, activity: e.target.value }))} className={fieldCls}>
                <option value="sedentary">{t('profile.actSedentary')}</option><option value="light">{t('profile.actLight')}</option><option value="moderate">{t('profile.actModerate')}</option><option value="active">{t('profile.actActive')}</option><option value="athlete">{t('profile.actAthlete')}</option>
              </select>
            </div>
          </div>
        )}

        <button type="submit" disabled={busy} className={`${primaryBtn} w-full py-3`}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Leaf className="w-4 h-4" />} {t('auth.createAccountBtn')}
        </button>
      </form>
      <p className="mt-5 text-sm text-center text-slate-500">
        {t('auth.haveAccount')}{' '}
        <button onClick={() => onNavigate('login')} className="font-extrabold text-leaf-700 hover:text-leaf-600">{t('auth.loginBtn')}</button>
      </p>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-400 text-center">
        {t('auth.termsNote')}
      </p>
    </Shell>
  );
};

export const AdminSetupPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { setUser } = useAuth();
  const { t } = useLang();
  const toast = useToast();
  const [checking, setChecking] = useState(true);
  const [needsAdmin, setNeedsAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });

  useEffect(() => {
    api.auth.setupStatus().then(r => setNeedsAdmin(!!r.needsAdmin)).catch(() => setNeedsAdmin(false)).finally(() => setChecking(false));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) return toast(t('auth.pwMismatch'), 'error');
    if (form.password.length < 8) return toast(t('auth.adminPwShort'), 'error');
    setBusy(true);
    try {
      const res = await api.auth.setupAdmin({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      localStorage.setItem(TOKEN_KEY, res.token);
      setUser(res.user);
      toast(t('auth.adminCreated'));
      onNavigate('admin');
    } catch (err) {
      toast(err instanceof Error ? err.message : t('common.tryAgain'), 'error');
    } finally { setBusy(false); }
  };

  return (
    <Shell title={t('auth.adminSetupTitle')} subtitle={t('auth.adminSetupSub')}>
      {checking ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> {t('auth.checkingInstall')}</p>
      ) : !needsAdmin ? (
        <div className="space-y-3">
          <p className="flex items-start gap-2.5 text-sm font-semibold text-leaf-800 bg-leaf-50/90 border border-leaf-100 rounded-2xl px-4 py-3">
            <ShieldCheck className="w-5 h-5 shrink-0 text-leaf-600" />
            {t('auth.adminExists')}
          </p>
          <button onClick={() => onNavigate('login')} className={`${primaryBtn} w-full py-3`}>{t('auth.goLogin')}</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3.5">
          <div>
            <label className={labelCls}>{t('auth.adminName')}</label>
            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder={t('auth.adminNamePh')} required className={fieldCls} />
          </div>
          <div>
            <label className={labelCls}>{t('auth.adminEmail')}</label>
            <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="admin@mabi.africa" required className={fieldCls} />
          </div>
          <PasswordField label={t('auth.adminPassword')} value={form.password} onChange={v => setForm(f => ({ ...f, password: v }))} placeholder={t('auth.adminPasswordPh')} autoComplete="new-password" />
          <PasswordField label={t('auth.confirmPassword')} value={form.confirm} onChange={v => setForm(f => ({ ...f, confirm: v }))} placeholder={t('auth.pwRepeat')} autoComplete="new-password" />
          <button type="submit" disabled={busy} className={`${primaryBtn} w-full py-3`}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />} {t('auth.createAdminBtn')}
          </button>
        </form>
      )}
    </Shell>
  );
};
