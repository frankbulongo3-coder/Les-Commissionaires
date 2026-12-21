import React, { useCallback, useEffect, useState } from 'react';
import { Bike, CheckCircle2, MapPin, Package, Phone, RefreshCw, Search, Truck, XCircle } from 'lucide-react';
import { api, prettyDate } from '../lib/api';
import { useLang } from '../i18n';
import { useToast, Spinner, primaryBtn, ghostBtn, fieldCls, labelCls } from '../components/ui';
import { LiveMap, type MapMarker, type MapRoute } from '../components/LiveMap';
import { OfflineMapsPanel } from '../components/OfflineMapsPanel';
import { formatDistance, speedKmhFromTrail } from '../lib/geoTrack';
import { statusChipClass } from './TrackOrderPage';
import type { NavigateFn } from '../components/Navbar';

const STATUS_FLOW = ['requested', 'assigned', 'picked_up', 'on_the_way', 'delivered'] as const;

function agoLabel(iso: string | null | undefined): string {
  if (!iso) return '—';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.round(m / 60)}h`;
}

/** Live A → B parcel tracking: courier GPS trail, distances, ETA, handover codes. */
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

  const markers: MapMarker[] = [];
  const routes: MapRoute[] = [];
  if (d) {
    markers.push({ id: 'pickup', lat: d.pickup.lat, lng: d.pickup.lng, icon: '📦', label: `${t('pkg.from')}: ${d.pickup.label || 'A'}`, bg: '#d1fae5' });
    markers.push({ id: 'dropoff', lat: d.dropoff.lat, lng: d.dropoff.lng, icon: '🎯', label: `${t('pkg.to')}: ${d.dropoff.label || 'B'}`, bg: '#fee2e2' });
    if (trail.length >= 2) {
      routes.push({ points: trail.map(p => [p.lat, p.lng] as [number, number]), color: '#157347' });
    }
    const cpos = data.courierPos || (courier?.lat != null ? { lat: courier.lat, lng: courier.lng } : null);
    if (cpos) {
      markers.push({ id: 'courier', lat: cpos.lat, lng: cpos.lng, icon: '🛵', label: courier?.name || '', bg: '#ffffff' });
      if (d.status !== 'delivered' && d.status !== 'cancelled') {
        routes.push({ points: [[cpos.lat, cpos.lng], [d.dropoff.lat, d.dropoff.lng]], color: '#dc2626', dashed: true });
      }
    }
  }
  const reachedRank = d
    ? STATUS_FLOW.findIndex(s2 => s2 === d.status)
    : -1;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 animate-fade-up">
      <h1 className="text-3xl font-black text-leaf-950 flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl mabi-gradient-bg text-white flex items-center justify-center shadow"><Package className="w-6 h-6" /></span>
        {t('pkg.trackTitle')}
      </h1>

      <form
        className="mt-5 bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end"
        onSubmit={e => { e.preventDefault(); setSearched(true); void load(); }}
      >
        <div>
          <label className={labelCls}>{t('pkg.code')}</label>
          <input className={fieldCls} value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="PKG-XXXXXX" />
        </div>
        <div>
          <label className={labelCls}>{t('pkg.phone')}</label>
          <input className={fieldCls} value={phone} onChange={e => setPhone(e.target.value)} placeholder="+243 810 000 000" />
        </div>
        <button type="submit" className={`${primaryBtn} inline-flex items-center gap-2`}>
          <Search className="w-4 h-4" /> {t('pkg.search')}
        </button>
      </form>

      {error && (
        <p className="mt-4 rounded-2xl bg-red-50 border border-red-100 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>
      )}

      {!searched && !data && (
        <p className="mt-6 text-center text-slate-400 text-sm">{t('pkg.trackHint')}</p>
      )}

      {d ? (
        <div className="mt-5 space-y-5">
          <div className="bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-2xl font-black tracking-widest text-leaf-950">{d.code}</p>
                <p className="text-sm text-slate-500">
                  {t('pkg.from')} {d.pickup.label || 'A'} → {t('pkg.to')} {d.dropoff.label || 'B'}
                  {d.description ? ` · ${d.description}` : ''}
                </p>
              </div>
              <span className={`text-xs font-extrabold px-3 py-1.5 rounded-full ${statusChipClass(d.status === 'requested' || d.status === 'assigned' ? 'pending' : d.status)}`}>
                {statusLabel(d.status)}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 text-sm">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-leaf-50 border border-leaf-100 px-3 py-1.5 font-bold text-leaf-900">
                <MapPin className="w-4 h-4 text-leaf-600" /> {t('pkg.distance')}: {formatDistance(d.distanceKm)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-leaf-50 border border-leaf-100 px-3 py-1.5 font-bold text-leaf-900">
                💵 {t('pkg.fee')}: ${Number(d.fee).toFixed(2)} · {d.paymentStatus === 'paid' ? t('pkg.paid') : t('pkg.unpaid')}
              </span>
              {data.toPickupKm != null && !['picked_up', 'on_the_way', 'delivered'].includes(d.status) && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-100 px-3 py-1.5 font-bold text-blue-900">
                  🛵 {t('pkg.toPickup')}: {formatDistance(data.toPickupKm)}
                </span>
              )}
              {data.toDropoffKm != null && !['delivered', 'cancelled'].includes(d.status) && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-100 px-3 py-1.5 font-bold text-blue-900">
                  🎯 {t('pkg.toDropoff')}: {formatDistance(data.toDropoffKm)}
                </span>
              )}
              {data.etaMinutes != null && !['delivered', 'cancelled'].includes(d.status) && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-100 px-3 py-1.5 font-bold text-amber-900">
                  ⏱ {t('pkg.eta')}: {data.etaMinutes} min
                </span>
              )}
              {speed != null && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 border border-slate-200 px-3 py-1.5 font-bold text-slate-700">
                  🏍 {t('pkg.speed')}: {speed} km/h
                </span>
              )}
              {courier && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 border border-slate-200 px-3 py-1.5 font-bold text-slate-700">
                  📡 GPS: {agoLabel(courier.updatedAt)}
                </span>
              )}
            </div>

            {(d.pickupCode || d.dropoffCode) && (
              <div className="mt-4 grid sm:grid-cols-2 gap-3">
                {d.pickupCode && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-700">📦 {t('pkg.pickupCode')}</p>
                    <p className="text-2xl font-black tracking-[0.3em] text-emerald-900">{d.pickupCode}</p>
                  </div>
                )}
                {d.dropoffCode && (
                  <div className="rounded-2xl border border-red-200 bg-red-50/60 px-4 py-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-red-700">🎯 {t('pkg.dropoffCode')}</p>
                    <p className="text-2xl font-black tracking-[0.3em] text-red-900">{d.dropoffCode}</p>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {courier?.phone && (
                <a href={`tel:${String(courier.phone).replace(/\s/g, '')}`} className={`${ghostBtn} inline-flex items-center gap-1.5`}>
                  <Phone className="w-4 h-4" /> {t('pkg.callCourier')} · {courier.name}
                </a>
              )}
              <button onClick={() => void load()} className={`${ghostBtn} inline-flex items-center gap-1.5`}>
                <RefreshCw className="w-4 h-4" /> {t('track.refresh')}
              </button>
              {['requested', 'assigned'].includes(d.status) && (
                <button onClick={() => void cancelParcel()} disabled={cancelling} className="inline-flex items-center gap-1.5 text-sm font-bold text-red-600 hover:text-red-700 px-3 py-2">
                  <XCircle className="w-4 h-4" /> {t('pkg.cancelParcel')}
                </button>
              )}
            </div>
          </div>

          <LiveMap markers={markers} routes={routes} height={440} />

          <div className="grid md:grid-cols-2 gap-5 items-start">
            <div className="bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm">
              <h2 className="font-black text-leaf-950 flex items-center gap-2">
                <Truck className="w-5 h-5 text-leaf-600" /> {t('track.timeline')}
              </h2>
              <ul className="mt-4 space-y-3">
                {STATUS_FLOW.map(s2 => {
                  const done = d.status === 'cancelled' ? false : STATUS_FLOW.indexOf(s2) <= reachedRank;
                  const entry = [...(d.timeline || [])].reverse().find((x: any) => x.status === s2);
                  return (
                    <li key={s2} className="flex items-center gap-3 text-sm">
                      {done
                        ? <CheckCircle2 className="w-5 h-5 text-leaf-600 shrink-0" />
                        : <span className="w-5 h-5 rounded-full border-2 border-slate-200 shrink-0" />}
                      <span className={`font-bold ${done ? 'text-leaf-950' : 'text-slate-400'}`}>{statusLabel(s2)}</span>
                      {entry && <span className="ml-auto text-xs text-slate-400">{prettyDate(entry.at, locale)}</span>}
                    </li>
                  );
                })}
                {d.status === 'cancelled' && (
                  <li className="flex items-center gap-3 text-red-600 font-bold">{statusLabel('cancelled')}</li>
                )}
              </ul>
            </div>

            <div className="bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm text-sm space-y-2.5">
              <h2 className="font-black text-leaf-950 flex items-center gap-2">
                <Bike className="w-5 h-5 text-leaf-600" /> {t('pkg.parties')}
              </h2>
              <p>📦 <span className="font-bold text-leaf-950">{d.senderName}</span> — {d.pickup.label || 'A'}
                {d.senderPhone && <a className="text-leaf-700 font-bold ml-2" href={`tel:${String(d.senderPhone).replace(/\s/g, '')}`}>{d.senderPhone}</a>}
              </p>
              <p>🎯 <span className="font-bold text-leaf-950">{d.recipientName}</span> — {d.dropoff.label || 'B'}
                {d.recipientPhone && <a className="text-leaf-700 font-bold ml-2" href={`tel:${String(d.recipientPhone).replace(/\s/g, '')}`}>{d.recipientPhone}</a>}
              </p>
              {courier && (
                <p>🛵 <span className="font-bold text-leaf-950">{courier.name}</span> · {courier.vehicle || ''}
                  {courier.phone && <a className="text-leaf-700 font-bold ml-2" href={`tel:${String(courier.phone).replace(/\s/g, '')}`}>{courier.phone}</a>}
                </p>
              )}
            </div>
          </div>

          <OfflineMapsPanel />
        </div>
      ) : searched && !error ? (
        <div className="mt-8 flex justify-center"><Spinner /></div>
      ) : null}
    </div>
  );
};
