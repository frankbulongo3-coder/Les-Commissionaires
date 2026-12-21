import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MapPin, Clock, Package, Star, Search, List, Map as MapIcon, Store as StoreIcon, ShoppingBasket } from 'lucide-react';
import { api, type Store } from '../lib/api';
import { useLang } from '../i18n';
import { useToast, Spinner, EmptyState, ghostBtn, fieldCls } from '../components/ui';
import { LiveMap } from '../components/LiveMap';
import { useCart } from '../context/CartContext';
import type { NavigateFn } from '../components/Navbar';

interface GeoOption { id: string; name: string }

export const MarketPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { t } = useLang();
  const toast = useToast();
  const { count } = useCart();
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [search, setSearch] = useState('');
  const [provinces, setProvinces] = useState<GeoOption[]>([]);
  const [cities, setCities] = useState<GeoOption[]>([]);
  const [provinceId, setProvinceId] = useState('');
  const [cityName, setCityName] = useState('');

  useEffect(() => {
    api.geography.provinces()
      .then(r => setProvinces(r.provinces || []))
      .catch(() => setProvinces([]));
  }, []);

  useEffect(() => {
    if (!provinceId) { setCities([]); setCityName(''); return; }
    let alive = true;
    api.geography.cities(provinceId)
      .then(r => { if (alive) setCities(r.cities || []); })
      .catch(() => { if (alive) setCities([]); });
    return () => { alive = false; };
  }, [provinceId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      const prov = provinces.find(p => p.id === provinceId);
      if (prov) params.province = prov.name;
      if (cityName) params.city = cityName;
      if (search.trim()) params.q = search.trim();
      const r = await api.market.stores(params);
      setStores(r.stores || []);
    } catch {
      setStores([]);
      toast(t('common.tryAgain'), 'error');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provinceId, cityName, search, provinces]);

  useEffect(() => { void load(); }, [load]);

  const mapMarkers = useMemo(() =>
    stores.filter(s2 => s2.lat != null && s2.lng != null).map(s2 => ({
      id: s2.id,
      lat: s2.lat as number,
      lng: s2.lng as number,
      icon: '🏪',
      label: `${s2.name} — ${s2.city}`
    })), [stores]);

  const selectCls = fieldCls;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-leaf-950 flex items-center gap-3">
            <span className="w-12 h-12 rounded-2xl mabi-gradient-bg text-white flex items-center justify-center shadow">
              <ShoppingBasket className="w-6 h-6" />
            </span>
            {t('market.title')}
          </h1>
          <p className="mt-2 text-slate-500 max-w-2xl">{t('market.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => onNavigate('owner')} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-bold px-4 py-2.5 transition shadow-sm">
            <StoreIcon className="w-4 h-4 text-amber-400" /> {t('nav.owner')}
          </button>
          {count > 0 && (
            <button onClick={() => onNavigate('cart')} className={`${ghostBtn} relative`}>
              <ShoppingBasket className="w-4 h-4" />
              {t('market.viewCart')}
              <span className="absolute -top-2 -right-2 min-w-[22px] h-[22px] px-1 rounded-full bg-leaf-600 text-white text-[11px] font-black flex items-center justify-center">{count}</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={t('market.searchPh')}
            className={`${fieldCls} pl-10`}
          />
        </div>
        <select value={provinceId} onChange={e => { setProvinceId(e.target.value); setCityName(''); }} className={`${selectCls} md:w-56`}>
          <option value="">{t('market.allProvinces')}</option>
          {provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select value={cityName} onChange={e => setCityName(e.target.value)} disabled={!provinceId} className={`${selectCls} md:w-48 disabled:bg-slate-100 disabled:text-slate-500 disabled:opacity-90 disabled:cursor-not-allowed`}>
          <option value="">{t('market.allCities')}</option>
          {cities.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
        </select>
        <div className="flex bg-leaf-50/90 border border-leaf-200 rounded-xl p-1 self-start">
          <button onClick={() => setView('list')} className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold ${view === 'list' ? 'bg-leaf-600 text-white shadow' : 'text-leaf-800'}`}>
            <List className="w-4 h-4" /> {t('market.listView')}
          </button>
          <button onClick={() => setView('map')} className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold ${view === 'map' ? 'bg-leaf-600 text-white shadow' : 'text-leaf-800'}`}>
            <MapIcon className="w-4 h-4" /> {t('market.mapView')}
          </button>
        </div>
      </div>

      {loading ? (
        <Spinner label={t('common.loading')} />
      ) : view === 'map' ? (
        <div className="mt-6 animate-fade-up">
          <LiveMap markers={mapMarkers} height={460} />
          <div className="mt-4 flex flex-wrap gap-2">
            {stores.map(s2 => (
              <button
                key={s2.id}
                onClick={() => onNavigate('store_detail', s2.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-leaf-200 text-sm font-semibold text-leaf-900 hover:bg-leaf-50/90 transition"
              >
                🏪 {s2.name} <span className="text-slate-400">· {s2.city}</span>
              </button>
            ))}
          </div>
        </div>
      ) : stores.length === 0 ? (
        <EmptyState
          icon={<StoreIcon className="w-8 h-8" />}
          title={t('market.cartEmpty')}
          text={t('market.subtitle')}
        />
      ) : (
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {stores.map(s2 => (
            <article key={s2.id} className="bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm hover:shadow-md transition animate-fade-up">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-black text-leaf-950 leading-snug">{s2.name}</h3>
                <span className="inline-flex items-center gap-1 text-sm font-bold text-amber-600 shrink-0">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />{Number(s2.rating || 0).toFixed(1)}
                </span>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-500">
                <MapPin className="w-4 h-4 text-leaf-600 shrink-0" /> {s2.address || `${s2.city}, ${s2.province}`}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                <Clock className="w-4 h-4 text-leaf-600 shrink-0" /> {t('market.hours')}: {s2.hours}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                <Package className="w-4 h-4 text-leaf-600 shrink-0" /> {t('market.productsCount', { n: s2.productCount || 0 })}
              </p>
              <button
                onClick={() => onNavigate('store_detail', s2.id)}
                className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-leaf-600 hover:bg-leaf-500 text-white text-sm font-bold px-4 py-2.5 transition active:scale-[0.98]"
              >
                <StoreIcon className="w-4 h-4" /> {t('market.openStore')}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
