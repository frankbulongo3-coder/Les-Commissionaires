import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck, Users, Apple, UtensilsCrossed, NotebookPen, Clock3, Crown,
  Check, X, Trash2, RefreshCw, BadgeCheck, Bike, Store as StoreIcon, Package, Activity, TrendingUp, Radio,
  Wallet, DollarSign, ShoppingBag, Truck, Percent, FileDown, PiggyBank, MapPin, TriangleAlert, Settings
} from 'lucide-react';
import { api, fmt, prettyDate, TOKEN_KEY, type Food, type Store, type StoreProduct, type MarketOrder, type Courier } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Spinner, EmptyState, useToast, primaryBtn, ghostBtn, fieldCls, labelCls } from '../components/ui';
import type { NavigateFn } from '../components/Navbar';
import { LiveMap } from '../components/LiveMap';
import { statusChipClass } from './TrackOrderPage';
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
      <MonitoringDashboard />
      <FinancePanel />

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
              <span className="w-9 h-9 rounded-xl bg-amber-50/90 text-amber-600 flex items-center justify-center"><Icon className="w-5 h-5" /></span>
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
                  <span className={`text-[10px] font-extrabold uppercase tracking-wide px-2 py-1 rounded-full shrink-0 ${s.status === 'active' ? 'bg-leaf-50/90 text-leaf-700 border border-leaf-200' : s.status === 'rejected' ? 'bg-red-50/90 text-red-600 border border-red-100' : 'bg-amber-50/90 text-amber-700 border border-amber-200'}`}>
                    {t('admin.status' + String(s.status || '').charAt(0).toUpperCase() + String(s.status || '').slice(1))}
                  </span>
                  {s.status === 'pending' && (
                    <>
                      <button onClick={() => void patchSubscription(s.id, 'active')} className="shrink-0 inline-flex items-center gap-1 text-xs font-extrabold bg-leaf-600 hover:bg-leaf-500 text-white px-3 py-2 rounded-lg transition"><Check className="w-3.5 h-3.5" /> {t('admin.confirm')}</button>
                      <button onClick={() => void patchSubscription(s.id, 'rejected')} className="shrink-0 inline-flex items-center gap-1 text-xs font-extrabold border border-red-200 text-red-600 px-3 py-2 rounded-lg hover:bg-red-50/90 transition"><X className="w-3.5 h-3.5" /> {t('admin.reject')}</button>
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
                    <option value="owner">{t('admin.roleOwner')}</option>
                    <option value="admin">{t('admin.roleAdmin')}</option>
                    <option value="guest">{t('admin.roleGuest')}</option>
                  </select>
                </td>
                <td className="py-3 pr-3">
                  <button
                    onClick={() => void patchUser(u.id, { isActive: u.isActive === false ? true : false }, u.isActive === false ? t('admin.reenabled') : t('admin.disabledToast'))}
                    className={`text-[11px] font-extrabold px-2.5 py-1.5 rounded-full border transition ${u.isActive === false ? 'bg-red-50/90 text-red-600 border-red-100' : 'bg-leaf-50/90 text-leaf-700 border-leaf-200'}`}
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

      <MarketAdmin />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Marketplace & delivery administration (orders, stores, products, couriers)
// ---------------------------------------------------------------------------
const ORDER_STATUSES_ADMIN = ['pending', 'confirmed', 'preparing', 'picked_up', 'on_the_way', 'delivered', 'cancelled'];
const adminSelectCls = 'rounded-lg border border-leaf-200 px-2 py-1.5 text-xs font-bold bg-white';

const MarketAdmin: React.FC = () => {
  const { t } = useLang();
  const toast = useToast();
  const [orders, setOrders] = useState<MarketOrder[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [foods, setFoods] = useState<Food[]>([]);
  const [ownerUsers, setOwnerUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [storeForm, setStoreForm] = useState({ name: '', province: '', city: '', address: '', phone: '', hours: '07:00 – 22:00', lat: '', lng: '' });
  const [productStoreId, setProductStoreId] = useState('');
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [productForm, setProductForm] = useState({ foodId: '', price: '', stock: '' });
  const [productDrafts, setProductDrafts] = useState<Record<string, { price: string; stock: string }>>({});
  const [courierForm, setCourierForm] = useState({ name: '', phone: '', pin: '', vehicle: 'Moto', province: '', city: '' });

  const loadProducts = useCallback(async (storeId: string) => {
    if (!storeId) { setProducts([]); return; }
    try {
      const r = await api.market.store(storeId);
      setProducts(r.products || []);
    } catch { setProducts([]); }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [o, s2, c, f, u] = await Promise.all([
        api.market.adminOrders(),
        api.market.stores(),
        api.market.adminCouriers(),
        api.foods.list({ limit: '300' }),
        api.admin.users().catch(() => ({ users: [] }))
      ]);
      setOrders(o.orders || []);
      setStores(s2.stores || []);
      setCouriers(c.couriers || []);
      setOwnerUsers((u.users || []).filter((x: any) => x.role === 'owner' || x.role === 'admin'));
      setFoods((f.foods || []).filter((x: Food) => x.verified));
      setProductStoreId(prev => prev || (s2.stores?.[0]?.id || ''));
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast, t]);

  useEffect(() => { void loadAll(); }, [loadAll]);
  useEffect(() => { void loadProducts(productStoreId); }, [productStoreId, loadProducts]);

  const fail = (e: unknown) => toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');

  const updateOrder = async (id: string, patch: Record<string, unknown>) => {
    try {
      const r = await api.market.adminUpdateOrder(id, patch);
      setOrders(list => list.map(o => (o.id === id ? r.order : o)));
      toast(t('admin.mSaved'));
    } catch (e) { fail(e); }
  };

  const createStore = async () => {
    if (!storeForm.name.trim()) return;
    try {
      await api.market.adminCreateStore({
        ...storeForm,
        lat: storeForm.lat ? Number(storeForm.lat) : null,
        lng: storeForm.lng ? Number(storeForm.lng) : null
      });
      setStoreForm({ name: '', province: '', city: '', address: '', phone: '', hours: '07:00 – 22:00', lat: '', lng: '' });
      toast(t('admin.mSaved'));
      await loadAll();
    } catch (e) { fail(e); }
  };

  const toggleStore = async (st: Store) => {
    try {
      await api.market.adminUpdateStore(st.id, { isOpen: !st.isOpen });
      await loadAll();
    } catch (e) { fail(e); }
  };

  const assignStoreOwner = async (st: Store, ownerId: string) => {
    try {
      await api.market.adminUpdateStore(st.id, { ownerId: ownerId || null });
      toast(t('admin.mOwnerSaved'));
      await loadAll();
    } catch (e) { fail(e); }
  };

  const removeStore = async (id: string) => {
    try {
      await api.market.adminDeleteStore(id);
      toast(t('admin.mDeleted'));
      await loadAll();
    } catch (e) { fail(e); }
  };

  const createProduct = async () => {
    if (!productStoreId || !productForm.foodId) return;
    try {
      await api.market.adminCreateProduct({
        storeId: productStoreId,
        foodId: productForm.foodId,
        price: Number(productForm.price) || 0,
        stock: parseInt(productForm.stock, 10) || 0
      });
      setProductForm({ foodId: '', price: '', stock: '' });
      toast(t('admin.mSaved'));
      await loadProducts(productStoreId);
    } catch (e) { fail(e); }
  };

  const saveProduct = async (prod: StoreProduct) => {
    const draft = productDrafts[prod.id];
    try {
      await api.market.adminUpdateProduct(prod.id, {
        price: draft?.price !== undefined && draft.price !== '' ? Number(draft.price) : prod.price,
        stock: draft?.stock !== undefined && draft.stock !== '' ? parseInt(draft.stock, 10) || 0 : prod.stock
      });
      toast(t('admin.mSaved'));
      await loadProducts(productStoreId);
    } catch (e) { fail(e); }
  };

  const removeProduct = async (id: string) => {
    try {
      await api.market.adminDeleteProduct(id);
      toast(t('admin.mDeleted'));
      await loadProducts(productStoreId);
    } catch (e) { fail(e); }
  };

  const createCourier = async () => {
    if (!courierForm.name.trim() || !courierForm.phone.trim() || !courierForm.pin.trim()) return;
    try {
      await api.market.adminCreateCourier(courierForm);
      setCourierForm({ name: '', phone: '', pin: '', vehicle: 'Moto', province: '', city: '' });
      toast(t('admin.mSaved'));
      await loadAll();
    } catch (e) { fail(e); }
  };

  const toggleCourier = async (c: Courier) => {
    try {
      await api.market.adminUpdateCourier(c.id, { available: !c.available });
      await loadAll();
    } catch (e) { fail(e); }
  };

  const removeCourier = async (id: string) => {
    try {
      await api.market.adminDeleteCourier(id);
      toast(t('admin.mDeleted'));
      await loadAll();
    } catch (e) { fail(e); }
  };

  const sectionCls = 'mt-8 bg-white border border-leaf-100 rounded-3xl shadow-sm p-5 sm:p-7';
  const h2Cls = 'text-xl font-black text-leaf-950 flex items-center gap-2.5';

  return (
    <>
      {/* Orders */}
      <section className={sectionCls}>
        <h2 className={h2Cls}><Package className="w-6 h-6 text-leaf-700" /> {t('admin.mTitle')} — {t('admin.mOrders')}</h2>
        {loading ? (
          <Spinner label={t('common.loading')} />
        ) : orders.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">—</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-400 border-b border-leaf-100">
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Client</th>
                  <th className="py-2 pr-3">{t('admin.mStatus')}</th>
                  <th className="py-2 pr-3">{t('admin.mAssign')}</th>
                  <th className="py-2 pr-3">{t('admin.mPayment')}</th>
                  <th className="py-2">Total</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(o => (
                  <tr key={o.id} className="border-b border-leaf-50 align-top">
                    <td className="py-3 pr-3">
                      <span className="font-black text-leaf-950">{o.code}</span>
                      <span className="block text-[11px] text-slate-400">{o.storeName} · {o.items.reduce((s, i) => s + i.qty, 0)} item(s)</span>
                    </td>
                    <td className="py-3 pr-3">
                      <span className="font-semibold text-leaf-950">{o.customer.name}</span>
                      <span className="block text-[11px] text-slate-400">{o.customer.phone} · {o.customer.city}</span>
                    </td>
                    <td className="py-3 pr-3">
                      <select value={o.status} onChange={e => void updateOrder(o.id, { status: e.target.value })} className={adminSelectCls}>
                        {ORDER_STATUSES_ADMIN.map(s2 => <option key={s2} value={s2}>{t(`market.status.${s2}`)}</option>)}
                      </select>
                    </td>
                    <td className="py-3 pr-3">
                      <select value={o.courierId || ''} onChange={e => void updateOrder(o.id, { courierId: e.target.value || null })} className={adminSelectCls}>
                        <option value="">{t('admin.mNoCourier')}</option>
                        {couriers.map(c => <option key={c.id} value={c.id}>{c.name} ({c.city})</option>)}
                      </select>
                    </td>
                    <td className="py-3 pr-3">
                      <select value={o.paymentStatus} onChange={e => void updateOrder(o.id, { paymentStatus: e.target.value })} className={adminSelectCls}>
                        <option value="pending">{t('track.unpaid')}</option>
                        <option value="paid">{t('track.paid')}</option>
                      </select>
                      <span className="block text-[11px] text-slate-400 mt-1">{o.paymentMethod}</span>
                    </td>
                    <td className="py-3 font-black text-leaf-950">${Number(o.total).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Stores */}
      <section className={sectionCls}>
        <h2 className={h2Cls}><StoreIcon className="w-6 h-6 text-leaf-700" /> {t('admin.mStores')}</h2>
        <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div><label className={labelCls}>{t('admin.mStoreName')}</label><input value={storeForm.name} onChange={e => setStoreForm({ ...storeForm, name: e.target.value })} className={fieldCls} /></div>
          <div><label className={labelCls}>{t('admin.mProvince')}</label><input value={storeForm.province} onChange={e => setStoreForm({ ...storeForm, province: e.target.value })} className={fieldCls} /></div>
          <div><label className={labelCls}>{t('admin.mCity')}</label><input value={storeForm.city} onChange={e => setStoreForm({ ...storeForm, city: e.target.value })} className={fieldCls} /></div>
          <div><label className={labelCls}>{t('admin.mPhone')}</label><input value={storeForm.phone} onChange={e => setStoreForm({ ...storeForm, phone: e.target.value })} className={fieldCls} /></div>
          <div className="sm:col-span-2"><label className={labelCls}>{t('admin.mAddress')}</label><input value={storeForm.address} onChange={e => setStoreForm({ ...storeForm, address: e.target.value })} className={fieldCls} /></div>
          <div><label className={labelCls}>{t('admin.mHours')}</label><input value={storeForm.hours} onChange={e => setStoreForm({ ...storeForm, hours: e.target.value })} className={fieldCls} /></div>
          <div><label className={labelCls}>{t('admin.mLatLng')}</label>
            <div className="flex gap-2">
              <input value={storeForm.lat} onChange={e => setStoreForm({ ...storeForm, lat: e.target.value })} placeholder="lat" className={fieldCls} />
              <input value={storeForm.lng} onChange={e => setStoreForm({ ...storeForm, lng: e.target.value })} placeholder="lng" className={fieldCls} />
            </div>
          </div>
        </div>
        <button onClick={() => void createStore()} disabled={!storeForm.name.trim()} className={`${primaryBtn} mt-4`}>{t('admin.mAddStore')}</button>

        <ul className="mt-5 divide-y divide-leaf-50">
          {stores.map(st => (
            <li key={st.id} className="py-3 flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[200px]">
                <span className="font-bold text-leaf-950">{st.name}</span>
                <span className="block text-xs text-slate-400">{st.city}, {st.province} · {st.phone}</span>
              </div>
              <label className="shrink-0">
                <span className="block text-[10px] font-extrabold uppercase tracking-wide text-slate-400 mb-1">{t('admin.mOwner')}</span>
                <select
                  value={st.ownerId || ''}
                  onChange={e => void assignStoreOwner(st, e.target.value)}
                  className="rounded-lg border border-leaf-200 px-2 py-1.5 text-xs font-bold bg-white max-w-[190px]"
                >
                  <option value="">{t('admin.mNoOwner')}</option>
                  {ownerUsers.map((ou: any) => (
                    <option key={ou.id} value={ou.id}>{ou.name} · {ou.email}</option>
                  ))}
                </select>
              </label>
              <button onClick={() => void toggleStore(st)} className={`text-[11px] font-extrabold px-2.5 py-1.5 rounded-full border transition ${st.isOpen === false ? 'bg-red-50/90 text-red-600 border-red-200' : 'bg-leaf-50/90 text-leaf-700 border-leaf-200'}`}>
                {st.isOpen === false ? t('admin.mClosed') : t('admin.mOpen')}
              </button>
              <button onClick={() => void removeStore(st.id)} className="text-slate-300 hover:text-red-500 transition" title={t('common.delete')}>
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Products */}
      <section className={sectionCls}>
        <h2 className={h2Cls}><Apple className="w-6 h-6 text-leaf-700" /> {t('admin.mProducts')}</h2>
        <div className="mt-4">
          <label className={labelCls}>{t('admin.mSelectStore')}</label>
          <select value={productStoreId} onChange={e => setProductStoreId(e.target.value)} className={`${fieldCls} max-w-sm`}>
            {stores.map(st => <option key={st.id} value={st.id}>{st.name}</option>)}
          </select>
        </div>

        <div className="mt-4 grid sm:grid-cols-[1fr_140px_120px_auto] gap-3 items-end">
          <div>
            <label className={labelCls}>{t('admin.mFood')}</label>
            <select value={productForm.foodId} onChange={e => setProductForm({ ...productForm, foodId: e.target.value })} className={fieldCls}>
              <option value="">—</option>
              {foods.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
          <div><label className={labelCls}>{t('admin.mPrice')}</label><input value={productForm.price} onChange={e => setProductForm({ ...productForm, price: e.target.value })} inputMode="decimal" className={fieldCls} /></div>
          <div><label className={labelCls}>{t('admin.mStock')}</label><input value={productForm.stock} onChange={e => setProductForm({ ...productForm, stock: e.target.value })} inputMode="numeric" className={fieldCls} /></div>
          <button onClick={() => void createProduct()} disabled={!productForm.foodId} className={primaryBtn}>{t('admin.mAddProduct')}</button>
        </div>

        <ul className="mt-5 divide-y divide-leaf-50">
          {products.map(prod => {
            const draft = productDrafts[prod.id] || { price: String(prod.price), stock: String(prod.stock) };
            return (
              <li key={prod.id} className="py-3 flex flex-wrap items-center gap-3">
                <span className="flex-1 min-w-[180px] font-semibold text-leaf-950">{prod.name} <span className="text-xs font-normal text-slate-400">· {prod.category}</span></span>
                <input
                  value={draft.price}
                  onChange={e => setProductDrafts({ ...productDrafts, [prod.id]: { ...draft, price: e.target.value } })}
                  inputMode="decimal" className={`${fieldCls} !w-24 !py-1.5`} aria-label={t('admin.mPrice')}
                />
                <input
                  value={draft.stock}
                  onChange={e => setProductDrafts({ ...productDrafts, [prod.id]: { ...draft, stock: e.target.value } })}
                  inputMode="numeric" className={`${fieldCls} !w-20 !py-1.5`} aria-label={t('admin.mStock')}
                />
                <button onClick={() => void saveProduct(prod)} className="text-leaf-700 hover:text-leaf-900" title={t('admin.mSaved')}><Check className="w-5 h-5" /></button>
                <button onClick={() => void removeProduct(prod.id)} className="text-slate-300 hover:text-red-500 transition" title={t('common.delete')}><Trash2 className="w-4 h-4" /></button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Couriers */}
      <section className={sectionCls}>
        <h2 className={h2Cls}><Bike className="w-6 h-6 text-leaf-700" /> {t('admin.mCouriers')}</h2>
        <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div><label className={labelCls}>{t('admin.mName')}</label><input value={courierForm.name} onChange={e => setCourierForm({ ...courierForm, name: e.target.value })} className={fieldCls} /></div>
          <div><label className={labelCls}>{t('admin.mPhone')}</label><input value={courierForm.phone} onChange={e => setCourierForm({ ...courierForm, phone: e.target.value })} className={fieldCls} /></div>
          <div><label className={labelCls}>{t('admin.mPin')}</label><input value={courierForm.pin} onChange={e => setCourierForm({ ...courierForm, pin: e.target.value })} inputMode="numeric" className={fieldCls} /></div>
          <div><label className={labelCls}>{t('admin.mVehicle')}</label><input value={courierForm.vehicle} onChange={e => setCourierForm({ ...courierForm, vehicle: e.target.value })} className={fieldCls} /></div>
          <div><label className={labelCls}>{t('admin.mProvince')}</label><input value={courierForm.province} onChange={e => setCourierForm({ ...courierForm, province: e.target.value })} className={fieldCls} /></div>
          <div><label className={labelCls}>{t('admin.mCity')}</label><input value={courierForm.city} onChange={e => setCourierForm({ ...courierForm, city: e.target.value })} className={fieldCls} /></div>
        </div>
        <button onClick={() => void createCourier()} disabled={!courierForm.name.trim() || !courierForm.pin.trim()} className={`${primaryBtn} mt-4`}>{t('admin.mAddCourier')}</button>

        <ul className="mt-5 divide-y divide-leaf-50">
          {couriers.map(c => (
            <li key={c.id} className="py-3 flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[200px]">
                <span className="font-bold text-leaf-950">{c.name}</span>
                <span className="block text-xs text-slate-400">{c.phone} · {c.vehicle} · {c.city}, {c.province}</span>
              </div>
              <button onClick={() => void toggleCourier(c)} className={`text-[11px] font-extrabold px-2.5 py-1.5 rounded-full border transition ${c.available ? 'bg-leaf-50/90 text-leaf-700 border-leaf-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                {c.available ? t('admin.mOpen') : t('admin.mClosed')}
              </button>
              <button onClick={() => void removeCourier(c.id)} className="text-slate-300 hover:text-red-500 transition" title={t('common.delete')}>
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
};

// ---------------------------------------------------------------------------
// Live monitoring center — KPIs, fleet map, 14-day charts, system health.
// Auto-refreshes every 8 seconds while the admin page is open.
// ---------------------------------------------------------------------------
const MiniBars: React.FC<{ values: number[]; max: number; color: string }> = ({ values, max, color }) => (
  <div className="flex items-end gap-1 h-28 mt-3">
    {values.map((v, i) => (
      <div key={i} className="flex-1 flex items-end h-full" title={String(v)}>
        <div
          className="w-full rounded-t-md transition-all duration-500"
          style={{ height: `${Math.max(3, (v / max) * 100)}%`, background: color }}
        />
      </div>
    ))}
  </div>
);

const MonitoringDashboard: React.FC = () => {
  const { t, locale } = useLang();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const r = await api.market.adminMonitoring();
      setData(r);
    } catch { /* keep last values on transient errors */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    void load();
    const iv = window.setInterval(() => { if (!document.hidden) void load(); }, 8000);
    return () => window.clearInterval(iv);
  }, [load]);

  const kpis = data?.kpis || {};
  const series: { date: string; orders: number; revenue: number }[] = data?.series || [];
  const maxOrders = Math.max(1, ...series.map(x => x.orders));
  const maxRevenue = Math.max(1, ...series.map(x => x.revenue));
  const liveCouriers: any[] = data?.liveCouriers || [];
  const storesLite: any[] = data?.stores || [];
  const byStatus: Record<string, number> = data?.ordersByStatus || {};
  const topProducts: { name: string; qty: number }[] = data?.topProducts || [];
  const recentOrders: MarketOrder[] = data?.recentOrders || [];
  const recentUsers: any[] = data?.recentUsers || [];
  const system = data?.system || {};
  const STATUS_ORDER = ['pending', 'confirmed', 'preparing', 'picked_up', 'on_the_way', 'delivered', 'cancelled'];

  const markers = [
    ...storesLite
      .filter((s2: any) => s2.lat != null && s2.lng != null)
      .map((s2: any) => ({ id: `store-${s2.id}`, lat: s2.lat as number, lng: s2.lng as number, icon: '🏪', label: `${s2.name} — ${s2.city}` })),
    ...liveCouriers.map((c: any) => ({
      id: `courier-${c.id}`, lat: c.lat as number, lng: c.lng as number, icon: '🛵',
      label: `${c.name} · ${c.vehicle}${c.order ? ` · ${c.order.code}` : ''}`, bg: '#fff4d6'
    }))
  ];
  const routes = liveCouriers
    .filter((c: any) => c.order?.customerLat != null && c.order?.customerLng != null)
    .map((c: any) => ({
      points: [[c.lat, c.lng], [c.order.customerLat, c.order.customerLng]] as [number, number][],
      color: '#f59e0b', dashed: true
    }));

  const uptimeFmt = (sec: number) => {
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const kpiItems = [
    { label: t('mon.users'), value: String(kpis.users ?? 0), sub: `+${kpis.newUsersToday ?? 0} ${t('mon.today')}`, icon: <Users className="w-5 h-5" /> },
    { label: t('mon.ordersToday'), value: String(kpis.ordersToday ?? 0), sub: `${kpis.ordersTotal ?? 0} ${t('mon.total')}`, icon: <Package className="w-5 h-5" /> },
    { label: t('mon.revenueToday'), value: `$${Number(kpis.revenueToday || 0).toFixed(2)}`, sub: `$${Number(kpis.revenueTotal || 0).toFixed(2)} ${t('mon.total')}`, icon: <TrendingUp className="w-5 h-5" /> },
    { label: t('mon.activeDeliveries'), value: String(kpis.activeDeliveries ?? 0), sub: `${kpis.pendingOrders ?? 0} ${t('mon.pending')}`, icon: <Bike className="w-5 h-5" /> },
    { label: t('mon.couriersOnline'), value: `${kpis.couriersOnline ?? 0}/${kpis.couriersTotal ?? 0}`, sub: t('mon.liveFleet'), icon: <Radio className="w-5 h-5" /> },
    { label: t('mon.stores'), value: String(kpis.stores ?? 0), sub: `${kpis.products ?? 0} ${t('mon.products')}`, icon: <StoreIcon className="w-5 h-5" /> }
  ];

  const cardCls = 'bg-white border border-leaf-100 rounded-3xl shadow-sm p-5';
  const h3Cls = 'font-black text-leaf-950 flex items-center gap-2';

  if (loading && !data) {
    return (
      <section className="mb-8 mt-2">
        <Spinner label={t('common.loading')} />
      </section>
    );
  }

  return (
    <section className="mb-10 mt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-leaf-950 flex flex-wrap items-center gap-2.5">
            <Activity className="w-7 h-7 text-leaf-700" /> {t('mon.title')}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500 text-white text-[11px] font-black px-2.5 py-1 animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-white" /> {t('mon.live')}
            </span>
          </h2>
          <p className="mt-1 text-sm text-slate-500 max-w-2xl">{t('mon.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-semibold text-slate-400">
            {t('mon.lastUpdate')}: {system.serverTime ? `${prettyDate(String(system.serverTime).slice(0, 10), locale)} ${String(system.serverTime).slice(11, 16)}` : '—'}
          </span>
          <button onClick={() => void load()} className={`${ghostBtn} !px-3`} title={t('track.refresh')}>
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="mt-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpiItems.map(k => (
          <div key={k.label} className="bg-white border border-leaf-100 rounded-2xl p-4 shadow-sm">
            <div className="text-leaf-600">{k.icon}</div>
            <p className="mt-2 text-2xl font-black text-leaf-950 leading-none">{k.value}</p>
            <p className="mt-1.5 text-xs font-bold text-slate-500">{k.label}</p>
            <p className="text-[11px] text-slate-400">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Fleet map + side panels */}
      <div className="mt-5 grid lg:grid-cols-[1fr_340px] gap-5 items-start">
        <div className={cardCls}>
          <h3 className={h3Cls}><Bike className="w-5 h-5 text-leaf-600" /> {t('mon.liveFleet')}</h3>
          <div className="mt-3">
            <LiveMap markers={markers} routes={routes} height={380} />
          </div>
          {liveCouriers.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">{t('mon.noCouriers')}</p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2">
              {liveCouriers.map((c: any) => (
                <li key={c.id} className="inline-flex items-center gap-1.5 rounded-full bg-leaf-50/90 border border-leaf-200 px-3 py-1 text-xs font-bold text-leaf-900">
                  🛵 {c.name} · {c.vehicle}{c.order ? ` · ${c.order.code}` : ''}
                  <span className="text-slate-400 font-semibold">{c.updatedAt ? String(c.updatedAt).slice(11, 19) : ''}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-5">
          <div className={cardCls}>
            <h3 className={h3Cls}><Package className="w-5 h-5 text-leaf-600" /> {t('mon.byStatus')}</h3>
            <ul className="mt-3 space-y-2">
              {STATUS_ORDER.map(s2 => (
                <li key={s2} className="flex items-center justify-between text-sm">
                  <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusChipClass(s2)}`}>
                    {t(`market.status.${s2}`)}
                  </span>
                  <span className="font-black text-leaf-950">{byStatus[s2] || 0}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className={cardCls}>
            <h3 className={h3Cls}><TrendingUp className="w-5 h-5 text-leaf-600" /> {t('mon.topProducts')}</h3>
            {topProducts.length === 0 ? (
              <p className="mt-2 text-sm text-slate-400">—</p>
            ) : (
              <ol className="mt-3 space-y-1.5 text-sm">
                {topProducts.map((p2, i) => (
                  <li key={p2.name} className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-leaf-950 truncate">{i + 1}. {p2.name}</span>
                    <span className="font-black text-leaf-700 shrink-0">×{p2.qty}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className={cardCls}>
            <h3 className={h3Cls}><Activity className="w-5 h-5 text-leaf-600" /> {t('mon.system')}</h3>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">{t('mon.storage')}</dt><dd className="font-bold text-leaf-950 capitalize">{system.storage || '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">{t('mon.uptime')}</dt><dd className="font-bold text-leaf-950">{uptimeFmt(system.uptimeSec || 0)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">{t('mon.memory')}</dt><dd className="font-bold text-leaf-950">{system.memoryMB ?? 0} MB</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">{t('mon.serverTime')}</dt><dd className="font-bold text-leaf-950">{system.serverTime ? String(system.serverTime).slice(11, 19) : '—'}</dd></div>
            </dl>
          </div>
        </div>
      </div>

      {/* 14-day charts */}
      <div className="mt-5 grid md:grid-cols-2 gap-5">
        <div className={cardCls}>
          <h3 className={h3Cls}><Package className="w-5 h-5 text-leaf-600" /> {t('mon.orders14')}</h3>
          <MiniBars values={series.map(x => x.orders)} max={maxOrders} color="#157347" />
          <div className="flex justify-between text-[11px] text-slate-400 mt-1.5">
            <span>{series[0]?.date?.slice(5) || ''}</span><span>{series[series.length - 1]?.date?.slice(5) || ''}</span>
          </div>
        </div>
        <div className={cardCls}>
          <h3 className={h3Cls}><TrendingUp className="w-5 h-5 text-leaf-600" /> {t('mon.revenue14')}</h3>
          <MiniBars values={series.map(x => x.revenue)} max={maxRevenue} color="#f59e0b" />
          <div className="flex justify-between text-[11px] text-slate-400 mt-1.5">
            <span>{series[0]?.date?.slice(5) || ''}</span><span>{series[series.length - 1]?.date?.slice(5) || ''}</span>
          </div>
        </div>
      </div>

      {/* Recent orders + users */}
      <div className="mt-5 grid lg:grid-cols-2 gap-5 items-start">
        <div className={cardCls}>
          <h3 className={h3Cls}><Package className="w-5 h-5 text-leaf-600" /> {t('mon.recentOrders')}</h3>
          {recentOrders.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">—</p>
          ) : (
            <ul className="mt-3 divide-y divide-leaf-50">
              {recentOrders.map(o => (
                <li key={o.id} className="py-2.5 flex items-center gap-3 text-sm">
                  <div className="flex-1 min-w-0">
                    <span className="font-black text-leaf-950">{o.code}</span>
                    <span className="block text-xs text-slate-400 truncate">{o.customer.name} · {o.storeName} · {o.createdAt ? prettyDate(String(o.createdAt).slice(0, 10), locale) : ''}</span>
                  </div>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${statusChipClass(o.status)}`}>{t(`market.status.${o.status}`)}</span>
                  <span className="font-black text-leaf-950 shrink-0">${Number(o.total || 0).toFixed(2)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={cardCls}>
          <h3 className={h3Cls}><Users className="w-5 h-5 text-leaf-600" /> {t('mon.recentUsers')}</h3>
          {recentUsers.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">—</p>
          ) : (
            <ul className="mt-3 divide-y divide-leaf-50">
              {recentUsers.map(u => (
                <li key={u.id} className="py-2.5 flex items-center gap-3 text-sm">
                  <span className="w-8 h-8 rounded-full mabi-gradient-bg text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                    {String(u.name || '?').split(/\s+/).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()}
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="font-bold text-leaf-950 truncate block">{u.name}</span>
                    <span className="text-xs text-slate-400 truncate block">{u.email}</span>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-leaf-50/90 border border-leaf-200 text-leaf-800 shrink-0">
                    {u.role === 'admin' ? t('admin.roleAdmin') : u.role === 'owner' ? t('admin.roleOwner') : u.role === 'guest' ? t('admin.roleGuest') : t('admin.roleUser')}
                    {u.plan === 'plus' ? ' · Plus' : ''}
                  </span>
                  <span className="text-xs text-slate-400 shrink-0">{u.createdAt ? prettyDate(String(u.createdAt).slice(0, 10), locale) : ''}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};

// ---------------------------------------------------------------------------
// Finance & management follow-up — revenue, courier payouts, alerts, settings.
// All figures come from GET /api/admin/finance (computed live on the server).
// ---------------------------------------------------------------------------
const usdFmt = (n: unknown) => '$' + fmt(Number(n) || 0, 2);

const FinancePanel: React.FC = () => {
  const { t } = useLang();
  const toast = useToast();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [commissionPct, setCommissionPct] = useState('10');
  const [courierSharePct, setCourierSharePct] = useState('80');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const cardCls = 'bg-white border border-leaf-100 rounded-3xl shadow-sm p-5';
  const h3Cls = 'font-black text-leaf-950 flex items-center gap-2';

  const load = useCallback(async (d: number) => {
    setLoading(true);
    try {
      const res = await api.admin.finance(d);
      setData(res);
      const s2 = res.settings || {};
      if (s2.commissionPct != null) setCommissionPct(String(s2.commissionPct));
      if (s2.courierFeeSharePct != null) setCourierSharePct(String(s2.courierFeeSharePct));
      if (s2.lowStockThreshold != null) setLowStockThreshold(String(s2.lowStockThreshold));
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally { setLoading(false); }
  }, [toast, t]);

  useEffect(() => { void load(days); }, [days, load]);

  const saveSettings = async () => {
    try {
      await api.admin.updateFinanceSettings({
        commissionPct: Number(commissionPct),
        courierFeeSharePct: Number(courierSharePct),
        lowStockThreshold: Number(lowStockThreshold)
      });
      toast(t('fin.savedToast'));
      void load(days);
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    }
  };

  const downloadCsv = async (kind: 'orders' | 'payouts') => {
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      const res = await fetch(`/api/admin/finance/export-${kind}.csv?days=${days}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mabi-finance-${kind}-${days}d.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast(t('common.tryAgain'), 'error');
    }
  };

  const k = data?.kpis || {};
  const series: any[] = data?.series || [];
  const maxRevenue = Math.max(1, ...series.map(x => Number(x.revenue) || 0));
  const byPayment: any[] = data?.byPayment || [];
  const payTotal = byPayment.reduce((s2, x) => s2 + (Number(x.revenue) || 0), 0) || 1;
  const byStore: any[] = data?.byStore || [];
  const byCity: any[] = data?.byCity || [];
  const payouts: any[] = data?.courierPayouts || [];
  const lowStock = data?.lowStock || { count: 0, items: [] };
  const alerts = data?.alerts || { pendingOld: [], stuck: [] };

  const kpis = [
    { icon: <DollarSign className="w-4 h-4" />, label: t('fin.revenue'), value: usdFmt(k.revenue), sub: `${t('fin.deliveredWord')} ${fmt(Number(k.ordersDelivered) || 0)}` },
    { icon: <ShoppingBag className="w-4 h-4" />, label: t('fin.avgBasket'), value: usdFmt(k.avgBasket), sub: `${t('fin.ordersPlaced')}: ${fmt(Number(k.ordersPlaced) || 0)}` },
    { icon: <Truck className="w-4 h-4" />, label: t('fin.deliveryFees'), value: usdFmt(k.deliveryFees), sub: `${t('fin.cancelled')}: ${fmt(Number(k.cancelledCount) || 0)} (${usdFmt(k.cancelledValue)})` },
    { icon: <PiggyBank className="w-4 h-4" />, label: t('fin.courierPayouts'), value: usdFmt(k.courierPayoutsEst), sub: `${data?.settings?.courierFeeSharePct ?? 80}% ${t('fin.feesWord')}` },
    { icon: <Percent className="w-4 h-4" />, label: t('fin.commission'), value: usdFmt(k.commissionEst), sub: `${data?.settings?.commissionPct ?? 10}% ${t('fin.ofSubtotal')}` },
    { icon: <Wallet className="w-4 h-4" />, label: t('fin.pendingValue'), value: usdFmt(k.pendingValue), sub: `${fmt(Number(k.pendingCount) || 0)} ${t('fin.ordersWord')} · ${t('fin.unassigned')}: ${fmt(Number(k.unassignedPending) || 0)}` }
  ];

  const alertH4 = 'text-xs font-extrabold uppercase tracking-wide text-slate-400 flex items-center gap-1.5';

  return (
    <section className="mt-6">
      <div className={cardCls}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-leaf-950 flex items-center gap-2">
              <Wallet className="w-6 h-6 text-leaf-600" /> {t('fin.title')}
            </h2>
            <p className="mt-1 text-sm text-slate-500">{t('fin.subtitle')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[7, 30, 90].map(d => (
              <button key={d} onClick={() => setDays(d)}
                className={`text-xs font-extrabold px-3 py-1.5 rounded-full transition ${days === d ? 'bg-leaf-600 text-white' : 'bg-leaf-50/90 text-leaf-800 hover:bg-leaf-100'}`}>
                {t('fin.days', { n: d })}
              </button>
            ))}
            <button onClick={() => void downloadCsv('orders')} className={`${ghostBtn} !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5`}>
              <FileDown className="w-3.5 h-3.5" /> {t('fin.exportOrders')}
            </button>
            <button onClick={() => void downloadCsv('payouts')} className={`${ghostBtn} !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5`}>
              <FileDown className="w-3.5 h-3.5" /> {t('fin.exportPayouts')}
            </button>
          </div>
        </div>

        {loading && !data ? (
          <div className="py-10 flex justify-center"><Spinner /></div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
              {kpis.map(c => (
                <div key={c.label} className="rounded-2xl bg-leaf-50/90 border border-leaf-100 p-3.5">
                  <div className="flex items-center gap-1.5 text-leaf-700">{c.icon}<span className="text-[11px] font-extrabold uppercase tracking-wide">{c.label}</span></div>
                  <div className="mt-1 text-lg font-black text-leaf-950">{c.value}</div>
                  <div className="text-[11px] text-slate-500">{c.sub}</div>
                </div>
              ))}
            </div>

            <div className="mt-4 grid lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 rounded-2xl border border-leaf-100 p-4">
                <h3 className={h3Cls}><TrendingUp className="w-5 h-5 text-leaf-600" /> {t('fin.revenueChart')}</h3>
                <MiniBars values={series.map(x => Number(x.revenue) || 0)} max={maxRevenue} color="#f59e0b" />
                <p className="mt-2 text-xs text-slate-400">
                  {data?.period?.from} → {data?.period?.to} · {t('fin.revenue')}: {usdFmt(k.revenue)}
                </p>
              </div>
              <div className="rounded-2xl border border-leaf-100 p-4">
                <h3 className={h3Cls}><Wallet className="w-5 h-5 text-leaf-600" /> {t('fin.byPayment')}</h3>
                {byPayment.length === 0 ? <p className="mt-2 text-sm text-slate-400">—</p> : (
                  <ul className="mt-3 space-y-2.5">
                    {byPayment.map(x => (
                      <li key={x.method} className="text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-leaf-950 truncate">{x.method}</span>
                          <span className="font-black text-leaf-950 shrink-0">{usdFmt(x.revenue)}</span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-leaf-50/90 overflow-hidden">
                          <div className="h-full bg-leaf-600" style={{ width: `${Math.round(((Number(x.revenue) || 0) / payTotal) * 100)}%` }} />
                        </div>
                        <p className="text-[11px] text-slate-400">{fmt(Number(x.orders) || 0)} {t('fin.ordersWord')}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="mt-4 grid md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-leaf-100 p-4">
                <h3 className={h3Cls}><StoreIcon className="w-5 h-5 text-leaf-600" /> {t('fin.byStore')}</h3>
                {byStore.length === 0 ? <p className="mt-2 text-sm text-slate-400">—</p> : (
                  <ul className="mt-3 divide-y divide-leaf-50">
                    {byStore.map(x => (
                      <li key={x.storeId || x.storeName} className="py-2 flex items-center justify-between gap-2 text-sm">
                        <div className="min-w-0">
                          <span className="font-bold text-leaf-950 truncate block">{x.storeName}</span>
                          <span className="text-xs text-slate-400">{x.city} · {fmt(Number(x.orders) || 0)} {t('fin.ordersWord')} · {fmt(Number(x.items) || 0)} {t('fin.itemsWord')}</span>
                        </div>
                        <span className="font-black text-leaf-950 shrink-0">{usdFmt(x.revenue)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-2xl border border-leaf-100 p-4">
                <h3 className={h3Cls}><MapPin className="w-5 h-5 text-leaf-600" /> {t('fin.byCity')}</h3>
                {byCity.length === 0 ? <p className="mt-2 text-sm text-slate-400">—</p> : (
                  <ul className="mt-3 divide-y divide-leaf-50">
                    {byCity.map(x => (
                      <li key={x.city} className="py-2 flex items-center justify-between gap-2 text-sm">
                        <span className="font-bold text-leaf-950">{x.city} <span className="text-xs font-semibold text-slate-400">· {fmt(Number(x.orders) || 0)} {t('fin.ordersWord')}</span></span>
                        <span className="font-black text-leaf-950 shrink-0">{usdFmt(x.revenue)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-leaf-100 p-4 overflow-x-auto">
              <h3 className={h3Cls}><Bike className="w-5 h-5 text-leaf-600" /> {t('fin.courierPayoutsTitle')}</h3>
              {payouts.length === 0 ? <p className="mt-2 text-sm text-slate-400">{t('fin.nonePayouts')}</p> : (
                <table className="mt-3 w-full text-sm min-w-[560px]">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400">
                      <th className="py-1.5 pr-3 font-extrabold">{t('fin.courierCol')}</th>
                      <th className="py-1.5 pr-3 font-extrabold">{t('fin.deliveriesCol')}</th>
                      <th className="py-1.5 pr-3 font-extrabold">{t('fin.feesCol')}</th>
                      <th className="py-1.5 font-extrabold text-right">{t('fin.payoutCol')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.map(c => (
                      <tr key={c.courierId} className="border-t border-leaf-50">
                        <td className="py-2 pr-3">
                          <span className="font-bold text-leaf-950">{c.name}</span>
                          <span className="block text-xs text-slate-400">{c.phone} · {c.vehicle} · {c.city}</span>
                        </td>
                        <td className="py-2 pr-3 font-bold text-leaf-950">{fmt(Number(c.deliveries) || 0)}</td>
                        <td className="py-2 pr-3 text-slate-600">{usdFmt(c.feesCollected)}</td>
                        <td className="py-2 text-right font-black text-leaf-950">{usdFmt(c.payoutEst)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="mt-4 rounded-2xl border border-leaf-100 p-4">
              <h3 className={h3Cls}><TriangleAlert className="w-5 h-5 text-amber-500" /> {t('fin.followUp')}</h3>
              <div className="mt-3 grid md:grid-cols-3 gap-4">
                <div>
                  <h4 className={alertH4}><Clock3 className="w-4 h-4" /> {t('fin.pendingOld')}</h4>
                  {alerts.pendingOld.length === 0 ? <p className="mt-2 text-sm text-slate-400">{t('fin.nonePending')}</p> : (
                    <ul className="mt-2 space-y-2">
                      {alerts.pendingOld.map((o: any) => (
                        <li key={o.code} className="text-sm rounded-xl bg-amber-50/90 border border-amber-100 px-3 py-2">
                          <span className="font-black text-leaf-950">{o.kind === 'parcel' ? '📦 ' : ''}{o.code}</span>{' '}
                          <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${statusChipClass(o.status)}`}>{t(`market.status.${o.status}`)}</span>
                          <span className="block text-xs text-slate-500">
                            {t('fin.ageHours', { n: o.ageHours })} · {o.city} · {usdFmt(o.total)}{o.phone ? ` · ${o.phone}` : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h4 className={alertH4}><Truck className="w-4 h-4" /> {t('fin.stuck')}</h4>
                  {alerts.stuck.length === 0 ? <p className="mt-2 text-sm text-slate-400">{t('fin.noneStuck')}</p> : (
                    <ul className="mt-2 space-y-2">
                      {alerts.stuck.map((o: any) => (
                        <li key={o.code} className="text-sm rounded-xl bg-amber-50/90 border border-amber-100 px-3 py-2">
                          <span className="font-black text-leaf-950">{o.kind === 'parcel' ? '📦 ' : ''}{o.code}</span>{' '}
                          <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${statusChipClass(o.status)}`}>{t(`market.status.${o.status}`)}</span>
                          <span className="block text-xs text-slate-500">
                            {t('fin.ageHours', { n: o.ageHours })} · {o.courierName} · {o.city}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h4 className={alertH4}><Package className="w-4 h-4" /> {t('fin.lowStock')} ({fmt(Number(lowStock.count) || 0)})</h4>
                  {lowStock.items.length === 0 ? <p className="mt-2 text-sm text-slate-400">{t('fin.noneLowStock')}</p> : (
                    <ul className="mt-2 space-y-2">
                      {lowStock.items.slice(0, 8).map((pr: any) => (
                        <li key={pr.productId} className="text-sm rounded-xl bg-red-50/90 border border-red-100 px-3 py-2 flex items-center justify-between gap-2">
                          <span className="min-w-0">
                            <span className="font-bold text-leaf-950 truncate block">{pr.name}</span>
                            <span className="text-xs text-slate-500 truncate block">{pr.storeName} · {pr.city}</span>
                          </span>
                          <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${pr.stock <= 0 ? 'bg-red-600 text-white' : 'bg-red-100 text-red-700'}`}>
                            {t('fin.stockLeft', { n: pr.stock })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-leaf-100 p-4">
              <h3 className={h3Cls}><Settings className="w-5 h-5 text-leaf-600" /> {t('fin.settingsTitle')}</h3>
              <div className="mt-3 grid sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>{t('fin.commissionLabel')}</label>
                  <input type="number" min={0} max={100} step="0.5" className={fieldCls} value={commissionPct} onChange={e => setCommissionPct(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>{t('fin.courierShareLabel')}</label>
                  <input type="number" min={0} max={100} step="0.5" className={fieldCls} value={courierSharePct} onChange={e => setCourierSharePct(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>{t('fin.lowStockLabel')}</label>
                  <input type="number" min={0} max={1000} step="1" className={fieldCls} value={lowStockThreshold} onChange={e => setLowStockThreshold(e.target.value)} />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button onClick={() => void saveSettings()} className={primaryBtn}>{t('fin.saveSettings')}</button>
                <p className="text-xs text-slate-400">{t('fin.settingsNote')}</p>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
