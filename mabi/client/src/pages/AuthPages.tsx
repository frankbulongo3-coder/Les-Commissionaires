import React, { useEffect, useState } from 'react';
import { Leaf, Lock, Mail, User, Loader2, ShieldCheck, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { api, TOKEN_KEY } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast, fieldCls, labelCls, primaryBtn } from '../components/ui';
import type { NavigateFn } from '../components/Navbar';

const Shell: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({ title, subtitle, children }) => (
  <div className="min-h-[calc(100vh-4rem)] grid lg:grid-cols-2 animate-fade-up">
    <div className="hidden lg:block relative overflow-hidden">
      <img src="/market.jpg" alt="Fresh organic produce" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-leaf-950/85 via-leaf-950/30 to-transparent" />
      <div className="absolute bottom-0 p-10 text-white max-w-lg">
        <img src="/logo.png" alt="Mabi" className="h-14 w-auto bg-white rounded-2xl px-3 py-1.5 object-contain" />
        <p className="mt-5 text-2xl font-black leading-snug">Eat healthy, eat organic — and know exactly what you're eating.</p>
        <p className="mt-2 text-sm text-white/75 leading-relaxed">Verified foods, honest macros, water, weight and recipes. Your diary, always 30 seconds away.</p>
      </div>
    </div>
    <div className="flex items-center justify-center px-4 py-10 bg-[#f6f8f3]">
      <div className="w-full max-w-md">
        <div className="lg:hidden flex justify-center mb-6">
          <img src="/logo.png" alt="Mabi — eat healthy, eat organic" className="h-14 w-auto object-contain" />
        </div>
        <h1 className="text-3xl font-black text-leaf-950">{title}</h1>
        <p className="text-sm text-slate-500 mt-1.5">{subtitle}</p>
        <div className="mt-7 bg-white border border-leaf-100 rounded-[28px] shadow-sm p-6">{children}</div>
      </div>
    </div>
  </div>
);

const PasswordField: React.FC<{
  label: string; value: string; onChange: (v: string) => void; placeholder: string; autoComplete: string;
}> = ({ label, value, onChange, placeholder, autoComplete }) => {
  const [show, setShow] = useState(false);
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
        <button type="button" onClick={() => setShow(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-leaf-700" aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};

export const LoginPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { login, continueAsGuest } = useAuth();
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
      toast('Welcome back to Mabi.');
      onNavigate('diary');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Log in failed.', 'error');
    } finally { setBusy(false); }
  };

  const guest = async () => {
    setBusy(true);
    try {
      await continueAsGuest();
      toast('Guest diary ready — everything you log is saved to this guest account.');
      onNavigate('diary');
    } catch { toast('Could not start guest session.', 'error'); }
    finally { setBusy(false); }
  };

  return (
    <Shell title="Welcome back" subtitle="Log in to your Mabi diary, planner and progress.">
      <form onSubmit={submit} className="space-y-3.5">
        <div>
          <label className={labelCls}>Email</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required className={`${fieldCls} pl-10`} />
          </div>
        </div>
        <PasswordField label="Password" value={password} onChange={setPassword} placeholder="Your password" autoComplete="current-password" />
        <button type="submit" disabled={busy} className={`${primaryBtn} w-full py-3`}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Leaf className="w-4 h-4" />} Log in
        </button>
      </form>

      <div className="flex items-center gap-3 my-4">
        <span className="flex-1 h-px bg-leaf-100" /><span className="text-[11px] font-bold text-slate-400">OR</span><span className="flex-1 h-px bg-leaf-100" />
      </div>
      <button onClick={() => void guest()} disabled={busy} className="w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-leaf-300 text-leaf-800 font-bold text-sm py-3 hover:bg-leaf-50 transition disabled:opacity-60">
        Continue as guest <ArrowRight className="w-4 h-4" />
      </button>
      <p className="text-[11px] text-slate-400 text-center mt-2 leading-relaxed">Guest mode creates a real diary instantly — no email needed. Create a free account later for cross-device access.</p>

      <p className="mt-5 text-sm text-center text-slate-500">
        New to Mabi?{' '}
        <button onClick={() => onNavigate('register')} className="font-extrabold text-leaf-700 hover:text-leaf-600">Create a free account</button>
      </p>
      {needsAdmin && (
        <button onClick={() => onNavigate('admin-setup')} className="mt-3 w-full flex items-center justify-center gap-2 text-xs font-extrabold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl py-2.5 hover:bg-amber-100 transition">
          <ShieldCheck className="w-4 h-4" /> First installation — create the Mabi administrator
        </button>
      )}
    </Shell>
  );
};

export const RegisterPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { register } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [showBody, setShowBody] = useState(false);
  const [form, setForm] = useState({
    name: '', email: '', password: '', confirm: '',
    sex: 'female', age: '28', heightCm: '165', weightKg: '64', activity: 'moderate', goal: 'lose'
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) return toast('Passwords do not match.', 'error');
    if (form.password.length < 6) return toast('Password must be at least 6 characters.', 'error');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { name: form.name.trim(), email: form.email.trim(), password: form.password };
      if (showBody) {
        payload.sex = form.sex;
        payload.age = Number(form.age) || 30;
        payload.heightCm = Number(form.heightCm) || 170;
        payload.weightKg = Number(form.weightKg) || 70;
        payload.activity = form.activity;
        payload.goal = form.goal;
      }
      await register(payload);
      toast('Account created — welcome to Mabi! Your diary is ready.');
      onNavigate('diary');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Registration failed.', 'error');
    } finally { setBusy(false); }
  };

  return (
    <Shell title="Create your free account" subtitle="Your diary, water, weight and goals — saved and synced to you.">
      <form onSubmit={submit} className="space-y-3.5">
        <div>
          <label className={labelCls}>Full name</label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Aline Mugisha" autoComplete="name" required className={`${fieldCls} pl-10`} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Email</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="you@example.com" autoComplete="email" required className={`${fieldCls} pl-10`} />
          </div>
        </div>
        <PasswordField label="Password" value={form.password} onChange={v => setForm(f => ({ ...f, password: v }))} placeholder="At least 6 characters" autoComplete="new-password" />
        <PasswordField label="Confirm password" value={form.confirm} onChange={v => setForm(f => ({ ...f, confirm: v }))} placeholder="Repeat your password" autoComplete="new-password" />

        <button type="button" onClick={() => setShowBody(v => !v)} className="text-xs font-extrabold text-leaf-700 hover:text-leaf-600">
          {showBody ? '− Hide body details' : '+ Personalise my targets now (optional)'}
        </button>
        {showBody && (
          <div className="grid grid-cols-2 gap-2.5 bg-leaf-50/70 border border-leaf-100 rounded-2xl p-3.5 animate-pop">
            <div>
              <label className={labelCls}>Sex</label>
              <select value={form.sex} onChange={e => setForm(f => ({ ...f, sex: e.target.value }))} className={fieldCls}>
                <option value="female">Female</option><option value="male">Male</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Goal</label>
              <select value={form.goal} onChange={e => setForm(f => ({ ...f, goal: e.target.value }))} className={fieldCls}>
                <option value="lose">Lose weight</option><option value="maintain">Maintain</option><option value="gain">Gain healthily</option><option value="muscle">Build muscle</option>
              </select>
            </div>
            <div><label className={labelCls}>Age</label><input type="number" value={form.age} onChange={e => setForm(f => ({ ...f, age: e.target.value }))} className={fieldCls} /></div>
            <div><label className={labelCls}>Height (cm)</label><input type="number" value={form.heightCm} onChange={e => setForm(f => ({ ...f, heightCm: e.target.value }))} className={fieldCls} /></div>
            <div><label className={labelCls}>Weight (kg)</label><input type="number" step="0.1" value={form.weightKg} onChange={e => setForm(f => ({ ...f, weightKg: e.target.value }))} className={fieldCls} /></div>
            <div>
              <label className={labelCls}>Activity</label>
              <select value={form.activity} onChange={e => setForm(f => ({ ...f, activity: e.target.value }))} className={fieldCls}>
                <option value="sedentary">Sedentary</option><option value="light">Light</option><option value="moderate">Moderate</option><option value="active">Very active</option><option value="athlete">Athlete</option>
              </select>
            </div>
          </div>
        )}

        <button type="submit" disabled={busy} className={`${primaryBtn} w-full py-3`}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Leaf className="w-4 h-4" />} Create free account
        </button>
      </form>
      <p className="mt-5 text-sm text-center text-slate-500">
        Already have an account?{' '}
        <button onClick={() => onNavigate('login')} className="font-extrabold text-leaf-700 hover:text-leaf-600">Log in</button>
      </p>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-400 text-center">
        By creating an account you agree to use Mabi as a nutrition guide — not medical advice. Always check food labels and your clinician's guidance.
      </p>
    </Shell>
  );
};

export const AdminSetupPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { setUser } = useAuth();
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
    if (form.password !== form.confirm) return toast('Passwords do not match.', 'error');
    if (form.password.length < 8) return toast('Use at least 8 characters for the administrator password.', 'error');
    setBusy(true);
    try {
      const res = await api.auth.setupAdmin({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      localStorage.setItem(TOKEN_KEY, res.token);
      setUser(res.user);
      toast('Administrator created. Welcome to Mabi HQ.');
      onNavigate('admin');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Setup failed.', 'error');
    } finally { setBusy(false); }
  };

  return (
    <Shell title="Mabi administrator setup" subtitle="This one-time page exists only until the first admin account is created.">
      {checking ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> Checking installation…</p>
      ) : !needsAdmin ? (
        <div className="space-y-3">
          <p className="flex items-start gap-2.5 text-sm font-semibold text-leaf-800 bg-leaf-50 border border-leaf-100 rounded-2xl px-4 py-3">
            <ShieldCheck className="w-5 h-5 shrink-0 text-leaf-600" />
            An administrator account already exists, so setup is closed. Log in with the admin account to continue.
          </p>
          <button onClick={() => onNavigate('login')} className={`${primaryBtn} w-full py-3`}>Go to log in</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3.5">
          <div>
            <label className={labelCls}>Admin name</label>
            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Mabi Administrator" required className={fieldCls} />
          </div>
          <div>
            <label className={labelCls}>Admin email</label>
            <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="admin@mabi.africa" required className={fieldCls} />
          </div>
          <PasswordField label="Password (8+ characters)" value={form.password} onChange={v => setForm(f => ({ ...f, password: v }))} placeholder="Choose a strong password" autoComplete="new-password" />
          <PasswordField label="Confirm password" value={form.confirm} onChange={v => setForm(f => ({ ...f, confirm: v }))} placeholder="Repeat it" autoComplete="new-password" />
          <button type="submit" disabled={busy} className={`${primaryBtn} w-full py-3`}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />} Create administrator
          </button>
        </form>
      )}
    </Shell>
  );
};
