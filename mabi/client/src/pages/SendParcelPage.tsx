import React, { useMemo, useState } from 'react';
import { Crosshair, KeyRound, MapPin, Package, Route } from 'lucide-react';
import { api, type ParcelDelivery } from '../lib/api';
import { useLang } from '../i18n';
import { useToast, ghostBtn, primaryBtn, fieldCls, labelCls } from '../components/ui';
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

const PointEditor: React.FC<{
  title: string;
  emoji: string;
  gpsLabel: string;
  point: PointState;
  onChange: (p: PointState) => void;
  onGps: () => void;
  latLabel: string;
  lngLabel: string;
  labelLabel: string;
}> = ({ title, emoji, gpsLabel, point, onChange, onGps, latLabel, lngLabel, labelLabel }) => (
  <div className="rounded-2xl border border-leaf-100 p-4">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-black text-leaf-950 flex items-center gap-2">
        <span aria-hidden>{emoji}</span> {title}
      </h3>
      <button type="button" onClick={onGps} className={`${ghostBtn} !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5`}>
        <Crosshair className="w-3.5 h-3.5" /> {gpsLabel}
      </button>
    </div>
    <div className="mt-3">
      <label className={labelCls}>{labelLabel}</label>
      <input className={fieldCls} value={point.label} onChange={e => onChange({ ...point, label: e.target.value })}
        placeholder="Gombe, Kinshasa…" />
    </div>
    <div className="mt-2 grid grid-cols-2 gap-2">
      <div>
        <label className={labelCls}>{latLabel}</label>
        <input className={fieldCls} inputMode="decimal" value={point.lat}
          onChange={e => onChange({ ...point, lat: e.target.value })} placeholder="-4.315000" />
      </div>
      <div>
        <label className={labelCls}>{lngLabel}</label>
        <input className={fieldCls} inputMode="decimal" value={point.lng}
          onChange={e => onChange({ ...point, lng: e.target.value })} placeholder="15.312000" />
      </div>
    </div>
  </div>
);

/** Send a parcel from point A to point B — live GPS quote, server-priced fee. */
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
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 animate-fade-up">
        <div className="bg-white border border-leaf-100 rounded-3xl shadow-sm p-6 text-center">
          <span className="mx-auto w-14 h-14 rounded-2xl mabi-gradient-bg text-white flex items-center justify-center shadow">
            <Package className="w-7 h-7" />
          </span>
          <h1 className="mt-3 text-2xl font-black text-leaf-950">{t('pkg.createdTitle')}</h1>
          <p className="mt-1 text-3xl font-black tracking-widest text-leaf-700">{created.code}</p>
          <p className="mt-1 text-sm text-slate-500">
            {formatDistance(created.distanceKm)} · ${Number(created.fee).toFixed(2)} · {created.paymentMethod}
          </p>

          <div className="mt-5 grid sm:grid-cols-2 gap-3 text-left">
            <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-emerald-700 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" /> 📦 {t('pkg.pickupCode')}
              </p>
              <p className="mt-1 text-3xl font-black tracking-[0.3em] text-emerald-900">{created.pickupCode}</p>
            </div>
            <div className="rounded-2xl border-2 border-red-200 bg-red-50/60 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-red-700 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" /> 🎯 {t('pkg.dropoffCode')}
              </p>
              <p className="mt-1 text-3xl font-black tracking-[0.3em] text-red-900">{created.dropoffCode}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              onClick={() => onNavigate(`track_parcel/${created.code}?phone=${encodeURIComponent(created.senderPhone)}`)}
              className={`${primaryBtn} inline-flex items-center gap-2`}>
              <Route className="w-4 h-4" /> {t('pkg.track')}
            </button>
            <button onClick={reset} className={ghostBtn}>{t('pkg.sendAnother')}</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 animate-fade-up">
      <h1 className="text-3xl font-black text-leaf-950 flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl mabi-gradient-bg text-white flex items-center justify-center shadow"><Package className="w-6 h-6" /></span>
        {t('pkg.title')}
      </h1>
      <p className="mt-2 text-slate-500">{t('pkg.subtitle')}</p>

      <div className="mt-5 space-y-4">
        <PointEditor
          title={t('pkg.pickupPoint')} emoji="📦" gpsLabel={t('pkg.useGps')}
          point={pickup} onChange={setPickup} onGps={() => fillGps(setPickup, pickup)}
          labelLabel={t('pkg.label')} latLabel={t('pkg.lat')} lngLabel={t('pkg.lng')}
        />
        <PointEditor
          title={t('pkg.dropoffPoint')} emoji="🎯" gpsLabel={t('pkg.useGps')}
          point={dropoff} onChange={setDropoff} onGps={() => fillGps(setDropoff, dropoff)}
          labelLabel={t('pkg.label')} latLabel={t('pkg.lat')} lngLabel={t('pkg.lng')}
        />

        {markers.length > 0 && <LiveMap markers={markers} height={300} />}

        <div className="bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t('pkg.yourName')}</label>
              <input className={fieldCls} value={senderName} onChange={e => setSenderName(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{t('pkg.yourPhone')}</label>
              <input className={fieldCls} value={senderPhone} onChange={e => setSenderPhone(e.target.value)} placeholder="+243 810 000 000" />
            </div>
            <div>
              <label className={labelCls}>{t('pkg.recipientName')}</label>
              <input className={fieldCls} value={recipientName} onChange={e => setRecipientName(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{t('pkg.recipientPhone')}</label>
              <input className={fieldCls} value={recipientPhone} onChange={e => setRecipientPhone(e.target.value)} placeholder="+243 810 000 000" />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>{t('pkg.description')}</label>
              <input className={fieldCls} value={description} onChange={e => setDescription(e.target.value)} placeholder="Documents, téléphone, pièces…" />
            </div>
            <div>
              <label className={labelCls}>{t('pkg.weight')}</label>
              <input className={fieldCls} type="number" min={0} step="0.5" value={weightKg} onChange={e => setWeightKg(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{t('pkg.declaredValue')}</label>
              <input className={fieldCls} type="number" min={0} value={declaredValue} onChange={e => setDeclaredValue(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>{t('pkg.payment')}</label>
              <select className={fieldCls} value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                {PAYMENTS.map(pm => <option key={pm} value={pm}>{pm}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-leaf-50 border border-leaf-100 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-sm font-bold text-leaf-900">
            <MapPin className="w-4 h-4 text-leaf-600" />
            {t('pkg.distance')}: {formatDistance(distanceKm)}
          </span>
          <span className="text-sm font-black text-leaf-950">
            {t('pkg.quote')}: ${fee.toFixed(2)}
          </span>
        </div>

        <button onClick={() => void submit()} disabled={submitting} className={`${primaryBtn} w-full !py-3.5 text-base`}>
          {t('pkg.create')}
        </button>
      </div>
    </div>
  );
};
