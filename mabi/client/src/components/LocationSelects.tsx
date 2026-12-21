import React, { useEffect, useState } from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../i18n';
import { labelCls } from './ui';

export interface LocationValue {
  provinceId: string;
  cityId: string;
  communeId: string;
}

interface GeoOption { id: string; name: string; capital?: string }

/**
 * Cascading DRC location selects: Province (26) → Ville (179) → Commune (1,044).
 * Changing a parent resets its children. Values are geography ids; the server
 * resolves display names.
 */
export const LocationSelects: React.FC<{
  value: LocationValue;
  onChange: (v: LocationValue) => void;
}> = ({ value, onChange }) => {
  const { t } = useLang();
  const [provinces, setProvinces] = useState<GeoOption[]>([]);
  const [cities, setCities] = useState<GeoOption[]>([]);
  const [communes, setCommunes] = useState<GeoOption[]>([]);
  const [loadingCities, setLoadingCities] = useState(false);
  const [loadingCommunes, setLoadingCommunes] = useState(false);

  useEffect(() => {
    api.geography.provinces()
      .then(r => setProvinces(r.provinces || []))
      .catch(() => setProvinces([]));
  }, []);

  useEffect(() => {
    if (!value.provinceId) { setCities([]); return; }
    let alive = true;
    setLoadingCities(true);
    api.geography.cities(value.provinceId)
      .then(r => { if (alive) setCities(r.cities || []); })
      .catch(() => { if (alive) setCities([]); })
      .finally(() => { if (alive) setLoadingCities(false); });
    return () => { alive = false; };
  }, [value.provinceId]);

  useEffect(() => {
    if (!value.cityId) { setCommunes([]); return; }
    let alive = true;
    setLoadingCommunes(true);
    api.geography.communes(value.cityId)
      .then(r => { if (alive) setCommunes(r.communes || []); })
      .catch(() => { if (alive) setCommunes([]); })
      .finally(() => { if (alive) setLoadingCommunes(false); });
    return () => { alive = false; };
  }, [value.cityId]);

  const selectCls = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-leaf-500/40 focus:border-leaf-500 transition disabled:bg-slate-50 disabled:text-slate-400';

  return (
    <div className="grid sm:grid-cols-3 gap-3">
      <div>
        <label className={labelCls}><MapPin className="w-3.5 h-3.5 inline -mt-0.5 mr-1 text-leaf-600" />{t('geo.province')}</label>
        <select
          value={value.provinceId}
          onChange={e => onChange({ provinceId: e.target.value, cityId: '', communeId: '' })}
          className={selectCls}
        >
          <option value="">{t('geo.selectProvince')}</option>
          {provinces.map(p => (
            <option key={p.id} value={p.id}>{p.name}{p.capital && p.capital !== p.name ? ` — ${p.capital}` : ''}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelCls}>{t('geo.city')}</label>
        <select
          value={value.cityId}
          disabled={!value.provinceId || loadingCities}
          onChange={e => onChange({ ...value, cityId: e.target.value, communeId: '' })}
          className={selectCls}
        >
          <option value="">
            {loadingCities ? t('common.loading') : !value.provinceId ? t('geo.selectProvinceFirst') : t('geo.selectCity')}
          </option>
          {cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {loadingCities && <Loader2 className="w-3.5 h-3.5 animate-spin text-leaf-500 mt-1" />}
      </div>
      <div>
        <label className={labelCls}>{t('geo.commune')}</label>
        <select
          value={value.communeId}
          disabled={!value.cityId || loadingCommunes}
          onChange={e => onChange({ ...value, communeId: e.target.value })}
          className={selectCls}
        >
          <option value="">
            {loadingCommunes ? t('common.loading') : !value.cityId ? t('geo.selectCityFirst') : t('geo.selectCommune')}
          </option>
          {communes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {loadingCommunes && <Loader2 className="w-3.5 h-3.5 animate-spin text-leaf-500 mt-1" />}
      </div>
      <p className="sm:col-span-3 text-[11px] text-slate-400 -mt-1">{t('geo.source')}</p>
    </div>
  );
};

export function locationSummary(loc?: { province?: string | null; city?: string | null; commune?: string | null } | null): string {
  if (!loc) return '';
  return [loc.commune, loc.city, loc.province].filter(Boolean).join(', ');
}
