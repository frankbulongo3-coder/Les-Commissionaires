import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Store as StoreIcon, Package, Bike, Wallet, RefreshCw, Check, X, Trash2, Plus, Minus,
  Search, MapPin, Phone, Navigation, TrendingUp, Clock3, ShieldCheck, Boxes,
  CircleDollarSign, LayoutDashboard, ArrowRight, ExternalLink
} from 'lucide-react';
import {
  api, fmt, prettyDate,
  type Courier, type MarketOrder, type OwnerDashboard, type Store, type StoreProduct
} from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Spinner, EmptyState, useToast, primaryBtn, ghostBtn, fieldCls, labelCls } from '../components/ui';
import type { NavigateFn } from '../components/Navbar';
import { LiveMap, type MapMarker, type MapRoute } from '../components/LiveMap';
import { statusChipClass } from './TrackOrderPage';
import { formatDistance } from '../lib/geoTrack';
import { useLang } from '../i18n';

type OwnerTab = 'overview' | 'orders' | 'inventory' | 'money' | 'shop';

const ORDER_STATUSES = ['pending', 'confirmed', 'preparing', 'picked_up', 'on_the_way', 'delivered', 'cancelled'];
const BIG_CITIES = ['Kinshasa', 'Lubumbashi', 'Likasi', 'Kolwezi', 'Goma', 'Beni', 'Bukavu', 'Bunia'];

const money = (n: unknown) => `$${Number(n || 0).toFixed(2)}`;

function nextStatusFor(status: string): { status: string; labelKey: string } | null {
  switch (status) {
    case 'pending': return { status: 'confirmed', labelKey: 'owner.nextConfirm' };
    case 'confirmed': return { status: 'preparing', labelKey: 'owner.nextPrepare' };
    case 'preparing': return { status: 'picked_up', labelKey: 'owner.nextPickup' };
    case 'on_the_way': return { status: 'delivered', labelKey: 'owner.nextDeliver' };
    default: return null;
  }
}

// ---------------------------------------------------------------------------
// Order card — the same live order the customer tracks and the courier sees.
// ---------------------------------------------------------------------------
const OrderCard: React.FC<{
  order: MarketOrder;
  couriers: Courier[];
  busy: boolean;
  onPatch: (order: MarketOrder, patch: Record<string, unknown>) => void;
  onTrack: (order: MarketOrder) => void;
}> = ({ order, couriers, busy, onPatch, onTrack }) => {
  const { t } = useLang();
  const next = nextStatusFor(order.status);
  const terminal = ['delivered', 'cancelled'].includes(order.status);
  const assignedCourier = couriers.find(c => c.id === order.courierId);
  const itemCount = (order.items || []).reduce((s, i) => s + i.qty, 0);

  return (
    <article className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-black text-slate-950 tracking-wide">{order.code}</p>
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${statusChipClass(order.status)}`}>
              {t(`market.status.${order.status}`)}
            </span>
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${order.paymentStatus === 'paid' ? 'bg-emerald-50/90 text-emerald-700 border-emerald-200' : 'bg-amber-50/90 text-amber-700 border-amber-200'}`}>
              {order.paymentStatus === 'paid' ? t('track.paid') : t('track.unpaid')}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {prettyDate(String(order.createdAt).slice(0, 10))} · {String(order.createdAt).slice(11, 16)} · {t('owner.orderItems', { n: itemCount })}
          </p>
          <p className="mt-2 text-sm font-bold text-slate-800 truncate">
            {order.customer.name}
            {order.customer.city ? <span className="font-medium text-slate-400"> · {order.customer.city}</span> : null}
          </p>
          <p className="text-xs text-slate-500 line-clamp-2">
            {[order.customer.address, order.customer.commune].filter(Boolean).join(', ')}
          </p>
          {(order.distanceKm != null || order.etaMinutes != null) && (
            <p className="mt-1 text-xs font-semibold text-slate-500">
              {order.distanceKm != null ? `📍 ${formatDistance(order.distanceKm)}` : ''}
              {order.distanceKm != null && order.etaMinutes != null ? ' · ' : ''}
              {order.etaMinutes != null ? `⏱ ${order.etaMinutes} min` : ''}
            </p>
          )}
        </div>
        <div className="text-right shrink-0">
          <p className="text-xl font-black text-slate-950">{money(order.total)}</p>
          <p className="text-[11px] text-slate-400 max-w-[170px]">{order.paymentMethod}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(order.items || []).map((it, idx) => (
          <span key={`${it.productId}-${idx}`} className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-1 rounded-full">
            {it.name} ×{it.qty}
          </span>
        ))}
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className={labelCls}>{t('owner.assignCourier')}</span>
          <select
            value={order.courierId || ''}
            disabled={busy || terminal}
            onChange={e => onPatch(order, { courierId: e.target.value || null })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold disabled:bg-slate-100 disabled:text-slate-500 disabled:opacity-90 disabled:cursor-not-allowed"
          >
            <option value="">{t('owner.noCourier')}</option>
            {couriers.map(c => {
              const disabled = !!c.busy && c.id !== order.courierId;
              const suffix = c.busy && c.id !== order.courierId
                ? ` · ${t('owner.busy', { code: c.busyCode || '' })}`
                : c.sameCity ? ` · ${t('owner.sameCity')}` : '';
              return <option key={c.id} value={c.id} disabled={disabled}>{c.name} · {c.city}{suffix}</option>;
            })}
          </select>
        </label>
        <label className="block">
          <span className={labelCls}>{t('admin.mStatus')}</span>
          <select
            value={order.status}
            disabled={busy}
            onChange={e => onPatch(order, { status: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold disabled:bg-slate-100 disabled:text-slate-500 disabled:opacity-90 disabled:cursor-not-allowed"
          >
            {ORDER_STATUSES.map(s2 => <option key={s2} value={s2}>{t(`market.status.${s2}`)}</option>)}
          </select>
        </label>
      </div>
      {assignedCourier && (
        <p className="mt-2 text-xs font-semibold text-slate-500 flex items-center gap-1.5">
          <Bike className="w-4 h-4 text-slate-500" /> {assignedCourier.name} · {assignedCourier.vehicle} · {assignedCourier.city}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {next && (
          <button
            disabled={busy}
            onClick={() => onPatch(order, { status: next.status })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-bold px-3.5 py-2.5 transition disabled:opacity-90 disabled:cursor-not-allowed"
          >
            <Check className="w-4 h-4" /> {t(next.labelKey)}
          </button>
        )}
        <button
          onClick={() => onTrack(order)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold px-3.5 py-2.5 transition"
        >
          <Navigation className="w-4 h-4" /> {t('owner.track')}
        </button>
        {order.customer.phone && (
          <a href={`tel:${order.customer.phone}`} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold px-3 py-2.5 transition">
            <Phone className="w-4 h-4" /> {t('owner.call')}
          </a>
        )}
        {assignedCourier?.phone && (
          <a href={`tel:${assignedCourier.phone}`} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold px-3 py-2.5 transition">
            <Bike className="w-4 h-4" /> {assignedCourier.name.split(' ')[0]}
          </a>
        )}
        {!terminal && (
          <button
            disabled={busy}
            onClick={() => { if (window.confirm(t('owner.cancelOrder'))) onPatch(order, { status: 'cancelled' }); }}
            className="ml-auto inline-flex items-center gap-1.5 rounded-xl text-red-600 hover:bg-red-50/90 text-sm font-bold px-3 py-2.5 transition disabled:opacity-90 disabled:cursor-not-allowed"
          >
            <X className="w-4 h-4" /> {t('owner.cancelOrder')}
          </button>
        )}
      </div>
    </article>
  );
};

// ---------------------------------------------------------------------------
// Inventory row with quick stock adjustments.
// ---------------------------------------------------------------------------
const ProductRow: React.FC<{
  product: StoreProduct;
  threshold: number;
  onSave: (product: StoreProduct, patch: { price: number; stock: number }) => Promise<void>;
  onDelete: (product: StoreProduct) => void;
}> = ({ product, threshold, onSave, onDelete }) => {
  const { t } = useLang();
  const [price, setPrice] = useState(String(product.price));
  const [stock, setStock] = useState(String(product.stock));
  const [busy, setBusy] = useState(false);
  const stamp = (product as unknown as { updatedAt?: string }).updatedAt || '';

  useEffect(() => {
    setPrice(String(product.price));
    setStock(String(product.stock));
  }, [product.price, product.stock, stamp]);

  const save = async (nextPrice: string, nextStock: string) => {
    setBusy(true);
    try { await onSave(product, { price: Number(nextPrice), stock: parseInt(nextStock, 10) || 0 }); }
    finally { setBusy(false); }
  };

  return (
    <li className="py-3 flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="flex-1 min-w-0">
        <p className="font-bold text-slate-900 truncate">{product.name}</p>
        <p className="text-xs text-slate-400">{product.category} · {product.servingName}</p>
        {product.stock <= 0 ? (
          <span className="mt-1 inline-block text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-red-50/90 text-red-600 border border-red-200">{t('owner.outOfStock')}</span>
        ) : product.stock <= threshold ? (
          <span className="mt-1 inline-block text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-amber-50/90 text-amber-700 border border-amber-200">{t('owner.lowLeft', { n: product.stock })}</span>
        ) : null}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <label className="relative block w-28">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">$</span>
          <input value={price} disabled={busy} onChange={e => setPrice(e.target.value)} inputMode="decimal" aria-label={t('owner.price')} className={`${fieldCls} !py-2 pl-7`} />
        </label>
        <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden bg-white">
          <button disabled={busy} onClick={() => { const v = Math.max(0, (parseInt(stock, 10) || 0) - 1); setStock(String(v)); void save(price, String(v)); }} className="px-2.5 py-2.5 hover:bg-slate-50 disabled:bg-slate-100 disabled:text-slate-400 disabled:opacity-90 disabled:cursor-not-allowed" aria-label="-1">
            <Minus className="w-4 h-4" />
          </button>
          <input value={stock} disabled={busy} onChange={e => setStock(e.target.value)} inputMode="numeric" aria-label={t('owner.stock')} className="w-14 text-center text-sm font-bold py-2 outline-none" />
          <button disabled={busy} onClick={() => { const v = (parseInt(stock, 10) || 0) + 1; setStock(String(v)); void save(price, String(v)); }} className="px-2.5 py-2.5 hover:bg-slate-50 disabled:bg-slate-100 disabled:text-slate-400 disabled:opacity-90 disabled:cursor-not-allowed" aria-label="+1">
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <button disabled={busy} onClick={() => void save(price, stock)} className="w-10 h-10 rounded-xl bg-slate-950 hover:bg-slate-800 text-white flex items-center justify-center disabled:bg-slate-300 disabled:text-slate-600 disabled:opacity-90 disabled:cursor-not-allowed" title={t('common.save')}>
          <Check className="w-5 h-5" />
        </button>
        <button disabled={busy} onClick={() => onDelete(product)} className="w-10 h-10 rounded-xl text-slate-300 hover:text-red-500 hover:bg-red-50/90 flex items-center justify-center transition" title={t('owner.deleteProduct')}>
          <Trash2 className="w-5 h-5" />
        </button>
      </div>
    </li>
  );
};

// ---------------------------------------------------------------------------
// Shop profile / creation form.
// ---------------------------------------------------------------------------
interface ShopFormValues {
  name: string; city: string; commune: string; address: string; phone: string; hours: string;
  lat: string; lng: string; deliveryRadiusKm: string; isOpen: boolean;
}

const ShopForm: React.FC<{
  initial: Store | null;
  creating: boolean;
  busy: boolean;
  onSubmit: (values: ShopFormValues) => void;
}> = ({ initial, creating, busy, onSubmit }) => {
  const { t } = useLang();
  const toast = useToast();
  const [form, setForm] = useState<ShopFormValues>({
    name: '', city: 'Kinshasa', commune: '', address: '', phone: '', hours: '07:00 – 22:00',
    lat: '', lng: '', deliveryRadiusKm: '25', isOpen: true
  });

  useEffect(() => {
    setForm({
      name: initial?.name || '',
      city: initial?.city || 'Kinshasa',
      commune: initial?.commune || '',
      address: initial?.address || '',
      phone: initial?.phone || '',
      hours: initial?.hours || '07:00 – 22:00',
      lat: initial?.lat != null ? String(initial.lat) : '',
      lng: initial?.lng != null ? String(initial.lng) : '',
      deliveryRadiusKm: String(initial?.deliveryRadiusKm || 25),
      isOpen: initial?.isOpen !== false
    });
  }, [initial?.id]);

  const useGps = () => {
    if (!navigator.geolocation) return toast(t('common.tryAgain'), 'error');
    navigator.geolocation.getCurrentPosition(
      pos => setForm(f => ({ ...f, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) })),
      () => toast(t('common.tryAgain'), 'error'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const set = (patch: Partial<ShopFormValues>) => setForm(f => ({ ...f, ...patch }));

  return (
    <form onSubmit={e => { e.preventDefault(); onSubmit(form); }} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className={labelCls}>{t('owner.shopName')}</label>
        <input required value={form.name} onChange={e => set({ name: e.target.value })} className={fieldCls} />
      </div>
      <div>
        <label className={labelCls}>{t('owner.city')}</label>
        <select value={form.city} onChange={e => set({ city: e.target.value })} className={fieldCls}>
          {BIG_CITIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className={labelCls}>{t('owner.commune')}</label>
        <input value={form.commune} onChange={e => set({ commune: e.target.value })} className={fieldCls} />
      </div>
      <div className="sm:col-span-2">
        <label className={labelCls}>{t('owner.address')}</label>
        <input value={form.address} onChange={e => set({ address: e.target.value })} className={fieldCls} />
      </div>
      <div>
        <label className={labelCls}>{t('owner.phone')}</label>
        <input value={form.phone} onChange={e => set({ phone: e.target.value })} className={fieldCls} />
      </div>
      <div>
        <label className={labelCls}>{t('owner.hours')}</label>
        <input value={form.hours} onChange={e => set({ hours: e.target.value })} className={fieldCls} />
      </div>
      <div>
        <label className={labelCls}>{t('owner.gps')} — lat</label>
        <input value={form.lat} onChange={e => set({ lat: e.target.value })} inputMode="decimal" className={fieldCls} />
      </div>
      <div>
        <label className={labelCls}>{t('owner.gps')} — lng</label>
        <div className="flex gap-2">
          <input value={form.lng} onChange={e => set({ lng: e.target.value })} inputMode="decimal" className={fieldCls} />
          <button type="button" onClick={useGps} className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 text-sm font-bold">
            <MapPin className="w-4 h-4 text-amber-600" /> {t('owner.useGps')}
          </button>
        </div>
      </div>
      <div>
        <label className={labelCls}>{t('owner.deliveryRadius')}</label>
        <input value={form.deliveryRadiusKm} onChange={e => set({ deliveryRadiusKm: e.target.value })} inputMode="decimal" className={fieldCls} />
      </div>
      <div className="flex items-end pb-1">
        <button type="button" onClick={() => set({ isOpen: !form.isOpen })} className={`text-xs font-extrabold px-3 py-2.5 rounded-full border transition ${form.isOpen ? 'bg-emerald-50/90 text-emerald-700 border-emerald-200' : 'bg-red-50/90 text-red-600 border-red-200'}`}>
          {form.isOpen ? t('owner.openNow') : t('owner.closedNow')}
        </button>
      </div>
      <div className="sm:col-span-2">
        <button disabled={busy || !form.name.trim()} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-bold px-5 py-3 transition disabled:bg-slate-300 disabled:text-slate-600 disabled:opacity-90 disabled:cursor-not-allowed">
          <StoreIcon className="w-4 h-4" /> {creating ? t('owner.createShop') : t('owner.saveShop')}
        </button>
      </div>
    </form>
  );
};

// ---------------------------------------------------------------------------
// Owner HQ page.
// ---------------------------------------------------------------------------
export const OwnerPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { user, loading: authLoading, refresh, isOwner, isAdmin } = useAuth();
  const { t, locale } = useLang();
  const toast = useToast();
  const [tab, setTab] = useState<OwnerTab>('overview');
  const [data, setData] = useState<OwnerDashboard | null>(null);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [activating, setActivating] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState('');
  const [busyShop, setBusyShop] = useState(false);
  const [orderFilter, setOrderFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [newProduct, setNewProduct] = useState({ foodId: '', price: '', stock: '20' });

  const load = useCallback(async (storeId?: string, periodDays?: number) => {
    if (!isOwner) return;
    setLoading(true);
    try {
      const r = (await api.owner.dashboard(storeId || undefined, periodDays ?? days)) as OwnerDashboard;
      setData(r);
      setSelectedStoreId(r.store?.id || '');
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally {
      setLoading(false);
    }
  }, [isOwner, days, toast, t]);

  useEffect(() => { if (isOwner) void load(); }, [isOwner]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!isOwner) return;
    const timer = window.setInterval(() => { void load(selectedStoreId, days); }, 8000);
    return () => window.clearInterval(timer);
  }, [isOwner, selectedStoreId, days, load]);

  const activate = async () => {
    setActivating(true);
    try {
      await api.owner.activate();
      await refresh();
      toast(t('owner.productSaved'));
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally { setActivating(false); }
  };

  const patchOrder = useCallback(async (order: MarketOrder, patch: Record<string, unknown>) => {
    setBusyOrderId(order.id);
    try {
      const r = await api.owner.updateOrder(order.id, patch);
      setData(prev => prev ? { ...prev, orders: prev.orders.map(o => (o.id === order.id ? r.order : o)) } : prev);
      toast(t('owner.orderSaved'));
      void load(selectedStoreId, days);
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally { setBusyOrderId(''); }
  }, [load, selectedStoreId, days, toast, t]);

  const trackOrder = useCallback((order: MarketOrder) => {
    onNavigate('track_order', order.code, `phone=${encodeURIComponent(order.customer.phone || '')}`);
  }, [onNavigate]);

  const saveProduct = useCallback(async (product: StoreProduct, patch: { price: number; stock: number }) => {
    try {
      await api.owner.updateProduct(product.id, patch);
      toast(t('owner.productSaved'));
      await load(selectedStoreId, days);
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
      throw e;
    }
  }, [load, selectedStoreId, days, toast, t]);

  const deleteProduct = useCallback(async (product: StoreProduct) => {
    if (!window.confirm(`${t('owner.deleteProduct')} — ${product.name}?`)) return;
    try {
      await api.owner.deleteProduct(product.id);
      toast(t('owner.productSaved'));
      await load(selectedStoreId, days);
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    }
  }, [load, selectedStoreId, days, toast, t]);

  const createProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStoreId || !newProduct.foodId) return;
    try {
      await api.owner.createProduct({
        storeId: selectedStoreId,
        foodId: newProduct.foodId,
        price: Number(newProduct.price) || 0,
        stock: parseInt(newProduct.stock, 10) || 0
      });
      setNewProduct({ foodId: '', price: '', stock: '20' });
      toast(t('owner.productSaved'));
      await load(selectedStoreId, days);
    } catch (err) {
      toast(err instanceof Error ? err.message : t('common.tryAgain'), 'error');
    }
  };

  const submitShop = async (values: ShopFormValues) => {
    setBusyShop(true);
    try {
      const payload: Record<string, unknown> = {
        name: values.name, city: values.city, commune: values.commune, address: values.address,
        phone: values.phone, hours: values.hours,
        lat: values.lat ? Number(values.lat) : null,
        lng: values.lng ? Number(values.lng) : null,
        deliveryRadiusKm: Number(values.deliveryRadiusKm) || 25,
        isOpen: values.isOpen
      };
      if (!data?.store) {
        const r = await api.owner.createStore(payload);
        toast(t('owner.shopCreated'));
        const newId = r.store?.id || '';
        setSelectedStoreId(newId);
        await load(newId, days);
      } else {
        await api.owner.updateStore(data.store.id, payload);
        toast(t('owner.shopSaved'));
        await load(selectedStoreId, days);
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally { setBusyShop(false); }
  };

  const toggleOpen = async () => {
    if (!data?.store) return;
    setBusyShop(true);
    try {
      await api.owner.updateStore(data.store.id, { isOpen: data.store.isOpen === false });
      toast(t('owner.shopSaved'));
      await load(selectedStoreId, days);
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally { setBusyShop(false); }
  };

  const filteredOrders = useMemo(() => {
    if (!data) return [];
    const q = orderSearch.trim().toLowerCase();
    return data.orders.filter(o => {
      if (orderFilter !== 'all' && o.status !== orderFilter) return false;
      if (!q) return true;
      return `${o.code} ${o.customer.name} ${o.customer.phone || ''} ${(o.items || []).map(i => i.name).join(' ')}`.toLowerCase().includes(q);
    });
  }, [data, orderFilter, orderSearch]);

  const stockedFoodIds = useMemo(() => new Set((data?.products || []).map(p => p.foodId).filter(Boolean) as string[]), [data]);
  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return (data?.products || []).filter(p => !q || `${p.name} ${p.category}`.toLowerCase().includes(q));
  }, [data, productSearch]);

  if (authLoading) {
    return <div className="max-w-7xl mx-auto px-4 py-10"><Spinner label={t('common.loading')} /></div>;
  }

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14 animate-fade-up">
        <EmptyState icon={<StoreIcon className="w-7 h-7" />} title={t('owner.loginTitle')} text={t('owner.loginText')}>
          <div className="flex flex-wrap justify-center gap-2">
            <button onClick={() => onNavigate('login')} className={primaryBtn}>{t('owner.loginBtn')}</button>
            <button onClick={() => onNavigate('register')} className={ghostBtn}>{t('auth.createFree')}</button>
            <button onClick={() => onNavigate('market')} className={ghostBtn}>{t('market.title')}</button>
          </div>
        </EmptyState>
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 animate-fade-up">
        <div className="bg-slate-950 text-white rounded-[32px] p-6 sm:p-9 shadow-xl overflow-hidden relative">
          <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-amber-500/20 blur-2xl" />
          <p className="relative text-xs font-extrabold uppercase tracking-widest text-amber-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" /> {t('owner.eyebrow')}
          </p>
          <h1 className="relative mt-3 text-3xl sm:text-4xl font-black">{t('owner.activateTitle')}</h1>
          <p className="relative mt-3 text-slate-300 max-w-2xl leading-relaxed">{t('owner.activateText')}</p>
          <div className="relative mt-6 grid sm:grid-cols-3 gap-3">
            {[
              [StoreIcon, t('owner.tabShop')],
              [Package, t('owner.tabOrders')],
              [Wallet, t('owner.tabMoney')]
            ].map(([Icon, label]: any) => (
              <div key={label} className="rounded-2xl bg-white/15 border border-white/25 p-4 flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center"><Icon className="w-5 h-5" /></span>
                <span className="font-bold">{label}</span>
              </div>
            ))}
          </div>
          <button disabled={activating} onClick={() => void activate()} className="relative mt-7 inline-flex items-center gap-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-6 py-3.5 transition disabled:bg-slate-300 disabled:text-slate-600 disabled:opacity-90 disabled:cursor-not-allowed">
            <StoreIcon className="w-5 h-5" /> {activating ? t('common.loading') : t('owner.activateBtn')}
          </button>
          <p className="relative mt-3 text-xs text-slate-400">{t('owner.linkExistingNeed')}</p>
        </div>
      </div>
    );
  }

  const store = data?.store || null;
  const summary = data?.summary;
  const counts = summary?.orderCounts || {};
  const pendingCount = counts.pending || 0;
  const preparingCount = counts.preparing || 0;
  const outCount = (counts.picked_up || 0) + (counts.on_the_way || 0);
  const urgentOrders = (data?.orders || []).filter(o => ['pending', 'confirmed', 'preparing'].includes(o.status)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, 5);
  const liveOrders = (data?.orders || []).filter(o => ['picked_up', 'on_the_way'].includes(o.status));
  const alerts = data?.finance.alerts;
  const alertCount = (alerts?.pendingOldCount || 0) + (alerts?.stuckCount || 0) + (data?.finance.lowStock.count || 0);

  const markers: MapMarker[] = [];
  const routes: MapRoute[] = [];
  if (store && store.lat != null && store.lng != null) {
    markers.push({ id: `store-${store.id}`, lat: store.lat, lng: store.lng, icon: '🏪', label: store.name, bg: '#fef3c7' });
  }
  for (const o of liveOrders) {
    const dLat = o.delivery?.lat;
    const dLng = o.delivery?.lng;
    if (dLat != null && dLng != null) {
      markers.push({ id: `courier-${o.id}`, lat: dLat, lng: dLng, icon: '🛵', label: `${o.code} · ${o.courierName || ''}`, bg: '#dcfce7' });
      if (store?.lat != null && store?.lng != null) routes.push({ points: [[store.lat, store.lng], [dLat, dLng]], color: '#f59e0b' });
    }
    if (o.customer.lat != null && o.customer.lng != null) {
      markers.push({ id: `customer-${o.id}`, lat: o.customer.lat, lng: o.customer.lng, icon: '🏠', label: o.code, bg: '#e0f2fe' });
      if (dLat != null && dLng != null) routes.push({ points: [[dLat, dLng], [o.customer.lat, o.customer.lng]], color: '#0f172a', dashed: true });
    }
  }

  const tabs: { id: OwnerTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: t('owner.tabOverview'), icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'orders', label: t('owner.tabOrders'), icon: <Package className="w-4 h-4" />, badge: pendingCount + preparingCount },
    { id: 'inventory', label: t('owner.tabInventory'), icon: <Boxes className="w-4 h-4" />, badge: summary?.lowStockCount || 0 },
    { id: 'money', label: t('owner.tabMoney'), icon: <CircleDollarSign className="w-4 h-4" /> },
    { id: 'shop', label: t('owner.tabShop'), icon: <StoreIcon className="w-4 h-4" /> }
  ];

  const kpiCard = (label: string, value: React.ReactNode, sub?: string, icon?: React.ReactNode, warn = false) => (
    <div className={`bg-white border rounded-3xl p-4 shadow-sm ${warn ? 'border-red-200' : 'border-slate-200'}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">{label}</p>
        {icon && <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${warn ? 'bg-red-50/90 text-red-500' : 'bg-amber-50/90 text-amber-600'}`}>{icon}</span>}
      </div>
      <p className="mt-1.5 text-2xl font-black text-slate-950 leading-tight">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-400">{sub}</p>}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 animate-fade-up">
      {/* Owner HQ header — deliberately different from the customer/admin skins */}
      <header className="bg-slate-950 text-white rounded-[28px] sm:rounded-[32px] p-5 sm:p-7 shadow-xl relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-amber-500/20 blur-3xl" />
        <div className="absolute -left-10 -bottom-20 w-56 h-56 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-amber-400 flex items-center gap-2">
              <StoreIcon className="w-4 h-4" /> {t('owner.eyebrow')}
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-black">{t('owner.title')}</h1>
            <p className="mt-1.5 text-sm text-slate-300 max-w-2xl">{t('owner.subtitle')}</p>
            {store && (
              <p className="mt-3 text-xs font-semibold text-slate-400 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${store.isOpen === false ? 'bg-red-400' : 'bg-emerald-400'}`} />
                  {store.name} · {store.city}, {store.province}
                </span>
                <span>· {store.ownerName || store.ownerEmail || t('owner.unassigned')}</span>
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {store && (
              <button onClick={() => onNavigate('store_detail', store.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold px-3.5 py-2.5 transition">
                <ExternalLink className="w-4 h-4" /> {t('owner.viewStore')}
              </button>
            )}
            <button onClick={() => void load(selectedStoreId, days)} disabled={loading} className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-sm font-bold px-3.5 py-2.5 transition disabled:opacity-90 disabled:cursor-not-allowed">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> {t('owner.refresh')}
            </button>
          </div>
        </div>

        {isAdmin && (
          <p className="relative mt-4 text-xs font-bold bg-amber-500/20 border border-amber-400/40 text-amber-200 rounded-2xl px-3.5 py-2.5 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" /> {t('owner.adminMode')}
          </p>
        )}

        {data && data.stores.length > 1 && (
          <div className="relative mt-4 max-w-md">
            <label className="block text-[11px] font-extrabold uppercase tracking-wide text-slate-400 mb-1.5">{t('owner.selectStore')}</label>
            <select
              value={selectedStoreId}
              onChange={e => { setSelectedStoreId(e.target.value); void load(e.target.value, days); }}
              className="w-full rounded-xl bg-white text-slate-900 px-3.5 py-2.5 text-sm font-bold"
            >
              {data.stores.map(st => <option key={st.id} value={st.id}>{st.name} — {st.city}</option>)}
            </select>
          </div>
        )}
      </header>

      {/* Tabs */}
      <nav className="sticky top-16 z-30 mt-3 bg-slate-950/95 backdrop-blur rounded-2xl p-1.5 flex gap-1 overflow-x-auto shadow-lg">
        {tabs.map(tabItem => (
          <button
            key={tabItem.id}
            onClick={() => setTab(tabItem.id)}
            className={`relative flex-1 min-w-[108px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-bold transition ${tab === tabItem.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}
          >
            {tabItem.icon} {tabItem.label}
            {!!tabItem.badge && (
              <span className={`min-w-[20px] h-5 px-1 rounded-full text-[11px] font-black flex items-center justify-center ${tab === tabItem.id ? 'bg-slate-950 text-white' : 'bg-amber-500 text-slate-950'}`}>
                {tabItem.badge}
              </span>
            )}
          </button>
        ))}
      </nav>

      {loading && !data ? (
        <div className="py-12"><Spinner label={t('common.loading')} /></div>
      ) : !store ? (
        <section className="mt-5 bg-white border border-slate-200 rounded-[28px] shadow-sm p-5 sm:p-7">
          <h2 className="text-2xl font-black text-slate-950 flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center"><StoreIcon className="w-5 h-5" /></span>
            {t('owner.createFirstTitle')}
          </h2>
          <p className="mt-2 text-sm text-slate-500 max-w-2xl">{t('owner.createFirstText')}</p>
          <div className="mt-5"><ShopForm initial={null} creating busy={busyShop} onSubmit={values => void submitShop(values)} /></div>
          <p className="mt-4 text-xs text-slate-400 bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3">{t('owner.linkExistingNeed')}</p>
        </section>
      ) : (
        <>
          {tab === 'overview' && summary && (
            <div className="mt-5 space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                {kpiCard(t('owner.newOrders'), fmt(pendingCount), undefined, <Package className="w-4 h-4" />, pendingCount > 0)}
                {kpiCard(t('owner.preparing'), fmt(preparingCount), undefined, <Clock3 className="w-4 h-4" />)}
                {kpiCard(t('owner.outNow'), fmt(outCount), undefined, <Bike className="w-4 h-4" />)}
                {kpiCard(t('owner.delivered30'), money(summary.revenue), `${fmt(summary.ordersDelivered)} ${t('fin.ordersWord')}`, <TrendingUp className="w-4 h-4" />)}
                {kpiCard(t('owner.avgBasket'), money(summary.avgBasket), t('owner.ordersPlaced'), <Wallet className="w-4 h-4" />)}
                {kpiCard(t('owner.lowStock'), fmt(summary.lowStockCount), `${fmt(summary.productCount)} ${t('owner.products')}`, <Boxes className="w-4 h-4" />, summary.lowStockCount > 0)}
              </div>

              <div className="grid lg:grid-cols-2 gap-5 items-start">
                <section className="bg-white border border-slate-200 rounded-[28px] shadow-sm p-5">
                  <h2 className="font-black text-slate-950 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" /> {t('owner.urgentTitle')}
                  </h2>
                  {urgentOrders.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-400">{t('owner.noUrgent')}</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-slate-100">
                      {urgentOrders.map(o => {
                        const next = nextStatusFor(o.status);
                        return (
                          <li key={o.id} className="py-3 flex items-center gap-3">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-black text-slate-900">{o.code} <span className="font-semibold text-slate-500">· {o.customer.name}</span></p>
                              <p className="text-xs text-slate-400 truncate">{o.storeName} · {money(o.total)} · {t(`market.status.${o.status}`)}</p>
                            </div>
                            {next && (
                              <button disabled={busyOrderId === o.id} onClick={() => void patchOrder(o, { status: next.status })} className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-bold px-3 py-2 transition disabled:bg-slate-300 disabled:text-slate-600 disabled:opacity-90 disabled:cursor-not-allowed">
                                <Check className="w-3.5 h-3.5" /> {t(next.labelKey)}
                              </button>
                            )}
                            <button onClick={() => trackOrder(o)} className="shrink-0 w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center hover:bg-amber-200 transition" title={t('owner.track')}>
                              <Navigation className="w-4 h-4" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <button onClick={() => setTab('orders')} className="mt-3 inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-900 hover:text-amber-600">
                    {t('owner.seeOrders')} <ArrowRight className="w-4 h-4" />
                  </button>
                </section>

                <section className="bg-white border border-slate-200 rounded-[28px] shadow-sm p-5">
                  <h2 className="font-black text-slate-950 flex items-center gap-2">
                    <Bike className="w-5 h-5 text-amber-600" /> {t('owner.liveTitle')}
                    <span className="text-xs font-bold text-slate-400">({liveOrders.length})</span>
                  </h2>
                  {liveOrders.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-400">{t('owner.noLive')}</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {liveOrders.map(o => (
                        <li key={o.id} className="flex items-center gap-3 rounded-2xl bg-slate-50 border border-slate-100 px-3.5 py-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-black text-slate-900">{o.code} · {o.courierName || '—'}</p>
                            <p className="text-xs text-slate-500 truncate">{o.customer.name} · {t(`market.status.${o.status}`)}</p>
                          </div>
                          <button onClick={() => trackOrder(o)} className="inline-flex items-center gap-1 rounded-lg bg-slate-950 text-white text-xs font-bold px-2.5 py-2">
                            <Navigation className="w-3.5 h-3.5" /> {t('owner.track')}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              {markers.length > 0 && (
                <section>
                  <LiveMap markers={markers} routes={routes} height={340} />
                </section>
              )}

              <section>
                <h2 className="font-black text-slate-950 text-lg">{t('owner.recentTitle')}</h2>
                <div className="mt-3 grid lg:grid-cols-2 gap-4 items-start">
                  {(data.orders || []).slice(0, 4).map(o => (
                    <OrderCard key={o.id} order={o} couriers={data.couriers} busy={busyOrderId === o.id} onPatch={(ord, patch) => void patchOrder(ord, patch)} onTrack={trackOrder} />
                  ))}
                </div>
              </section>
            </div>
          )}

          {tab === 'orders' && data && (
            <div className="mt-5">
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input value={orderSearch} onChange={e => setOrderSearch(e.target.value)} placeholder={t('owner.searchOrders')} className={`${fieldCls} pl-10`} />
                </div>
                <select value={orderFilter} onChange={e => setOrderFilter(e.target.value)} className={`${fieldCls} md:w-56`}>
                  <option value="all">{t('owner.allOrders')}</option>
                  {ORDER_STATUSES.map(s2 => <option key={s2} value={s2}>{t(`market.status.${s2}`)} ({counts[s2] || 0})</option>)}
                </select>
              </div>
              {filteredOrders.length === 0 ? (
                <div className="mt-4"><EmptyState icon={<Package className="w-7 h-7" />} title={t('owner.noOrders')} /></div>
              ) : (
                <div className="mt-4 grid lg:grid-cols-2 gap-4 items-start">
                  {filteredOrders.map(o => (
                    <OrderCard key={o.id} order={o} couriers={data.couriers} busy={busyOrderId === o.id} onPatch={(ord, patch) => void patchOrder(ord, patch)} onTrack={trackOrder} />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'inventory' && data && (
            <div className="mt-5 space-y-5">
              <section className="bg-white border border-slate-200 rounded-[28px] shadow-sm p-5">
                <h2 className="font-black text-slate-950 flex items-center gap-2"><Plus className="w-5 h-5 text-amber-600" /> {t('owner.addProductTitle')}</h2>
                <form onSubmit={e => void createProduct(e)} className="mt-4 grid gap-3 md:grid-cols-[1fr_150px_130px_auto] items-end">
                  <div>
                    <label className={labelCls}>{t('admin.mFood')}</label>
                    <select required value={newProduct.foodId} onChange={e => setNewProduct(f => ({ ...f, foodId: e.target.value }))} className={fieldCls}>
                      <option value="">{t('owner.chooseFood')}</option>
                      {data.foods.filter(f => !stockedFoodIds.has(f.id)).map(f => (
                        <option key={f.id} value={f.id}>{f.name} · {f.category}</option>
                      ))}
                    </select>
                  </div>
                  <div><label className={labelCls}>{t('owner.price')}</label><input required value={newProduct.price} onChange={e => setNewProduct(f => ({ ...f, price: e.target.value }))} inputMode="decimal" className={fieldCls} /></div>
                  <div><label className={labelCls}>{t('owner.stock')}</label><input required value={newProduct.stock} onChange={e => setNewProduct(f => ({ ...f, stock: e.target.value }))} inputMode="numeric" className={fieldCls} /></div>
                  <button disabled={!newProduct.foodId} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-bold px-4 py-2.5 transition disabled:bg-slate-300 disabled:text-slate-600 disabled:opacity-90 disabled:cursor-not-allowed">
                    <Plus className="w-4 h-4" /> {t('owner.addProduct')}
                  </button>
                </form>
              </section>

              <section className="bg-white border border-slate-200 rounded-[28px] shadow-sm p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-black text-slate-950 flex items-center gap-2"><Boxes className="w-5 h-5 text-amber-600" /> {t('fin.lowStock')} <span className="text-xs font-bold text-slate-400">· {t('owner.inventoryValue')}: {money(summary?.inventoryValue)}</span></h2>
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input value={productSearch} onChange={e => setProductSearch(e.target.value)} placeholder={t('owner.searchProducts')} className={`${fieldCls} pl-10`} />
                  </div>
                </div>
                {filteredProducts.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-400">{t('owner.noProducts')}</p>
                ) : (
                  <ul className="mt-2 divide-y divide-slate-100">
                    {filteredProducts.map(pr => (
                      <ProductRow key={pr.id} product={pr} threshold={data.finance.settings.lowStockThreshold} onSave={saveProduct} onDelete={p => void deleteProduct(p)} />
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {tab === 'money' && data && summary && (
            <div className="mt-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-black text-slate-950">{t('owner.moneyTitle', { days })}</h2>
                <div className="flex bg-white border border-slate-200 rounded-xl p-1">
                  {[7, 30, 90].map(d => (
                    <button key={d} onClick={() => { setDays(d); void load(selectedStoreId, d); }} className={`px-3 py-1.5 rounded-lg text-sm font-bold ${days === d ? 'bg-slate-950 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>
                      {d}d
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                {kpiCard(t('fin.revenue'), money(summary.revenue), `${fmt(summary.ordersDelivered)} ${t('fin.deliveredWord')}`, <CircleDollarSign className="w-4 h-4" />)}
                {kpiCard(t('owner.avgBasket'), money(summary.avgBasket))}
                {kpiCard(t('fin.ordersPlaced'), fmt(summary.ordersPlaced))}
                {kpiCard(t('fin.pendingValue'), money(summary.pendingValue), `${fmt(summary.pendingCount)} ${t('fin.ordersWord')}`)}
                {kpiCard(t('owner.commissionEst'), money(summary.commissionEst))}
                {kpiCard(t('owner.courierPayouts'), money(summary.courierPayoutsEst), `${fmt(summary.unassignedPending)} ${t('fin.unassigned')}`)}
              </div>

              <div className="grid lg:grid-cols-5 gap-5 items-start">
                <section className="lg:col-span-3 bg-white border border-slate-200 rounded-[28px] shadow-sm p-5">
                  <h3 className="font-black text-slate-950">{t('owner.revenueChart')}</h3>
                  {summary.revenue <= 0 ? (
                    <p className="mt-3 text-sm text-slate-400">{t('owner.noMoney')}</p>
                  ) : (
                    <div className="flex items-end gap-1 h-40 mt-4">
                      {data.finance.series.map((cell, i) => {
                        const max = Math.max(...data.finance.series.map(x => x.revenue), 1);
                        const step = Math.max(1, Math.ceil(data.finance.series.length / 9));
                        return (
                          <div key={cell.date} className="flex-1 flex flex-col items-center justify-end h-full min-w-0">
                            <div title={`${cell.date} · ${money(cell.revenue)}`} className="w-full rounded-t-md bg-amber-500 hover:bg-amber-400 transition-all" style={{ height: `${Math.max(2, (cell.revenue / max) * 100)}%` }} />
                            {(i % step === 0 || i === data.finance.series.length - 1) && <span className="mt-1 text-[9px] text-slate-400 truncate">{cell.date.slice(5)}</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <p className="mt-3 text-[11px] text-slate-400">{t('owner.netNote')}</p>
                </section>

                <section className="lg:col-span-2 bg-white border border-slate-200 rounded-[28px] shadow-sm p-5">
                  <h3 className="font-black text-slate-950">{t('owner.byPayment')}</h3>
                  {data.finance.byPayment.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-400">{t('owner.noMoney')}</p>
                  ) : (
                    <ul className="mt-3 space-y-3">
                      {data.finance.byPayment.map(pm => {
                        const max = Math.max(...data.finance.byPayment.map(x => x.revenue), 1);
                        return (
                          <li key={pm.method}>
                            <div className="flex justify-between gap-2 text-sm">
                              <span className="font-semibold text-slate-700 truncate">{pm.method}</span>
                              <span className="font-black text-slate-950 shrink-0">{money(pm.revenue)}</span>
                            </div>
                            <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div className="h-full bg-slate-950 rounded-full" style={{ width: `${Math.max(2, (pm.revenue / max) * 100)}%` }} />
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5">{pm.orders} {t('fin.ordersWord')}</p>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </div>

              <div className="grid lg:grid-cols-2 gap-5 items-start">
                <section className="bg-white border border-slate-200 rounded-[28px] shadow-sm p-5">
                  <h3 className="font-black text-slate-950 flex items-center gap-2"><Bike className="w-5 h-5 text-amber-600" /> {t('owner.courierPayouts')}</h3>
                  {data.finance.courierPayouts.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-400">{t('fin.nonePayouts')}</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-slate-100">
                      {data.finance.courierPayouts.map(c => (
                        <li key={c.courierId} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">{c.name}</p>
                            <p className="text-[11px] text-slate-400">{c.deliveries} {t('fin.deliveriesCol')} · {c.city}</p>
                          </div>
                          <p className="font-black text-slate-950 shrink-0">{money(c.payoutEst)}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="bg-white border border-slate-200 rounded-[28px] shadow-sm p-5">
                  <h3 className="font-black text-slate-950 flex items-center gap-2"><Clock3 className="w-5 h-5 text-red-500" /> {t('owner.alertsTitle')} {alertCount > 0 && <span className="text-xs font-black bg-red-50/90 text-red-600 border border-red-200 px-2 py-0.5 rounded-full">{alertCount}</span>}</h3>
                  {alertCount === 0 ? (
                    <p className="mt-3 text-sm text-slate-400">{t('owner.noAlerts')}</p>
                  ) : (
                    <ul className="mt-3 space-y-2 text-sm">
                      {(alerts?.pendingOld || []).map(a => (
                        <li key={`p-${a.code}`} className="rounded-2xl bg-amber-50/90 border border-amber-100 px-3.5 py-2.5 flex justify-between gap-2">
                          <span className="font-semibold text-amber-900">{t('owner.pendingOld')} · {a.code}</span><span className="font-bold text-amber-700">{t('fin.ageHours', { n: a.ageHours })}</span>
                        </li>
                      ))}
                      {(alerts?.stuck || []).map(a => (
                        <li key={`s-${a.code}`} className="rounded-2xl bg-red-50/90 border border-red-100 px-3.5 py-2.5 flex justify-between gap-2">
                          <span className="font-semibold text-red-800">{t('owner.stuck')} · {a.code} · {a.courierName}</span><span className="font-bold text-red-600">{t('fin.ageHours', { n: a.ageHours })}</span>
                        </li>
                      ))}
                      <li>
                        <button onClick={() => setTab('inventory')} className="w-full rounded-2xl bg-slate-50 border border-slate-100 px-3.5 py-2.5 flex justify-between font-semibold text-slate-800 hover:bg-slate-100">
                          <span>{t('fin.lowStock')}</span><span>{t('fin.stockLeft', { n: data.finance.lowStock.count })}</span>
                        </button>
                      </li>
                    </ul>
                  )}
                  <p className="mt-3 text-[11px] text-slate-400">{prettyDate(new Date().toISOString().slice(0, 10), locale)} · {store.name}</p>
                </section>
              </div>
            </div>
          )}

          {tab === 'shop' && data && store && (
            <div className="mt-5 grid lg:grid-cols-3 gap-5 items-start">
              <section className="lg:col-span-2 bg-white border border-slate-200 rounded-[28px] shadow-sm p-5 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-black text-slate-950 flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-slate-950 text-amber-400 flex items-center justify-center"><StoreIcon className="w-5 h-5" /></span>
                      {t('owner.shopTitle')}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-500">{t('owner.shopText')}</p>
                  </div>
                  <button disabled={busyShop} onClick={() => void toggleOpen()} className={`text-xs font-extrabold px-3 py-2 rounded-full border transition disabled:opacity-90 disabled:cursor-not-allowed ${store.isOpen === false ? 'bg-red-50/90 text-red-600 border-red-200' : 'bg-emerald-50/90 text-emerald-700 border-emerald-200'}`}>
                    {store.isOpen === false ? t('owner.closedNow') : t('owner.openNow')}
                  </button>
                </div>
                <div className="mt-5"><ShopForm initial={store} creating={false} busy={busyShop} onSubmit={values => void submitShop(values)} /></div>
              </section>

              <aside className="space-y-4">
                <section className="bg-slate-950 text-white rounded-[28px] p-5 shadow-sm">
                  <p className="text-[11px] font-extrabold uppercase tracking-widest text-amber-400">{t('owner.unlinked')}</p>
                  <p className="mt-2 font-black text-lg truncate">{store.ownerName || t('owner.unassigned')}</p>
                  <p className="text-sm text-slate-400 truncate">{store.ownerEmail || ''}</p>
                  <button onClick={() => onNavigate('store_detail', store.id)} className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold px-4 py-2.5 transition">
                    <ExternalLink className="w-4 h-4" /> {t('owner.viewStore')}
                  </button>
                  {isAdmin && (
                    <button onClick={() => onNavigate('admin')} className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-sm font-bold px-4 py-2.5 transition">
                      <ShieldCheck className="w-4 h-4" /> {t('nav.admin')}
                    </button>
                  )}
                </section>
                <section className="bg-white border border-slate-200 rounded-[28px] p-5 shadow-sm">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">{t('owner.products')}</p>
                  <p className="mt-1 text-2xl font-black text-slate-950">{fmt(summary?.productCount || 0)}</p>
                  <p className="text-xs text-slate-400 mt-1">{t('owner.inventoryValue')} · {money(summary?.inventoryValue)}</p>
                  <button onClick={() => setTab('inventory')} className="mt-3 inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-900 hover:text-amber-600">
                    {t('owner.tabInventory')} <ArrowRight className="w-4 h-4" />
                  </button>
                </section>
              </aside>
            </div>
          )}
        </>
      )}
    </div>
  );
};
