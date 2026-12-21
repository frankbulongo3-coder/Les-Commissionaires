import React, { useMemo, useState } from 'react';
import { CheckCircle2, Crosshair, Package, Plus, Route } from 'lucide-react';
import { api, type ParcelDelivery } from '../lib/api';
import { useLang } from '../i18n';
import { useToast, ghostBtn, primaryBtn, fieldCls } from '../components/ui';
import { LiveMap, type MapMarker } from '../components/LiveMap';
import { formatDistance, haversineKm, parcelFeeForClient } from '../lib/geoTrack';
import type { NavigateFn } from '../components/Navbar';

const PAYMENTS = ['Mobile Money (M-Pesa)', 'Orange Money', 'Airtel Money', 'Cash on delivery'];

interface PointState {
  label: string;
  lat: string;
  lng: string;
}

const emptyPoint: PointState = { label: '', lat: '', lng: '' };

const PointRow: React.FC<{
  emoji: string;
  placeholder: string;
  point: PointState;
  onChange: (p: PointState) => void;
  onGps: () => void;
  latLabel: string;
  lngLabel: string;
}> = ({ emoji, placeholder, point, onChange, onGps, latLabel, lngLabel }) => (
  <div>
    <div className="flex items-center gap-2">
      <span className="w-10 h-10 rounded-full bg-leaf-50/90 border border-leaf-200 flex items-center justify-center text-lg shrink-0" aria-hidden>{emoji}</span>
      <input className={`${fieldCls} flex-1`} value={point.label} placeholder={placeholder}
        onChange={e => onChange({ ...point, label: e.target.value })} />
      <button type="button" onClick={onGps} aria-label="GPS"
        className="w-10 h-10 rounded-full bg-leaf-600 text-white flex items-center justify-center shrink-0 shadow">
        <Crosshair className="w-5 h-5" />
      </button>
    </div>
    <div className="flex gap-2 mt-2 pl-12">
      <input className={`${fieldCls} flex-1 !py-1.5 text-xs font-mono`} inputMode="decimal" value={point.lat}
        placeholder={latLabel} onChange={e => onChange({ ...point, lat: e.target.value })} />
      <input className={`${fieldCls} flex-1 !py-1.5 text-xs font-mono`} inputMode="decimal" value={point.lng}
        placeholder={lngLabel} onChange={e => onChange({ ...point, lng: e.target.value })} />
    </div>
  </div>
);

/** Send a parcel A → B. Simple form, GPS points, live price, secure codes. */
export const SendParcelPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { t } = useLang();
  const toast = useToast();
  const [pickup, setPickup] = useState<PointState>(emptyPoint);
  const [dropoff, setDropoff] = useState<PointState>(emptyPoint);
  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [description, setDescription] = useState('');
  const [weightKg, setWeightKg] = useState('1');
  const [declaredValue, setDeclaredValue] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENTS[3]);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<ParcelDelivery | null>(null);

  const coordsOf = (p: PointState) => {
    const lat = Number(p.lat);
    const lng = Number(p.lng);
    return Number.isFinite(lat) && Number.isFinite(lng) && p.lat.trim() !== '' && p.lng.trim() !== '' ? { lat, lng } : null;
  };
  const pickupCoords = coordsOf(pickup);
  const dropoffCoords = coordsOf(dropoff);
  const distanceKm = useMemo(
    () => (pickupCoords && dropoffCoords ? haversineKm(pickupCoords, dropoffCoords) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pickup.lat, pickup.lng, dropoff.lat, dropoff.lng]
  );
  const fee = parcelFeeForClient(distanceKm, Number(weightKg) || 0);

  const fillGps = (setter: (p: PointState) => void, current: PointState) => {
    if (!navigator.geolocation) { toast(t('courier.gpsDenied'), 'error'); return; }
    navigator.geolocation.getCurrentPosition(
      pos => setter({ ...current, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) }),
      () => toast(t('courier.gpsDenied'), 'error'),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const markers: MapMarker[] = [];
  if (pickupCoords) markers.push({ id: 'pickup', lat: pickupCoords.lat, lng: pickupCoords.lng, icon: '📦', label: pickup.label || 'A', bg: '#d1fae5' });
  if (dropoffCoords) markers.push({ id: 'dropoff', lat: dropoffCoords.lat, lng: dropoffCoords.lng, icon: '🎯', label: dropoff.label || 'B', bg: '#fee2e2' });

  const submit = async () => {
    if (!senderName.trim() || !senderPhone.trim() || !recipientName.trim() || !recipientPhone.trim()) {
      toast(t('pkg.fillParties'), 'error');
      return;
    }
    if (!pickupCoords || !dropoffCoords) {
      toast(t('pkg.fillPoints'), 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.parcels.create({
        senderName: senderName.trim(),
        senderPhone: senderPhone.trim(),
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        pickup: { label: pickup.label.trim(), lat: pickupCoords.lat, lng: pickupCoords.lng },
        dropoff: { label: dropoff.label.trim(), lat: dropoffCoords.lat, lng: dropoffCoords.lng },
        description: description.trim(),
        weightKg: Number(weightKg) || 0,
        declaredValue: Number(declaredValue) || 0,
        paymentMethod
      });
      const d = res.delivery as ParcelDelivery;
      setCreated(d);
      try {
        localStorage.setItem('mabi_last_parcel', JSON.stringify({ code: d.code, phone: senderPhone.trim() }));
      } catch { /* ignore */ }
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally { setSubmitting(false); }
  };

  const reset = () => {
    setCreated(null);
    setPickup(emptyPoint);
    setDropoff(emptyPoint);
    setDescription('');
    setDeclaredValue('');
  };

  if (created) {
    return (
      <div className="max-w-md mx-auto px-4 py-10 pb-28 animate-fade-up">
        <div className="bg-white border border-leaf-100 rounded-3xl shadow-sm p-6 text-center">
          <CheckCircle2 className="w-12 h-12 text-leaf-600 mx-auto" />
          <p className="mt-2 text-2xl font-black tracking-widest text-leaf-950">{created.code}</p>
          <p className="text-sm text-slate-500">{formatDistance(created.distanceKm)} · ${Number(created.fee).toFixed(2)}</p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/90 py-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-700">📦 {t('pkg.pickupCode')}</p>
              <p className="text-3xl font-black tracking-[0.25em] text-emerald-900">{created.pickupCode}</p>
            </div>
            <div className="rounded-2xl border-2 border-red-200 bg-red-50/90 py-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-red-700">🎯 {t('pkg.dropoffCode')}</p>
              <p className="text-3xl font-black tracking-[0.25em] text-red-900">{created.dropoffCode}</p>
            </div>
          </div>

          <div className="mt-6 flex gap-2">
            <button
              onClick={() => onNavigate(`track_parcel/${created.code}?phone=${encodeURIComponent(created.senderPhone)}`)}
              className={`${primaryBtn} flex-1 !py-3 inline-flex items-center justify-center gap-2`}>
              <Route className="w-4 h-4" /> {t('pkg.track')}
            </button>
            <button onClick={reset} className={`${ghostBtn} !py-3 inline-flex items-center gap-2`}>
              <Plus className="w-4 h-4" /> {t('pkg.sendAnother')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-6 pb-28 animate-fade-up">
      <h1 className="text-2xl font-black text-leaf-950 flex items-center gap-2">
        <Package className="w-7 h-7 text-leaf-600" /> {t('pkg.title')}
        <span className="text-sm font-bold text-slate-400">· {t('pkg.subtitle')}</span>
      </h1>

      <div className="mt-4 bg-white border border-leaf-100 rounded-3xl p-4 shadow-sm space-y-4">
        <PointRow emoji="📦" placeholder={t('pkg.pickupPoint')} point={pickup} onChange={setPickup}
          onGps={() => fillGps(setPickup, pickup)} latLabel={t('pkg.lat')} lngLabel={t('pkg.lng')} />
        <PointRow emoji="🎯" placeholder={t('pkg.dropoffPoint')} point={dropoff} onChange={setDropoff}
          onGps={() => fillGps(setDropoff, dropoff)} latLabel={t('pkg.lat')} lngLabel={t('pkg.lng')} />

        {markers.length > 0 && <LiveMap markers={markers} height={240} />}

        <div className="grid grid-cols-2 gap-2">
          <input className={fieldCls} value={senderName} placeholder={t('pkg.yourName')} onChange={e => setSenderName(e.target.value)} />
          <input className={fieldCls} value={senderPhone} placeholder="+243…" inputMode="tel" onChange={e => setSenderPhone(e.target.value)} />
          <input className={fieldCls} value={recipientName} placeholder={t('pkg.recipientName')} onChange={e => setRecipientName(e.target.value)} />
          <input className={fieldCls} value={recipientPhone} placeholder="+243…" inputMode="tel" onChange={e => setRecipientPhone(e.target.value)} />
        </div>

        <div className="flex gap-2">
          <input className={`${fieldCls} flex-1`} value={description} placeholder={t('pkg.description')} onChange={e => setDescription(e.target.value)} />
          <input className={`${fieldCls} !w-24`} type="number" min={0} step="0.5" value={weightKg} title={t('pkg.weight')}
            onChange={e => setWeightKg(e.target.value)} />
          <input className={`${fieldCls} !w-28`} type="number" min={0} value={declaredValue} placeholder={t('pkg.declaredValue')}
            onChange={e => setDeclaredValue(e.target.value)} />
        </div>

        <select className={fieldCls} value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
          {PAYMENTS.map(pm => <option key={pm} value={pm}>{pm}</option>)}
        </select>

        <p className="text-center font-black text-leaf-950 text-lg">
          📍 {formatDistance(distanceKm)} · 💵 ${fee.toFixed(2)}
        </p>

        <button onClick={() => void submit()} disabled={submitting} className={`${primaryBtn} w-full !py-4 text-lg`}>
          {t('pkg.create')}
        </button>
      </div>
    </div>
  );
};
