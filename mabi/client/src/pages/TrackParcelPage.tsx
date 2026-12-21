import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Phone, RefreshCw, Search, XCircle } from 'lucide-react';
import { api, prettyDate } from '../lib/api';
import { useLang } from '../i18n';
import { useToast, Spinner, ghostBtn, fieldCls } from '../components/ui';
import { LiveMap, type MapMarker, type MapRoute } from '../components/LiveMap';
import { formatDistance, speedKmhFromTrail } from '../lib/geoTrack';
import type { NavigateFn } from '../components/Navbar';

const STEPS = [
  { s: 'requested', icon: '📦' },
  { s: 'assigned', icon: '🛵' },
  { s: 'picked_up', icon: '🤝' },
  { s: 'on_the_way', icon: '🚚' },
  { s: 'delivered', icon: '✅' }
] as const;

/** Live A → B tracking — visual stepper, GPS trail, verification codes. */
export const TrackParcelPage: React.FC<{ code?: string; phone?: string; onNavigate: NavigateFn }> = ({ code: codeProp, phone: phoneProp }) => {
  const { t, locale } = useLang();
  const toast = useToast();
  const [code, setCode] = useState(codeProp || '');
  const [phone, setPhone] = useState(phoneProp || '');
  const [data, setData] = useState<any>(null);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    if (!code.trim() || !phone.trim()) return;
    try {
      const r = await api.parcels.track(code.trim(), phone.trim());
      setData(r);
      setError('');
      try {
        localStorage.setItem('mabi_last_parcel', JSON.stringify({ code: code.trim(), phone: phone.trim() }));
      } catch { /* ignore */ }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.tryAgain'));
    }
  }, [code, phone, t]);

  useEffect(() => {
    if (codeProp && phoneProp) setSearched(true);
  }, [codeProp, phoneProp]);

  useEffect(() => {
    if (!searched) return;
    void load();
    const iv = setInterval(() => { void load(); }, 4000);
    return () => clearInterval(iv);
  }, [searched, load]);

  const statusLabel = (s: string) =>
    (s === 'requested' || s === 'assigned') ? t(`pkg.status.${s}`) : t(`market.status.${s}`);

  const cancelParcel = async () => {
    if (!data?.delivery) return;
    setCancelling(true);
    try {
      await api.parcels.cancel(data.delivery.id, phone.trim());
      toast(t('pkg.cancelledToast'));
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally { setCancelling(false); }
  };

  const d = data?.delivery;
  const courier = data?.courier;
  const trail: any[] = data?.trail || [];
  const speed = speedKmhFromTrail(trail);
  const rank = d ? STEPS.findIndex(x => x.s === d.status) : -1;
  const entryAt = (s: string) => [...(d?.timeline || [])].reverse().find((x: any) => x.status === s)?.at as string | undefined;

  const markers: MapMarker[] = [];
  const routes: MapRoute[] = [];
  if (d) {
    markers.push({ id: 'pickup', lat: d.pickup.lat, lng: d.pickup.lng, icon: '📦', label: d.pickup.label || 'A', bg: '#d1fae5' });
    markers.push({ id: 'dropoff', lat: d.dropoff.lat, lng: d.dropoff.lng, icon: '🎯', label: d.dropoff.label || 'B', bg: '#fee2e2' });
    if (trail.length >= 2) routes.push({ points: trail.map(p => [p.lat, p.lng] as [number, number]), color: '#157347' });
    const cpos = data.courierPos || (courier?.lat != null ? { lat: courier.lat, lng: courier.lng } : null);
    if (cpos) {
      markers.push({ id: 'courier', lat: cpos.lat, lng: cpos.lng, icon: '🛵', label: courier?.name || '', bg: '#ffffff' });
      if (d.status !== 'delivered' && d.status !== 'cancelled') {
        routes.push({ points: [[cpos.lat, cpos.lng], [d.dropoff.lat, d.dropoff.lng]], color: '#dc2626', dashed: true });
      }
    }
  }

  const leftKm = d?.status === 'delivered' || d?.status === 'cancelled' ? null
    : (data?.toPickupKm != null && rank < 2 ? data.toPickupKm : data?.toDropoffKm);
  const pickupDone = rank >= 2;
  const nextIsPickup = rank < 2;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 pb-28 animate-fade-up">
      <form
        className="flex gap-2"
        onSubmit={e => { e.preventDefault(); setSearched(true); void load(); }}
      >
        <input className={`${fieldCls} flex-1 uppercase`} value={code} placeholder={t('pkg.code')}
          onChange={e => setCode(e.target.value.toUpperCase())} />
        <input className={`${fieldCls} flex-1`} value={phone} placeholder="+243…" inputMode="tel"
          onChange={e => setPhone(e.target.value)} />
        <button type="submit" aria-label={t('pkg.search')}
          className="w-12 shrink-0 rounded-2xl bg-leaf-600 hover:bg-leaf-500 text-white flex items-center justify-center shadow">
          <Search className="w-5 h-5" />
        </button>
      </form>

      {error && (
        <p className="mt-3 rounded-2xl bg-red-50/90 border border-red-100 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>
      )}

      {!searched && !data && <p className="mt-6 text-center text-slate-400 text-sm">{t('pkg.trackHint')}</p>}

      {d ? (
        <div className="mt-4 space-y-4">
          {/* Code + A → B */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xl font-black tracking-widest text-leaf-950">{d.code}</p>
            <p className="text-sm font-bold text-slate-600">📦 {d.pickup.label || 'A'} → 🎯 {d.dropoff.label || 'B'}</p>
          </div>

          {/* Stepper (visual verification progress) */}
          {d.status === 'cancelled' ? (
            <p className="flex items-center gap-2 rounded-2xl bg-red-50/90 border border-red-100 px-4 py-3 font-bold text-red-700 text-sm">
              <XCircle className="w-5 h-5" /> {statusLabel('cancelled')}
            </p>
          ) : (
            <div className="flex items-start">
              {STEPS.map((st, i) => {
                const done = i <= rank;
                const current = i === rank;
                const at = entryAt(st.s);
                return (
                  <React.Fragment key={st.s}>
                    <div className="flex flex-col items-center w-12 shrink-0">
                      <span className={`w-11 h-11 rounded-full flex items-center justify-center text-xl border-2 ${
                        done ? 'bg-leaf-600 border-leaf-600' : 'bg-white border-slate-200'
                      } ${current ? 'ring-4 ring-leaf-200 animate-pulse' : ''}`} aria-hidden>
                        {st.icon}
                      </span>
                      <span className={`mt-1 text-[10px] font-extrabold text-center leading-tight ${done ? 'text-leaf-800' : 'text-slate-400'}`}>
                        {statusLabel(st.s)}
                      </span>
                      {at && <span className="text-[9px] text-slate-400">{prettyDate(at, locale)}</span>}
                    </div>
                    {i < STEPS.length - 1 && (
                      <span className={`flex-1 h-1.5 mt-5 rounded-full ${i < rank ? 'bg-leaf-600' : 'bg-slate-200'}`} />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {/* Live chips */}
          <div className="flex flex-wrap gap-2 text-sm font-bold">
            <span className="rounded-full bg-white border border-leaf-200 px-3 py-1.5">💵 ${Number(d.fee).toFixed(2)} {d.paymentStatus === 'paid' ? '✓' : t('pkg.unpaid')}</span>
            {leftKm != null && (
              <span className="rounded-full bg-white border border-leaf-200 px-3 py-1.5">📍 {formatDistance(leftKm)}</span>
            )}
            {data.etaMinutes != null && d.status !== 'delivered' && (
              <span className="rounded-full bg-white border border-leaf-200 px-3 py-1.5">⏱ {data.etaMinutes} min</span>
            )}
            {speed != null && (
              <span className="rounded-full bg-white border border-leaf-200 px-3 py-1.5">🏍 {speed} km/h</span>
            )}
          </div>

          {/* Handover codes — the next one to use is highlighted */}
          {(d.pickupCode || d.dropoffCode) && (
            <div className="grid grid-cols-2 gap-2">
              {d.pickupCode && (
                <div className={`rounded-2xl border-2 px-3 py-2 text-center ${
                  nextIsPickup ? 'border-emerald-500 bg-emerald-50/90' : 'border-emerald-200 bg-emerald-50/90'
                }`}>
                  <p className="text-[10px] font-extrabold uppercase text-emerald-700">📦 {t('pkg.pickupCode')}</p>
                  <p className="text-2xl font-black tracking-[0.25em] text-emerald-900">
                    {d.pickupCode} {pickupDone && '✓'}
                  </p>
                </div>
              )}
              {d.dropoffCode && (
                <div className={`rounded-2xl border-2 px-3 py-2 text-center ${
                  !nextIsPickup && d.status !== 'delivered' ? 'border-red-500 bg-red-50/90' : 'border-red-200 bg-red-50/90'
                }`}>
                  <p className="text-[10px] font-extrabold uppercase text-red-700">🎯 {t('pkg.dropoffCode')}</p>
                  <p className="text-2xl font-black tracking-[0.25em] text-red-900">
                    {d.dropoffCode} {d.status === 'delivered' && '✓'}
                  </p>
                </div>
              )}
            </div>
          )}

          <LiveMap markers={markers} routes={routes} height={400} />

          {/* People + actions */}
          <div className="space-y-1.5 text-sm">
            <p>📦 <b>{d.senderName}</b> · {d.pickup.label || 'A'}
              {d.senderPhone && <a className="text-leaf-700 font-bold ml-1" href={`tel:${String(d.senderPhone).replace(/\s/g, '')}`}>📞</a>}
            </p>
            <p>🎯 <b>{d.recipientName}</b> · {d.dropoff.label || 'B'}
              {d.recipientPhone && <a className="text-leaf-700 font-bold ml-1" href={`tel:${String(d.recipientPhone).replace(/\s/g, '')}`}>📞</a>}
            </p>
            {courier && <p>🛵 <b>{courier.name}</b>{courier.vehicle ? ` · ${courier.vehicle}` : ''}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {courier?.phone && (
              <a href={`tel:${String(courier.phone).replace(/\s/g, '')}`}
                className="inline-flex items-center gap-2 rounded-2xl bg-leaf-600 hover:bg-leaf-500 text-white font-bold px-4 py-2.5 shadow">
                <Phone className="w-4 h-4" /> {t('pkg.callCourier')}
              </a>
            )}
            <button onClick={() => void load()} aria-label={t('track.refresh')}
              className={`${ghostBtn} !px-3 !py-2.5 inline-flex items-center`}>
              <RefreshCw className="w-4 h-4" />
            </button>
            {['requested', 'assigned'].includes(d.status) && (
              <button onClick={() => void cancelParcel()} disabled={cancelling}
                className="ml-auto inline-flex items-center gap-1.5 text-sm font-bold text-red-600 px-2 py-2">
                <XCircle className="w-4 h-4" /> {t('pkg.cancelParcel')}
              </button>
            )}
            {d.status === 'delivered' && (
              <span className="ml-auto inline-flex items-center gap-1.5 font-black text-leaf-700">
                <CheckCircle2 className="w-5 h-5" /> {statusLabel('delivered')} ✓
              </span>
            )}
          </div>
        </div>
      ) : searched && !error ? (
        <div className="mt-8 flex justify-center"><Spinner /></div>
      ) : null}
    </div>
  );
};
