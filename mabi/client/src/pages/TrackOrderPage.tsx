import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PackageCheck, Phone, RefreshCw, Search, Truck, Bike, Store as StoreIcon, Home, CheckCircle2, Circle } from 'lucide-react';
import { api, type MarketOrder } from '../lib/api';
import { useLang, type Lang } from '../i18n';
import { useToast, Spinner, EmptyState, primaryBtn, ghostBtn, fieldCls, labelCls } from '../components/ui';
import { LiveMap, type MapMarker, type MapRoute } from '../components/LiveMap';
import { OfflineMapsPanel } from '../components/OfflineMapsPanel';
import { coordsForCity } from '../lib/geoCoords';
import { money } from './StorePage';
import { prettyDate } from '../lib/api';
import type { NavigateFn } from '../components/Navbar';

const STATUS_FLOW = ['pending', 'confirmed', 'preparing', 'picked_up', 'on_the_way', 'delivered'] as const;

export const statusChipClass = (status: string): string => {
  switch (status) {
    case 'delivered': return 'bg-leaf-100 text-leaf-800 border-leaf-300';
    case 'cancelled': return 'bg-red-50/90 text-red-600 border-red-200';
    case 'on_the_way':
    case 'picked_up': return 'bg-amber-50/90 text-amber-700 border-amber-300';
    case 'preparing': return 'bg-sky-50/90 text-sky-700 border-sky-200';
    default: return 'bg-slate-50 text-slate-600 border-slate-200';
  }
};

const agoLabel = (iso: string | null | undefined, t: (k: string, p?: Record<string, string | number>) => string): string => {
  if (!iso) return '—';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return s < 6 ? t('track.justNow') : t('track.secondsAgo', { n: s });
};

export const TrackOrderPage: React.FC<{ code?: string; phone?: string; onNavigate: NavigateFn }> = ({ code: codeProp, phone: phoneProp, onNavigate }) => {
  const { t, lang } = useLang() as { t: (k: string, p?: Record<string, string | number>) => string; lang: Lang };
  const toast = useToast();
  const [code, setCode] = useState(codeProp || '');
  const [phone, setPhone] = useState(phoneProp || '');
  const [order, setOrder] = useState<MarketOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const pollRef = useRef<number | null>(null);

  const load = useCallback(async (c: string, ph: string, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const r = await api.market.track(c.trim().toUpperCase(), ph.trim());
      setOrder(r.order || null);
      setSearched(true);
    } catch (e) {
      if (!silent) {
        setOrder(null);
        setSearched(true);
        toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
      }
    } finally {
      if (!silent) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-load when arriving from checkout / My orders
  useEffect(() => {
    if (codeProp && phoneProp) void load(codeProp, phoneProp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codeProp, phoneProp]);

  // Live polling while the delivery is in motion
  useEffect(() => {
    if (pollRef.current) { window.clearInterval(pollRef.current); pollRef.current = null; }
    if (!order) return;
    if (['delivered', 'cancelled'].includes(order.status)) return;
    pollRef.current = window.setInterval(() => {
      void load(order.code, order.customer.phone || phone, true);
    }, 4000);
    return () => { if (pollRef.current) window.clearInterval(pollRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.code, order?.status]);

  const customerCoords = useMemo<[number, number] | null>(() => {
    if (!order) return null;
    if (order.customer.lat != null && order.customer.lng != null) return [order.customer.lat, order.customer.lng];
    return coordsForCity(order.customer.city);
  }, [order]);

  const markers: MapMarker[] = useMemo(() => {
    if (!order) return [];
    const list: MapMarker[] = [];
    if (order.store?.lat != null && order.store?.lng != null) {
      list.push({ id: 'store', lat: order.store.lat, lng: order.store.lng, icon: '🏪', label: `${t('track.storePin')}: ${order.store.name}` });
    }
    if (customerCoords) {
      list.push({ id: 'customer', lat: customerCoords[0], lng: customerCoords[1], icon: '🏠', label: t('track.homePin'), bg: '#e8f5ee' });
    }
    if (order.courier && order.courier.lat != null && order.courier.lng != null) {
      list.push({ id: 'courier', lat: order.courier.lat, lng: order.courier.lng, icon: '🛵', label: `${t('track.courierPin')}: ${order.courier.name}`, bg: '#fff4d6' });
    }
    return list;
  }, [order, customerCoords, t]);

  const routes: MapRoute[] = useMemo(() => {
    if (!order) return [];
    const list: MapRoute[] = [];
    const storePt: [number, number] | null = order.store?.lat != null && order.store?.lng != null ? [order.store.lat, order.store.lng] : null;
    if (storePt && customerCoords) list.push({ points: [storePt, customerCoords], color: '#157347' });
    if (order.courier && order.courier.lat != null && order.courier.lng != null && customerCoords) {
      list.push({ points: [[order.courier.lat, order.courier.lng], customerCoords], color: '#f59e0b', dashed: true });
    }
    return list;
  }, [order, customerCoords]);

  const reachedRank = useMemo(() => {
    if (!order) return -1;
    let rank = -1;
    for (const step of order.timeline || []) {
      const idx = (STATUS_FLOW as readonly string[]).indexOf(step.status);
      if (idx > rank) rank = idx;
    }
    return rank;
  }, [order]);

  const isLive = order && ['picked_up', 'on_the_way'].includes(order.status);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      <h1 className="text-3xl font-black text-leaf-950 flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl mabi-gradient-bg text-white flex items-center justify-center shadow"><Bike className="w-6 h-6" /></span>
        {t('track.title')}
      </h1>
      <p className="mt-2 text-slate-500 max-w-2xl">{t('track.subtitle')}</p>

      <form
        className="mt-5 bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm flex flex-col sm:flex-row gap-3 items-end"
        onSubmit={e => { e.preventDefault(); void load(code, phone); }}
      >
        <div className="flex-1 w-full">
          <label className={labelCls}>{t('track.code')}</label>
          <input value={code} onChange={e => setCode(e.target.value)} placeholder={t('track.codePh')} className={`${fieldCls} uppercase`} />
        </div>
        <div className="flex-1 w-full">
          <label className={labelCls}>{t('track.phone')}</label>
          <input value={phone} onChange={e => setPhone(e.target.value)} placeholder={t('checkout.phonePh')} inputMode="tel" className={fieldCls} />
        </div>
        <button type="submit" disabled={loading || !code.trim() || !phone.trim()} className={`${primaryBtn} w-full sm:w-auto`}>
          <Search className="w-4 h-4" /> {loading ? t('track.searching') : t('track.find')}
        </button>
      </form>

      {loading && !order && <Spinner label={t('common.loading')} />}

      {!loading && searched && !order && (
        <EmptyState icon={<PackageCheck className="w-8 h-8" />} title="—" text={t('track.subtitle')} />
      )}

      {order && (
        <div className="mt-6 grid lg:grid-cols-[1fr_360px] gap-6 items-start animate-fade-up">
          <div className="space-y-5">
            {/* Status banner */}
            <div className="bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{t('track.code')}</p>
                  <p className="text-2xl font-black text-leaf-950 tracking-wide">{order.code}</p>
                </div>
                <div className="flex items-center gap-2">
                  {isLive && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500 text-white text-xs font-black px-3 py-1.5 animate-pulse">
                      <span className="w-2 h-2 rounded-full bg-white" /> {t('track.liveBadge')}
                    </span>
                  )}
                  <span className={`inline-flex rounded-full border px-3 py-1.5 text-sm font-bold ${statusChipClass(order.status)}`}>
                    {t(`market.status.${order.status}`)}
                  </span>
                  <button onClick={() => void load(order.code, order.customer.phone || phone, true)} className={`${ghostBtn} !px-3`} title={t('track.refresh')}>
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {order.courier ? (
                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl bg-leaf-50/90 border border-leaf-100 px-4 py-3 text-sm">
                  <span className="inline-flex items-center gap-2 font-bold text-leaf-950"><Bike className="w-5 h-5 text-leaf-700" /> {order.courier.name} · {order.courier.vehicle}</span>
                  {order.distanceKm != null && <span className="text-slate-600">📍 {t('track.distanceKm', { n: Number(order.distanceKm).toFixed(1) })}</span>}
                  {order.etaMinutes != null && <span className="text-slate-600">⏱ {t('track.etaMin', { n: order.etaMinutes })}</span>}
                  <span className="text-slate-400 text-xs">{t('track.lastUpdate', { s: agoLabel(order.courier.updatedAt, t) })}</span>
                </div>
              ) : (
                ['pending', 'confirmed', 'preparing'].includes(order.status) && (
                  <p className="mt-4 rounded-2xl bg-amber-50/90 border border-amber-200 px-4 py-3 text-sm font-semibold text-amber-700">{t('track.waitingCourier')}</p>
                )
              )}
            </div>

            {/* Map */}
            <LiveMap markers={markers} routes={routes} height={440} />

            {/* Offline maps — keep the map working without signal */}
            <OfflineMapsPanel />

            {/* Timeline */}
            <div className="bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm">
              <h2 className="font-black text-leaf-950 flex items-center gap-2"><Truck className="w-5 h-5 text-leaf-600" /> {t('track.timeline')}</h2>
              <ul className="mt-4 space-y-3">
                {STATUS_FLOW.filter(s2 => s2 !== 'pending' || true).map((s2, idx) => {
                  const done = idx <= reachedRank;
                  const entry = [...(order.timeline || [])].reverse().find(x => x.status === s2);
                  return (
                    <li key={s2} className="flex items-center gap-3">
                      {done
                        ? <CheckCircle2 className="w-6 h-6 text-leaf-600 shrink-0" />
                        : <Circle className="w-6 h-6 text-slate-200 shrink-0" />}
                      <span className={`font-bold ${done ? 'text-leaf-950' : 'text-slate-400'}`}>{t(`market.status.${s2}`)}</span>
                      {entry && <span className="ml-auto text-xs text-slate-400">{prettyDate(entry.at, lang)}</span>}
                    </li>
                  );
                })}
                {order.status === 'cancelled' && (
                  <li className="flex items-center gap-3 text-red-600 font-bold">{t('market.status.cancelled')}</li>
                )}
              </ul>
            </div>
          </div>

          {/* Summary column */}
          <aside className="space-y-5 lg:sticky lg:top-24">
            <div className="bg-white border border-leaf-100 rounded-3xl shadow-sm overflow-hidden">
              <div className="px-5 py-4 bg-leaf-50/90 border-b border-leaf-100 font-black text-leaf-950 flex items-center justify-between">
                {t('track.summary')}
                <span className={`text-xs font-black px-2.5 py-1 rounded-full border ${order.paymentStatus === 'paid' ? 'bg-leaf-100 text-leaf-800 border-leaf-300' : 'bg-amber-50/90 text-amber-700 border-amber-200'}`}>
                  {order.paymentStatus === 'paid' ? t('track.paid') : t('track.unpaid')}
                </span>
              </div>
              <ul className="divide-y divide-leaf-50">
                {order.items.map((it, i) => (
                  <li key={i} className="px-5 py-2.5 flex justify-between gap-2 text-sm">
                    <span className="font-semibold text-leaf-950">{it.name} <span className="text-slate-400 font-normal">× {it.qty}</span></span>
                    <span className="font-bold">{money(it.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <div className="px-5 py-4 border-t border-leaf-100 space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">{t('market.subtotal')}</span><span className="font-bold">{money(order.subtotal)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">{t('market.deliveryFee')}</span><span className="font-bold">{order.deliveryFee === 0 ? t('market.freeDelivery').split('(')[0].trim() : money(order.deliveryFee)}</span></div>
                <div className="flex justify-between pt-2 border-t border-leaf-100"><span className="font-black text-leaf-950">{t('market.total')}</span><span className="font-black text-leaf-950">{money(order.total)}</span></div>
                <p className="text-xs text-slate-400 pt-1">💳 {order.paymentMethod}</p>
              </div>
            </div>

            <div className="bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm text-sm space-y-2.5">
              <p className="flex items-start gap-2">
                <StoreIcon className="w-5 h-5 text-leaf-600 shrink-0" />
                <span><b className="text-leaf-950">{order.store?.name}</b><br /><span className="text-slate-500">{order.store?.city}</span></span>
              </p>
              <p className="flex items-start gap-2">
                <Home className="w-5 h-5 text-leaf-600 shrink-0" />
                <span><b className="text-leaf-950">{order.customer.name}</b><br /><span className="text-slate-500">{order.customer.commune}, {order.customer.city} — {order.customer.province}</span></span>
              </p>
              {order.store?.name && (
                <button onClick={() => onNavigate('market')} className={`${ghostBtn} w-full mt-1`}>
                  <Phone className="w-4 h-4" /> {t('track.callStore')}
                </button>
              )}
              <button onClick={() => { setOrder(null); setSearched(false); setCode(''); setPhone(''); }} className="w-full text-center text-sm font-bold text-leaf-700 hover:text-leaf-900 pt-1">
                {t('track.newSearch')}
              </button>
            </div>
          </aside>
        </div>
      )}

      {!order && !searched && !loading && (
        <p className="mt-8 text-center text-slate-400 text-sm">MAB-… · 🇨🇩</p>
      )}
    </div>
  );
};
