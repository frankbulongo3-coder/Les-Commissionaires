import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bike, LogIn, LogOut, MapPin, Navigation, Pause, Phone, Play, Route, CheckCircle2 } from 'lucide-react';
import { api, COURIER_TOKEN_KEY, type Courier, type MarketOrder } from '../lib/api';
import { useLang } from '../i18n';
import { useToast, Spinner, EmptyState, primaryBtn, ghostBtn, fieldCls, labelCls } from '../components/ui';
import { coordsForCity } from '../lib/geoCoords';
import { money } from './StorePage';
import { statusChipClass } from './TrackOrderPage';
import type { NavigateFn } from '../components/Navbar';

const RANK: Record<string, number> = {
  pending: 0, confirmed: 1, preparing: 2, picked_up: 3, on_the_way: 4, delivered: 5, cancelled: 6
};

export const CourierPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate: _onNavigate }) => {
  const { t } = useLang();
  const toast = useToast();
  const [courier, setCourier] = useState<Courier | null>(null);
  const [orders, setOrders] = useState<MarketOrder[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [gpsOn, setGpsOn] = useState(false);
  const [simulating, setSimulating] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const simTimerRef = useRef<number | null>(null);
  const lastSentRef = useRef<{ lat: number; lng: number; at: number }>({ lat: 0, lng: 0, at: 0 });

  const selected = useMemo(() => orders.find(o => o.id === selectedId) || orders[0] || null, [orders, selectedId]);

  const stopGps = useCallback(() => {
    if (watchIdRef.current != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsOn(false);
  }, []);

  const stopSim = useCallback(() => {
    if (simTimerRef.current != null) {
      window.clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    setSimulating(false);
  }, []);

  useEffect(() => () => { stopGps(); stopSim(); }, [stopGps, stopSim]);

  const loadOrders = useCallback(async () => {
    const r = await api.market.courierOrders();
    setCourier(r.courier || null);
    setOrders(r.orders || []);
    if (r.orders?.length && !selectedId) setSelectedId(r.orders[0].id);
    return r;
  }, [selectedId]);

  // Restore session when a courier token already exists
  useEffect(() => {
    let alive = true;
    (async () => {
      if (localStorage.getItem(COURIER_TOKEN_KEY)) {
        try {
          await loadOrders();
        } catch {
          if (alive) setCourier(null);
        }
      }
      if (alive) setLoading(false);
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async () => {
    setLoggingIn(true);
    try {
      const r = await api.market.courierLogin({ phone: phone.trim(), pin: pin.trim() });
      localStorage.setItem(COURIER_TOKEN_KEY, r.token);
      setCourier(r.courier || null);
      toast(t('courier.loggedIn', { name: r.courier?.name || '' }));
      await loadOrders();
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally {
      setLoggingIn(false);
    }
  };

  const logout = () => {
    stopGps();
    stopSim();
    localStorage.removeItem(COURIER_TOKEN_KEY);
    setCourier(null);
    setOrders([]);
    setPin('');
  };

  const setStatus = async (order: MarketOrder, status: string) => {
    try {
      await api.market.courierSetStatus(order.id, status);
      if (status === 'delivered') { stopGps(); stopSim(); }
      toast(`${t(`courier.mark${status === 'picked_up' ? 'Picked' : status === 'on_the_way' ? 'OnWay' : 'Delivered'}`)} · ${order.code}`);
      await loadOrders();
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    }
  };

  const startGps = () => {
    if (!navigator.geolocation) { toast(t('courier.gpsDenied'), 'error'); return; }
    lastSentRef.current = { lat: 0, lng: 0, at: 0 };
    watchIdRef.current = navigator.geolocation.watchPosition(
      pos => {
        const { latitude: lat, longitude: lng } = pos.coords;
        const last = lastSentRef.current;
        const movedKm = Math.hypot(lat - last.lat, lng - last.lng) * 111;
        if (Date.now() - last.at < 5000 && movedKm < 0.02) return;
        lastSentRef.current = { lat, lng, at: Date.now() };
        void api.market.courierLocation(lat, lng).catch(() => {});
      },
      () => { stopGps(); toast(t('courier.gpsDenied'), 'error'); },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 }
    );
    setGpsOn(true);
    toast(t('courier.gpsActive'));
  };

  const startSimulation = async () => {
    if (!selected) return;
    const dest = (selected.customer.lat != null && selected.customer.lng != null)
      ? [selected.customer.lat, selected.customer.lng] as [number, number]
      : coordsForCity(selected.customer.city);
    const from = selected.storeLat != null && selected.storeLng != null
      ? [selected.storeLat, selected.storeLng] as [number, number]
      : null;
    if (!dest || !from) { toast(t('courier.gpsDenied'), 'error'); return; }

    // Walk the status flow to "on the way" first (courier rules)
    try {
      if (RANK[selected.status] < RANK.picked_up) await api.market.courierSetStatus(selected.id, 'picked_up');
      if (RANK[selected.status] < RANK.on_the_way) await api.market.courierSetStatus(selected.id, 'on_the_way');
      await loadOrders();
    } catch { /* continue simulating anyway */ }

    stopSim();
    setSimulating(true);
    let step = 0;
    const TOTAL = 36; // ~90 seconds at 2.5s per ping
    const tick = async () => {
      step += 1;
      const p = Math.min(1, step / TOTAL);
      const lat = from[0] + (dest[0] - from[0]) * p;
      const lng = from[1] + (dest[1] - from[1]) * p;
      try { await api.market.courierLocation(lat, lng); } catch { /* keep going */ }
      if (p >= 1) stopSim();
    };
    void tick();
    simTimerRef.current = window.setInterval(() => { void tick(); }, 2500);
  };

  if (loading) return <Spinner label={t('common.loading')} />;

  if (!courier) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 pb-28">
        <div className="bg-white border border-leaf-100 rounded-[28px] shadow-lg p-8 animate-fade-up">
          <span className="mx-auto w-16 h-16 rounded-3xl mabi-gradient-bg text-white flex items-center justify-center shadow">
            <Bike className="w-8 h-8" />
          </span>
          <h1 className="mt-5 text-2xl font-black text-leaf-950 text-center">{t('courier.title')}</h1>
          <p className="mt-2 text-sm text-slate-500 text-center leading-relaxed">{t('courier.subtitle')}</p>
          <div className="mt-6 space-y-4">
            <div>
              <label className={labelCls}>{t('courier.phone')}</label>
              <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+243…" inputMode="tel" className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>{t('courier.pin')}</label>
              <input value={pin} onChange={e => setPin(e.target.value)} placeholder="1234" inputMode="numeric" type="password" className={fieldCls} />
            </div>
            <button onClick={() => void login()} disabled={loggingIn || !phone.trim() || !pin.trim()} className={`${primaryBtn} w-full !py-3`}>
              <LogIn className="w-4 h-4" /> {loggingIn ? t('courier.loggingIn') : t('courier.login')}
            </button>
            <p className="rounded-2xl bg-leaf-50 border border-leaf-100 px-4 py-3 text-xs text-leaf-900 leading-relaxed">
              🧪 {t('courier.demoHint')}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-leaf-950 flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl mabi-gradient-bg text-white flex items-center justify-center shadow"><Bike className="w-6 h-6" /></span>
            {t('courier.myDeliveries')}
          </h1>
          <p className="mt-1 text-slate-500">{courier.name} · {courier.vehicle} · {courier.city}, {courier.province}</p>
        </div>
        <button onClick={logout} className={`${ghostBtn}`}><LogOut className="w-4 h-4" /> {t('courier.logout')}</button>
      </div>

      {orders.length === 0 ? (
        <EmptyState icon={<Bike className="w-8 h-8" />} title={t('courier.noDeliveries')} text={courier.city} />
      ) : (
        <div className="mt-6 grid lg:grid-cols-[320px_1fr] gap-5 items-start">
          {/* Order list */}
          <div className="space-y-2.5">
            {orders.map(o => (
              <button
                key={o.id}
                onClick={() => setSelectedId(o.id)}
                className={`w-full text-left bg-white border-2 rounded-2xl p-4 shadow-sm transition ${selected?.id === o.id ? 'border-leaf-600' : 'border-leaf-100 hover:border-leaf-300'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-leaf-950">{o.code}</span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${statusChipClass(o.status)}`}>{t(`market.status.${o.status}`)}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{o.storeName} → {o.customer.commune}, {o.customer.city}</p>
                <p className="text-sm font-bold text-leaf-950 mt-1">{money(o.total)} <span className="text-xs font-semibold text-slate-400">· {o.paymentMethod}</span></p>
              </button>
            ))}
          </div>

          {/* Selected delivery */}
          {selected && (
            <div className="bg-white border border-leaf-100 rounded-3xl shadow-sm overflow-hidden animate-fade-up">
              <div className="px-5 py-4 bg-leaf-50/70 border-b border-leaf-100 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-lg font-black text-leaf-950">{selected.code}</p>
                  <p className="text-xs text-slate-500">{selected.storeName}</p>
                </div>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${statusChipClass(selected.status)}`}>
                  {t(`market.status.${selected.status}`)}
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div className="rounded-2xl bg-leaf-50 border border-leaf-100 px-4 py-3 text-sm space-y-1.5">
                  <p className="font-bold text-leaf-950 flex items-center gap-2"><MapPin className="w-4 h-4 text-leaf-600" /> {t('courier.customer')}: {selected.customer.name}</p>
                  <p className="text-slate-600">{t('courier.destination')}: {selected.customer.address ? `${selected.customer.address}, ` : ''}{selected.customer.commune}, {selected.customer.city} — {selected.customer.province}</p>
                  {selected.customer.phone && (
                    <a href={`tel:${selected.customer.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 font-bold text-leaf-700 hover:text-leaf-900">
                      <Phone className="w-4 h-4" /> {t('courier.callCustomer')} · {selected.customer.phone}
                    </a>
                  )}
                  <p className="text-slate-500 text-xs">{selected.items.map(it => `${it.name} ×${it.qty}`).join(', ')}</p>
                </div>

                {/* GPS controls */}
                <div className="flex flex-wrap gap-2">
                  {!gpsOn ? (
                    <button onClick={startGps} className={`${primaryBtn}`}><Navigation className="w-4 h-4" /> {t('courier.gpsShare')}</button>
                  ) : (
                    <button onClick={stopGps} className="inline-flex items-center gap-2 rounded-xl bg-red-500 hover:bg-red-400 text-white text-sm font-bold px-4 py-2.5 transition">
                      <Pause className="w-4 h-4" /> {t('courier.gpsStop')}
                    </button>
                  )}
                  {!simulating ? (
                    <button onClick={() => void startSimulation()} className={`${ghostBtn}`}><Route className="w-4 h-4" /> {t('courier.simulate')}</button>
                  ) : (
                    <button onClick={stopSim} className="inline-flex items-center gap-2 rounded-xl bg-red-500 hover:bg-red-400 text-white text-sm font-bold px-4 py-2.5 transition">
                      <Pause className="w-4 h-4" /> {t('courier.simStop')}…
                    </button>
                  )}
                </div>
                {(gpsOn || simulating) && (
                  <p className="text-xs font-bold text-leaf-700 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    {simulating ? t('courier.simulating') : t('courier.gpsActive')}
                  </p>
                )}

                {/* Status actions */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {RANK[selected.status] < RANK.picked_up && (
                    <button onClick={() => void setStatus(selected, 'picked_up')} className={`${ghostBtn}`}><Play className="w-4 h-4" /> {t('courier.markPicked')}</button>
                  )}
                  {RANK[selected.status] < RANK.on_the_way && (
                    <button onClick={() => void setStatus(selected, 'on_the_way')} className={`${primaryBtn}`}><Bike className="w-4 h-4" /> {t('courier.markOnWay')}</button>
                  )}
                  {RANK[selected.status] < RANK.delivered && (
                    <button onClick={() => void setStatus(selected, 'delivered')} className="inline-flex items-center gap-2 rounded-xl bg-leaf-600 hover:bg-leaf-500 text-white text-sm font-bold px-4 py-2.5 transition">
                      <CheckCircle2 className="w-4 h-4" /> {t('courier.markDelivered')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
