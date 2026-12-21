import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bike, LogIn, LogOut, MapPin, Navigation, Pause, Phone, Play, Route, CheckCircle2, Package, KeyRound } from 'lucide-react';
import { api, COURIER_TOKEN_KEY, type Courier, type MarketOrder, type ParcelDelivery } from '../lib/api';
import { useLang } from '../i18n';
import { useToast, Spinner, EmptyState, primaryBtn, ghostBtn, fieldCls, labelCls } from '../components/ui';
import { coordsForCity } from '../lib/geoCoords';
import { formatDistance, haversineKm } from '../lib/geoTrack';
import { money } from './StorePage';
import { statusChipClass } from './TrackOrderPage';
import { OfflineMapsPanel } from '../components/OfflineMapsPanel';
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
  const [parcelsAvailable, setParcelsAvailable] = useState<ParcelDelivery[]>([]);
  const [activeParcel, setActiveParcel] = useState<ParcelDelivery | null>(null);
  const [pickupCodeInput, setPickupCodeInput] = useState('');
  const [dropoffCodeInput, setDropoffCodeInput] = useState('');
  const [myPos, setMyPos] = useState<{ lat: number; lng: number } | null>(null);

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

  // Offline-proof GPS: fixes queue in localStorage and flush when back online.
  const gpsQueueRef = useRef<{ lat: number; lng: number }[]>([]);
  const gpsQueueLoadedRef = useRef(false);
  if (!gpsQueueLoadedRef.current) {
    gpsQueueLoadedRef.current = true;
    try { gpsQueueRef.current = JSON.parse(localStorage.getItem('mabi_gps_queue_v1') || '[]'); }
    catch { gpsQueueRef.current = []; }
  }
  const flushGpsQueue = useCallback(async () => {
    let guard = 0;
    while (gpsQueueRef.current.length > 0 && guard++ < 30) {
      const item = gpsQueueRef.current[0];
      try {
        await api.market.courierLocation(item.lat, item.lng);
        gpsQueueRef.current.shift();
      } catch { break; }
    }
    try { localStorage.setItem('mabi_gps_queue_v1', JSON.stringify(gpsQueueRef.current)); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const iv = window.setInterval(() => { void flushGpsQueue(); }, 15000);
    const onOnline = () => { void flushGpsQueue(); };
    window.addEventListener('online', onOnline);
    return () => { window.clearInterval(iv); window.removeEventListener('online', onOnline); };
  }, [flushGpsQueue]);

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
        setMyPos({ lat, lng });
        gpsQueueRef.current.push({ lat, lng });
        if (gpsQueueRef.current.length > 60) gpsQueueRef.current = gpsQueueRef.current.slice(-60);
        try { localStorage.setItem('mabi_gps_queue_v1', JSON.stringify(gpsQueueRef.current)); } catch { /* ignore */ }
        void flushGpsQueue();
      },
      () => { stopGps(); toast(t('courier.gpsDenied'), 'error'); },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 }
    );
    setGpsOn(true);
    toast(t('courier.gpsActive'));
  };

  const startSimulation = async () => {
    if (!selected) return;
    try {
      // Server-side simulation: the biker keeps moving (and customers keep
      // seeing live positions) even if this tab is closed.
      await api.market.courierSimulate(selected.id);
      setSimulating(true);
      toast(t('courier.simulating'));
      await loadOrders();
    } catch (e) {
      toast(e instanceof Error ? e.message : t('courier.gpsDenied'), 'error');
    }
  };

  const stopSimulationServer = async () => {
    if (selectedId) await api.market.courierStopSimulate(selectedId).catch(() => {});
    stopSim();
  };

  const loadParcels = useCallback(async () => {
    try {
      const r = await api.market.courierParcels();
      setParcelsAvailable(r.available || []);
      setActiveParcel(r.active || null);
    } catch { /* parcel jobs are best-effort */ }
  }, []);

  useEffect(() => { if (courier) void loadParcels(); }, [courier, loadParcels]);

  const directionsUrl = (pt: { lat: number; lng: number }) =>
    `https://www.google.com/maps/dir/?api=1&destination=${pt.lat},${pt.lng}`;

  const acceptParcel = async (parcel: ParcelDelivery) => {
    try {
      await api.market.courierParcelAccept(parcel.id);
      toast(`${t('pkg.accepted')} · ${parcel.code}`);
      await loadParcels();
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    }
  };

  const parcelAct = async (status: string, code?: string) => {
    if (!activeParcel) return;
    try {
      await api.market.courierParcelStatus(activeParcel.id, status, code);
      if (status === 'picked_up') setPickupCodeInput('');
      if (status === 'delivered') { setDropoffCodeInput(''); stopGps(); }
      toast(`${t(`pkg.toast.${status}`)} · ${activeParcel.code}`);
      await loadParcels();
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    }
  };

  const simulateParcel = async () => {
    if (!activeParcel) return;
    try {
      await api.market.courierParcelSimulate(activeParcel.id);
      toast(t('courier.simulating'));
      await loadParcels();
      [6000, 14000, 24000, 36000, 50000].forEach(ms => window.setTimeout(() => { void loadParcels(); }, ms));
    } catch (e) {
      toast(e instanceof Error ? e.message : t('courier.gpsDenied'), 'error');
    }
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

      {/* Offline maps — download your city's tiles before heading out */}
      <div className="mt-6"><OfflineMapsPanel /></div>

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
                    <button onClick={() => void stopSimulationServer()} className="inline-flex items-center gap-2 rounded-xl bg-red-500 hover:bg-red-400 text-white text-sm font-bold px-4 py-2.5 transition">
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

      {/* Parcel jobs A → B: accept, navigate, prove handover with codes */}
      <section className="mt-8">
        <h2 className="text-xl font-black text-leaf-950 flex items-center gap-2">
          <Package className="w-6 h-6 text-leaf-600" /> {t('pkg.jobsTitle')}
        </h2>

        {activeParcel ? (
          <div className="mt-4 bg-white border-2 border-leaf-600 rounded-3xl p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-lg font-black text-leaf-950">{activeParcel.code}</p>
                <p className="text-xs text-slate-500">
                  {activeParcel.description || ''} · {t('pkg.earn')}: <b className="text-leaf-800">${Number(activeParcel.fee).toFixed(2)}</b> · {formatDistance(activeParcel.distanceKm)}
                </p>
              </div>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${statusChipClass(activeParcel.status === 'assigned' ? 'pending' : activeParcel.status)}`}>
                {activeParcel.status === 'assigned' ? t('pkg.status.assigned') : t(`market.status.${activeParcel.status}`)}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-700">
              📦 <b>{activeParcel.pickup.label || 'A'}</b> → 🎯 <b>{activeParcel.dropoff.label || 'B'}</b>
            </p>
            <p className="text-xs text-slate-500">
              {activeParcel.senderName} ({activeParcel.senderPhone}) → {activeParcel.recipientName} ({activeParcel.recipientPhone})
            </p>
            {(() => {
              const target = activeParcel.status === 'assigned' ? activeParcel.pickup : activeParcel.dropoff;
              const dist = myPos ? haversineKm(myPos, target) : null;
              if (dist == null) return null;
              return (
                <p className="mt-2 text-sm font-bold text-leaf-900">
                  <MapPin className="w-4 h-4 inline text-leaf-600" />{' '}
                  {activeParcel.status === 'assigned' ? t('pkg.toPickup') : t('pkg.toDropoff')}: {formatDistance(dist)}
                  {dist < 0.15 && (
                    <span className="ml-2 text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-600 text-white animate-pulse">
                      {t('pkg.arrived')}
                    </span>
                  )}
                </p>
              );
            })()}

            {activeParcel.status === 'assigned' && (
              <div className="mt-3 space-y-2.5">
                <a href={directionsUrl(activeParcel.pickup)} target="_blank" rel="noreferrer" className={`${ghostBtn} inline-flex items-center gap-2`}>
                  <Navigation className="w-4 h-4" /> {t('pkg.navigatePickup')}
                </a>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input inputMode="numeric" maxLength={4} placeholder={t('pkg.enterPickupCode')}
                      className={`${fieldCls} !w-52 !pl-9 text-center tracking-[0.3em] font-black`}
                      value={pickupCodeInput} onChange={e => setPickupCodeInput(e.target.value.replace(/\D/g, ''))} />
                  </span>
                  <button onClick={() => void parcelAct('picked_up', pickupCodeInput)} className={primaryBtn}>{t('pkg.confirmPickup')}</button>
                </div>
              </div>
            )}

            {activeParcel.status === 'picked_up' && (
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={directionsUrl(activeParcel.dropoff)} target="_blank" rel="noreferrer" className={`${ghostBtn} inline-flex items-center gap-2`}>
                  <Navigation className="w-4 h-4" /> {t('pkg.navigateDrop')}
                </a>
                <button onClick={() => void parcelAct('on_the_way')} className={primaryBtn}>{t('pkg.startDelivery')}</button>
              </div>
            )}

            {activeParcel.status === 'on_the_way' && (
              <div className="mt-3 space-y-2.5">
                <a href={directionsUrl(activeParcel.dropoff)} target="_blank" rel="noreferrer" className={`${ghostBtn} inline-flex items-center gap-2`}>
                  <Navigation className="w-4 h-4" /> {t('pkg.navigateDrop')}
                </a>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input inputMode="numeric" maxLength={4} placeholder={t('pkg.enterDropoffCode')}
                      className={`${fieldCls} !w-52 !pl-9 text-center tracking-[0.3em] font-black`}
                      value={dropoffCodeInput} onChange={e => setDropoffCodeInput(e.target.value.replace(/\D/g, ''))} />
                  </span>
                  <button onClick={() => void parcelAct('delivered', dropoffCodeInput)}
                    className="inline-flex items-center gap-2 rounded-xl bg-leaf-600 hover:bg-leaf-500 text-white text-sm font-bold px-4 py-2.5 transition">
                    <CheckCircle2 className="w-4 h-4" /> {t('pkg.confirmDelivery')}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-3">
              <button onClick={() => void simulateParcel()} className={`${ghostBtn} inline-flex items-center gap-2`}>
                <Route className="w-4 h-4" /> {t('pkg.simulateParcel')}
              </button>
            </div>
          </div>
        ) : parcelsAvailable.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">{t('pkg.noJobs')}</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" /> {t('pkg.available')}
            </p>
            {parcelsAvailable.map(pr => (
              <div key={pr.id} className="bg-white border border-leaf-100 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-black text-leaf-950">
                    {pr.code} <span className="text-xs font-bold text-leaf-700">${Number(pr.fee).toFixed(2)}</span>
                  </p>
                  <p className="text-sm text-slate-600 truncate">
                    📦 {pr.pickup.label || 'A'} → 🎯 {pr.dropoff.label || 'B'}{pr.description ? ` · ${pr.description}` : ''}
                  </p>
                  <p className="text-xs text-slate-400">
                    {formatDistance(pr.distanceKm)}
                    {pr.distToPickupKm != null ? ` · ${t('pkg.toPickup')}: ${formatDistance(pr.distToPickupKm)}` : ''}
                  </p>
                </div>
                <button onClick={() => void acceptParcel(pr)} className={primaryBtn}>{t('pkg.accept')}</button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
