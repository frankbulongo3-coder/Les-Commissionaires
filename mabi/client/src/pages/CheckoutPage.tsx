import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, MapPin, Navigation, Truck, Check } from 'lucide-react';
import { api, type Store, type StoreProduct } from '../lib/api';
import { useLang } from '../i18n';
import { useToast, Spinner, primaryBtn, ghostBtn, fieldCls, labelCls } from '../components/ui';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { coordsForCity } from '../lib/geoCoords';
import { money } from './StorePage';
import type { NavigateFn } from '../components/Navbar';

interface GeoOption { id: string; name: string }

const PAYMENT_OPTIONS: { value: string; labelKey: string; icon: string }[] = [
  { value: 'Mobile Money (M-Pesa)', labelKey: 'pay.mpesa', icon: '📱' },
  { value: 'Orange Money', labelKey: 'pay.orange', icon: '🟠' },
  { value: 'Airtel Money', labelKey: 'pay.airtel', icon: '🔴' },
  { value: 'Cash on delivery', labelKey: 'pay.cash', icon: '💵' }
];

function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const dLat = (b[0] - a[0]) * Math.PI / 180;
  const dLng = (b[1] - a[1]) * Math.PI / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const CheckoutPage: React.FC<{ storeId: string; onNavigate: NavigateFn }> = ({ storeId, onNavigate }) => {
  const { t } = useLang();
  const toast = useToast();
  const { user } = useAuth();
  const { itemsOf, clearStore, setQty } = useCart();

  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Map<string, StoreProduct>>(new Map());
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [payment, setPayment] = useState(PAYMENT_OPTIONS[0].value);
  const [gps, setGps] = useState<[number, number] | null>(null);

  const [provinces, setProvinces] = useState<GeoOption[]>([]);
  const [cities, setCities] = useState<GeoOption[]>([]);
  const [communes, setCommunes] = useState<GeoOption[]>([]);
  const [provinceId, setProvinceId] = useState('');
  const [cityId, setCityId] = useState('');
  const [communeId, setCommuneId] = useState('');

  useEffect(() => {
    let alive = true;
    api.market.store(storeId)
      .then(r => {
        if (!alive) return;
        setStore(r.store || null);
        setProducts(new Map<string, StoreProduct>((r.products || []).map((p: StoreProduct) => [p.id, p])));
      })
      .catch(() => { if (alive) setStore(null); })
      .finally(() => { if (alive) setLoading(false); });
    api.geography.provinces().then(r => { if (alive) setProvinces(r.provinces || []); }).catch(() => {});
    return () => { alive = false; };
  }, [storeId]);

  useEffect(() => {
    if (user && !name) setName(user.name || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!provinceId) { setCities([]); return; }
    let alive = true;
    api.geography.cities(provinceId)
      .then(r => { if (alive) setCities(r.cities || []); })
      .catch(() => { if (alive) setCities([]); });
    return () => { alive = false; };
  }, [provinceId]);

  useEffect(() => {
    if (!cityId) { setCommunes([]); return; }
    let alive = true;
    api.geography.communes(cityId)
      .then(r => { if (alive) setCommunes(r.communes || []); })
      .catch(() => { if (alive) setCommunes([]); });
    return () => { alive = false; };
  }, [cityId]);

  const lines = useMemo(() =>
    itemsOf(storeId)
      .map(it => ({ product: products.get(it.productId), qty: it.qty }))
      .filter((l): l is { product: StoreProduct; qty: number } => !!l.product),
  [itemsOf, storeId, products]);

  const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0);

  const provinceName = provinces.find(p => p.id === provinceId)?.name || '';
  const cityName = cities.find(c => c.id === cityId)?.name || '';
  const communeName = communes.find(c => c.id === communeId)?.name || '';

  const effectiveCoords = gps || coordsForCity(cityName);
  const distanceKm = useMemo(() => {
    if (!store || !effectiveCoords || store.lat == null || store.lng == null) return null;
    return haversineKm([store.lat, store.lng], effectiveCoords);
  }, [store, effectiveCoords]);

  const feeEstimate = subtotal >= 60 ? 0 : distanceKm == null ? 3.5 : Math.min(25, Math.max(2, 1.5 + distanceKm * 0.6));
  const totalEstimate = subtotal + feeEstimate;

  const useGps = () => {
    if (!navigator.geolocation) { toast(t('checkout.gpsDenied'), 'error'); return; }
    navigator.geolocation.getCurrentPosition(
      pos => {
        setGps([pos.coords.latitude, pos.coords.longitude]);
        toast(t('checkout.gpsShared'));
      },
      () => toast(t('checkout.gpsDenied'), 'error'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const submit = async () => {
    if (!name.trim() || !phone.trim()) { toast(t('checkout.fullName') + ' / ' + t('checkout.phone'), 'error'); return; }
    if (!lines.length) return;
    setPlacing(true);
    try {
      const r = await api.market.createOrder({
        storeId,
        items: lines.map(l => ({ productId: l.product.id, qty: l.qty })),
        customer: {
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          province: provinceName,
          city: cityName,
          commune: communeName,
          lat: gps ? gps[0] : (effectiveCoords ? effectiveCoords[0] : null),
          lng: gps ? gps[1] : (effectiveCoords ? effectiveCoords[1] : null)
        },
        paymentMethod: payment,
        note: note.trim()
      });
      const order = r.order;
      clearStore(storeId);
      toast(t('market.orderSuccess', { code: order.code }));
      onNavigate('track_order', order.code, `phone=${encodeURIComponent(phone.trim())}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally {
      setPlacing(false);
    }
  };

  if (loading) return <Spinner label={t('common.loading')} />;
  if (!store) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <button onClick={() => onNavigate('market')} className={`${ghostBtn}`}><ArrowLeft className="w-4 h-4" /> {t('market.backToMarket')}</button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      <button onClick={() => onNavigate('cart')} className="inline-flex items-center gap-1.5 text-sm font-bold text-leaf-700 hover:text-leaf-900">
        <ArrowLeft className="w-4 h-4" /> {t('market.cartTitle')}
      </button>
      <h1 className="mt-3 text-3xl font-black text-leaf-950 flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl mabi-gradient-bg text-white flex items-center justify-center shadow"><Truck className="w-6 h-6" /></span>
        {t('checkout.title')}
      </h1>
      <p className="mt-1.5 text-slate-500">{store.name} — {store.city}, {store.province}</p>

      <div className="mt-6 grid lg:grid-cols-[1fr_380px] gap-6 items-start">
        <div className="space-y-5">
          {/* Delivery info */}
          <section className="bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm">
            <h2 className="font-black text-leaf-950 flex items-center gap-2"><MapPin className="w-5 h-5 text-leaf-600" /> {t('checkout.infoTitle')}</h2>
            <div className="mt-4 grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>{t('checkout.fullName')}</label>
                <input value={name} onChange={e => setName(e.target.value)} placeholder={t('checkout.namePh')} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>{t('checkout.phone')}</label>
                <input value={phone} onChange={e => setPhone(e.target.value)} placeholder={t('checkout.phonePh')} inputMode="tel" className={fieldCls} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>{t('checkout.address')}</label>
                <input value={address} onChange={e => setAddress(e.target.value)} placeholder={t('checkout.addressPh')} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>{t('checkout.province')}</label>
                <select value={provinceId} onChange={e => { setProvinceId(e.target.value); setCityId(''); setCommuneId(''); }} className={fieldCls}>
                  <option value="">—</option>
                  {provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('checkout.city')}</label>
                <select value={cityId} onChange={e => { setCityId(e.target.value); setCommuneId(''); }} disabled={!provinceId} className={`${fieldCls} disabled:bg-slate-100 disabled:text-slate-500 disabled:opacity-90 disabled:cursor-not-allowed`}>
                  <option value="">—</option>
                  {cities.map(c => <option key={c.id} value={c.name || c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>{t('checkout.commune')}</label>
                <select value={communeId} onChange={e => setCommuneId(e.target.value)} disabled={!cityId} className={`${fieldCls} disabled:bg-slate-100 disabled:text-slate-500 disabled:opacity-90 disabled:cursor-not-allowed`}>
                  <option value="">—</option>
                  {communes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                <button type="button" onClick={useGps} className={`${ghostBtn}`}>
                  <Navigation className="w-4 h-4" /> {t('checkout.useGps')}
                </button>
                {gps && <span className="inline-flex items-center gap-1 text-sm font-bold text-leaf-700"><Check className="w-4 h-4" /> GPS {gps[0].toFixed(4)}, {gps[1].toFixed(4)}</span>}
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>{t('checkout.note')}</label>
                <input value={note} onChange={e => setNote(e.target.value)} placeholder={t('checkout.notePh')} className={fieldCls} />
              </div>
            </div>
          </section>

          {/* Payment */}
          <section className="bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm">
            <h2 className="font-black text-leaf-950">💳 {t('checkout.paymentTitle')}</h2>
            <div className="mt-4 grid sm:grid-cols-2 gap-3">
              {PAYMENT_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPayment(opt.value)}
                  className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left font-bold transition ${payment === opt.value ? 'border-leaf-600 bg-leaf-50/90 text-leaf-950' : 'border-leaf-100 bg-white text-slate-600 hover:border-leaf-300'}`}
                >
                  <span className="text-xl">{opt.icon}</span>
                  <span className="flex-1">{t(opt.labelKey)}</span>
                  {payment === opt.value && <Check className="w-5 h-5 text-leaf-600" />}
                </button>
              ))}
            </div>
            {!user && <p className="mt-3 text-xs text-slate-400">{t('checkout.loginHint')}</p>}
          </section>
        </div>

        {/* Summary */}
        <aside className="bg-white border border-leaf-100 rounded-3xl shadow-sm overflow-hidden lg:sticky lg:top-24">
          <div className="px-5 py-4 bg-leaf-50/90 border-b border-leaf-100 font-black text-leaf-950">{t('track.summary')}</div>
          <ul className="divide-y divide-leaf-50 max-h-72 overflow-y-auto">
            {lines.map(({ product, qty }) => (
              <li key={product.id} className="px-5 py-2.5 flex items-center gap-2 text-sm">
                <span className="flex-1 min-w-0">
                  <span className="font-semibold text-leaf-950 truncate block">{product.name}</span>
                  <span className="text-slate-400 text-xs">{money(product.price)} × {qty}</span>
                </span>
                <span className="font-bold text-leaf-950">{money(product.price * qty)}</span>
                <button onClick={() => setQty(storeId, product.id, 0)} className="text-slate-300 hover:text-red-500 text-xs font-bold ml-1">{t('market.remove')}</button>
              </li>
            ))}
          </ul>
          <div className="px-5 py-4 border-t border-leaf-100 space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">{t('market.subtotal')}</span><span className="font-bold">{money(subtotal)}</span></div>
            <div className="flex justify-between">
              <span className="text-slate-500">{t('market.deliveryFee')}{distanceKm != null ? ` · ${distanceKm.toFixed(1)} km` : ''}</span>
              <span className="font-bold">{feeEstimate === 0 ? t('market.freeDelivery').split('(')[0].trim() : money(feeEstimate)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-leaf-100 text-base">
              <span className="font-black text-leaf-950">{t('market.total')}</span>
              <span className="font-black text-leaf-950">{money(totalEstimate)}</span>
            </div>
            <p className="text-[11px] text-slate-400">{t('checkout.feeEstimate')}</p>
            <button onClick={() => void submit()} disabled={placing || lines.length === 0} className={`${primaryBtn} w-full mt-2 !py-3.5`}>
              {placing ? t('checkout.placing') : t('checkout.placeOrder', { total: money(totalEstimate) })}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
