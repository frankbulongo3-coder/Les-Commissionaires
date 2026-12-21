import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck, Users, Apple, UtensilsCrossed, NotebookPen, Clock3, Crown,
  Check, X, Trash2, RefreshCw, BadgeCheck
} from 'lucide-react';
import { api, fmt, prettyDate, type Food } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Spinner, EmptyState, useToast, primaryBtn } from '../components/ui';
import type { NavigateFn } from '../components/Navbar';
import { useLang } from '../i18n';

export const AdminPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { user, isAdmin } = useAuth();
  const { t, locale } = useLang();
  const toast = useToast();
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [pendingFoods, setPendingFoods] = useState<Food[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, u, f, sub] = await Promise.all([
        api.admin.stats(),
        api.admin.users(),
        api.foods.list({ limit: '300' }),
        api.admin.subscriptions()
      ]);
      setStats(s);
      setUsers(u.users || []);
      setPendingFoods((f.foods || []).filter((x: Food) => !x.verified));
      setSubscriptions(sub.subscriptions || []);
    } catch (e) {
      toast(e instanceof Error ? e.message : t('admin.loadError'), 'error');
    } finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { if (isAdmin) void load(); else setLoading(false); }, [isAdmin, load]);

  if (!user) return null;
  if (!isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14 animate-fade-up">
        <EmptyState icon={<ShieldCheck className="w-7 h-7" />} title={t('admin.onlyTitle')} text={t('admin.onlyText')}>
          <button onClick={() => onNavigate('login')} className={primaryBtn}>{t('admin.goLogin')}</button>
        </EmptyState>
      </div>
    );
  }
  if (loading && !stats) return <div className="max-w-6xl mx-auto px-4 py-10"><Spinner label={t('admin.loading')} /></div>;

  const patchUser = async (id: string, data: Record<string, unknown>, msg: string) => {
    try {
      const res = await api.admin.updateUser(id, data);
      setUsers(list => list.map(u => (u.id === id ? res.user : u)));
      toast(msg);
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  const verifyFood = async (food: Food) => {
    try {
      const res = await api.foods.update(food.id, { verified: !food.verified });
      setPendingFoods(list => list.filter(f => f.id !== food.id));
      setStats((s: any) => (s ? { ...s, pendingFoods: Math.max(0, s.pendingFoods - 1) } : s));
      toast(t('admin.verifiedToast', { name: res.food.name }));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  const deleteFood = async (food: Food) => {
    if (!window.confirm(t('admin.deleteFoodConfirm', { name: food.name }))) return;
    try {
      await api.foods.remove(food.id);
      setPendingFoods(list => list.filter(f => f.id !== food.id));
      toast(t('admin.foodDeleted'));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  const patchSubscription = async (id: string, status: string) => {
    try {
      const res = await api.admin.updateSubscription(id, { status });
      setSubscriptions(list => list.map(s => (s.id === id ? res.subscription : s)));
      toast(status === 'active' ? t('admin.activeToast') : t('admin.rejectedToast'));
      void load();
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-amber-600 flex items-center gap-1.5"><ShieldCheck className="w-4 h-4" /> {t('admin.eyebrow')}</p>
          <h1 className="mt-1.5 text-3xl font-black text-leaf-950">{t('admin.title')}</h1>
          <p className="mt-2 text-slate-600 max-w-2xl">{t('admin.text')}</p>
        </div>
        <button onClick={() => void load()} className="inline-flex items-center gap-2 text-sm font-bold border border-leaf-200 bg-white hover:border-leaf-400 px-4 py-2.5 rounded-xl transition">
          <RefreshCw className="w-4 h-4 text-leaf-600" /> {t('admin.refresh')}
        </button>
      </div>

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-6">
          {[
            [Users, fmt(stats.users), t('admin.members')],
            [Apple, fmt(stats.foods), t('admin.foodsDb')],
            [Clock3, fmt(stats.pendingFoods), t('admin.awaiting')],
            [NotebookPen, fmt(stats.diaryEntries), t('admin.diaryEntries')],
            [Crown, `${fmt(stats.pendingSubscriptions)} ${t('admin.pendingWord')}`, t('admin.plusPending')]
          ].map(([Icon, v, l]: any) => (
            <div key={l} className="bg-white border border-leaf-100 rounded-[20px] p-4 shadow-sm">
              <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center"><Icon className="w-5 h-5" /></span>
              <p className="mt-2 text-xl font-black text-leaf-950 leading-tight">{v}</p>
              <p className="text-[11px] font-bold text-slate-400">{l}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-5 mt-5 items-start">
        {/* Pending foods */}
        <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-5">
          <h2 className="font-extrabold text-leaf-950 flex items-center gap-2"><BadgeCheck className="w-5 h-5 text-leaf-600" /> {t('admin.pendingFoodsT')} <span className="text-xs font-bold text-slate-400">({pendingFoods.length})</span></h2>
          {pendingFoods.length === 0 ? (
            <p className="text-sm text-slate-500 mt-3">{t('admin.allClear')}</p>
          ) : (
            <ul className="mt-3 divide-y divide-leaf-50 max-h-[420px] overflow-y-auto">
              {pendingFoods.map(f => (
                <li key={f.id} className="py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-leaf-950 truncate">{f.name} {f.isOrganic && <span className="text-[10px] font-extrabold uppercase bg-leaf-600 text-white px-1.5 py-0.5 rounded-full ml-1">{t('food.organic')}</span>}</p>
                    <p className="text-[11px] text-slate-400">{f.category} · {fmt(f.nutrients.calories)} kcal · P {fmt(f.nutrients.protein, 1)}g · C {fmt(f.nutrients.carbs, 1)}g · F {fmt(f.nutrients.fat, 1)}g {t('home.per100g')}</p>
                  </div>
                  <button onClick={() => void verifyFood(f)} className="shrink-0 inline-flex items-center gap-1 text-xs font-extrabold bg-leaf-600 hover:bg-leaf-500 text-white px-3 py-2 rounded-lg transition"><Check className="w-3.5 h-3.5" /> {t('admin.verify')}</button>
                  <button onClick={() => void deleteFood(f)} className="shrink-0 p-2 text-slate-400 hover:text-red-500 transition" aria-label={t('admin.deleteFood')}><Trash2 className="w-4 h-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Subscriptions */}
        <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-5">
          <h2 className="font-extrabold text-leaf-950 flex items-center gap-2"><Crown className="w-5 h-5 text-amber-500" /> {t('admin.plusOrders')} <span className="text-xs font-bold text-slate-400">({subscriptions.length})</span></h2>
          {subscriptions.length === 0 ? (
            <p className="text-sm text-slate-500 mt-3">{t('admin.noOrders')}</p>
          ) : (
            <ul className="mt-3 divide-y divide-leaf-50 max-h-[420px] overflow-y-auto">
              {subscriptions.map((s: any) => (
                <li key={s.id} className="py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-leaf-950 truncate">{s.userEmail}</p>
                    <p className="text-[11px] text-slate-400">
                      ${s.amountUSD}{t('admin.mo')} · {s.paymentMethod || '—'}{s.reference ? ` · ref: ${s.reference}` : ''} · {prettyDate(String(s.createdAt).slice(0, 10), locale)}
                    </p>
                  </div>
                  <span className={`text-[10px] font-extrabold uppercase tracking-wide px-2 py-1 rounded-full shrink-0 ${s.status === 'active' ? 'bg-leaf-50 text-leaf-700 border border-leaf-200' : s.status === 'rejected' ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                    {t('admin.status' + String(s.status || '').charAt(0).toUpperCase() + String(s.status || '').slice(1))}
                  </span>
                  {s.status === 'pending' && (
                    <>
                      <button onClick={() => void patchSubscription(s.id, 'active')} className="shrink-0 inline-flex items-center gap-1 text-xs font-extrabold bg-leaf-600 hover:bg-leaf-500 text-white px-3 py-2 rounded-lg transition"><Check className="w-3.5 h-3.5" /> {t('admin.confirm')}</button>
                      <button onClick={() => void patchSubscription(s.id, 'rejected')} className="shrink-0 inline-flex items-center gap-1 text-xs font-extrabold border border-red-200 text-red-600 px-3 py-2 rounded-lg hover:bg-red-50 transition"><X className="w-3.5 h-3.5" /> {t('admin.reject')}</button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Users */}
      <section className="mt-5 bg-white border border-leaf-100 rounded-[24px] shadow-sm p-5 overflow-x-auto">
        <h2 className="font-extrabold text-leaf-950 flex items-center gap-2"><Users className="w-5 h-5 text-leaf-600" /> {t('admin.membersT')} <span className="text-xs font-bold text-slate-400">({users.length})</span></h2>
        <table className="w-full text-sm mt-4 min-w-[640px]">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 border-b border-leaf-100">
              <th className="py-2 pr-3 font-extrabold">{t('admin.member')}</th>
              <th className="py-2 pr-3 font-extrabold">{t('admin.plan')}</th>
              <th className="py-2 pr-3 font-extrabold">{t('admin.role')}</th>
              <th className="py-2 pr-3 font-extrabold">{t('admin.status')}</th>
              <th className="py-2 font-extrabold">{t('admin.joined')}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u: any) => (
              <tr key={u.id} className="border-b border-leaf-50">
                <td className="py-3 pr-3">
                  <span className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-full mabi-gradient-bg text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">{u.name?.split(/\s+/).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()}</span>
                    <span className="min-w-0">
                      <span className="block font-bold text-leaf-950 truncate max-w-[200px]">{u.name}{u.id === user.id ? ` ${t('admin.you')}` : ''}</span>
                      <span className="block text-[11px] text-slate-400 truncate max-w-[220px]">{u.email}</span>
                    </span>
                  </span>
                </td>
                <td className="py-3 pr-3">
                  <select
                    value={u.plan || 'free'}
                    onChange={e => void patchUser(u.id, { plan: e.target.value }, t('admin.planSet', { p: e.target.value }))}
                    className="rounded-lg border border-leaf-200 px-2 py-1.5 text-xs font-bold bg-white"
                  >
                    <option value="free">{t('profile.freeBadge')}</option>
                    <option value="plus">Plus</option>
                  </select>
                </td>
                <td className="py-3 pr-3">
                  <select
                    value={u.role}
                    onChange={e => void patchUser(u.id, { role: e.target.value }, t('admin.roleSet', { r: e.target.value }))}
                    className="rounded-lg border border-leaf-200 px-2 py-1.5 text-xs font-bold bg-white"
                  >
                    <option value="user">{t('admin.roleUser')}</option>
                    <option value="admin">{t('admin.roleAdmin')}</option>
                    <option value="guest">{t('admin.roleGuest')}</option>
                  </select>
                </td>
                <td className="py-3 pr-3">
                  <button
                    onClick={() => void patchUser(u.id, { isActive: u.isActive === false ? true : false }, u.isActive === false ? t('admin.reenabled') : t('admin.disabledToast'))}
                    className={`text-[11px] font-extrabold px-2.5 py-1.5 rounded-full border transition ${u.isActive === false ? 'bg-red-50 text-red-600 border-red-100' : 'bg-leaf-50 text-leaf-700 border-leaf-200'}`}
                  >
                    {u.isActive === false ? t('admin.disabled') : t('admin.enabled')}
                  </button>
                </td>
                <td className="py-3 text-xs font-semibold text-slate-400">{u.createdAt ? prettyDate(String(u.createdAt).slice(0, 10), locale) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-[11px] text-slate-400 flex items-center gap-1.5"><UtensilsCrossed className="w-3.5 h-3.5" /> {t('admin.safeguards')}</p>
      </section>
    </div>
  );
};
