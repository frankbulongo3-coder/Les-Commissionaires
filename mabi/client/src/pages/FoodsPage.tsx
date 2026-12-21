import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Barcode, Plus, Leaf, ShieldCheck, Heart, SlidersHorizontal } from 'lucide-react';
import { api, type Food } from '../lib/api';
import { useLang } from '../i18n';
import { MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FoodCard, EmptyState, Spinner, useToast, primaryBtn, ghostBtn } from '../components/ui';
import { FoodFormModal } from '../components/FoodFormModal';
import type { NavigateFn } from '../components/Navbar';

export const FoodsPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { t } = useLang();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [foods, setFoods] = useState<Food[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('name');
  const [organicOnly, setOrganicOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [favOnly, setFavOnly] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeBusy, setBarcodeBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [province, setProvince] = useState('All');
  const [provinceOptions, setProvinceOptions] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    api.geography.provinces().then(r => setProvinceOptions(r.provinces || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { limit: '300', sort };
      if (query.trim()) params.q = query.trim();
      if (category !== 'All') params.category = category;
      if (organicOnly) params.organic = 'true';
      if (verifiedOnly) params.verified = 'true';
      if (province && province !== 'All') params.province = province;
      const res = await api.foods.list(params);
      setFoods(res.foods || []);
      if (res.categories) setCategories(res.categories);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not load foods.', 'error');
    } finally { setLoading(false); }
  }, [query, category, sort, organicOnly, verifiedOnly, province, toast]);

  useEffect(() => {
    const t = setTimeout(load, query ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, query]);

  const visible = useMemo(() => (favOnly ? foods.filter(f => f.isFavorite) : foods), [foods, favOnly]);

  const toggleFavorite = async (food: Food) => {
    if (!user) { toast(t('foods.loginFavSave'), 'error'); onNavigate('login'); return; }
    try {
      const res = await api.favorites.toggle(food.id);
      setFoods(list => list.map(f => (f.id === food.id ? { ...f, isFavorite: res.isFavorite } : f)));
      toast(res.isFavorite ? t('foods.savedFav', { name: food.name }) : t('foods.removedFav', { name: food.name }));
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    }
  };

  const lookupBarcode = async () => {
    if (!barcodeInput.trim()) return;
    setBarcodeBusy(true);
    try {
      const res = await api.foods.byBarcode(barcodeInput.trim());
      onNavigate('food_detail', res.food.slug || res.food.id);
    } catch (e) {
      toast(e instanceof Error ? e.message : t('food.notFoundT'), 'error');
    } finally { setBarcodeBusy(false); }
  };

  const requireAuthForCreate = () => {
    if (!user) { toast(t('foods.loginCustom'), 'error'); onNavigate('register'); return; }
    setFormOpen(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600">{t('foods.eyebrow')}</p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-black text-leaf-950">{t('foods.title')}</h1>
          <p className="mt-2 text-slate-600 max-w-2xl">
            {t('foods.text')}
          </p>
        </div>
        <button onClick={requireAuthForCreate} className={primaryBtn}>
          <Plus className="w-4 h-4" /> {t('foods.addCustom')}
        </button>
      </div>

      {/* Barcode lookup */}
      <div className="mt-6 bg-leaf-950 text-white rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <span className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center"><Barcode className="w-6 h-6 text-lime-300" /></span>
          <div>
            <h2 className="font-extrabold leading-tight">{t('foods.barcodeT')}</h2>
            <p className="text-xs text-leaf-100/70">{t('foods.barcodeX')}</p>
          </div>
        </div>
        <div className="flex gap-2 flex-1 md:max-w-md md:ml-auto">
          <input
            value={barcodeInput}
            onChange={e => setBarcodeInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') void lookupBarcode(); }}
            placeholder={t('foods.barcodePh')}
            inputMode="numeric"
            className="flex-1 rounded-xl bg-white/15 border border-white/25 px-3.5 py-2.5 text-sm font-mono placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
          />
          <button onClick={() => void lookupBarcode()} disabled={barcodeBusy} className="bg-lime-400 hover:bg-lime-300 text-leaf-950 font-extrabold text-sm px-4 py-2.5 rounded-xl transition disabled:bg-slate-300 disabled:text-slate-600 disabled:border-slate-300 disabled:opacity-90 disabled:cursor-not-allowed">
            {barcodeBusy ? t('foods.looking') : t('foods.lookup')}
          </button>
        </div>
        <p className="text-[11px] text-leaf-100/60 md:max-w-[190px]">{t('foods.barcodeHint')}</p>
      </div>

      {/* Search + filters */}
      <div className="mt-6 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              value={query} onChange={e => setQuery(e.target.value)}
              placeholder={t('foods.searchPh')}
              className="w-full rounded-2xl border border-leaf-200 bg-white pl-11 pr-4 py-3 text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-leaf-500/40 focus:border-leaf-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
            <select value={sort} onChange={e => setSort(e.target.value)} className="rounded-xl border border-leaf-200 bg-white px-3 py-3 text-sm font-semibold shadow-sm focus:outline-none focus:border-leaf-500" aria-label={t('foods.provinceLabel')}>
              <option value="name">{t('foods.sortAZ')}</option>
              <option value="calories">{t('foods.sortCalDesc')}</option>
              <option value="calories-asc">{t('foods.sortCalAsc')}</option>
              <option value="protein">{t('foods.sortProtein')}</option>
              <option value="fiber">{t('foods.sortFiber')}</option>
              <option value="vitaminC">{t('foods.sortVitC')}</option>
              <option value="potassium">{t('foods.sortPotassium')}</option>
              <option value="calcium">{t('foods.sortCalcium')}</option>
              <option value="iron">{t('foods.sortIron')}</option>
            </select>
            <select value={province} onChange={e => setProvince(e.target.value)} className="rounded-xl border border-leaf-200 bg-white px-3 py-3 text-sm font-semibold shadow-sm focus:outline-none focus:border-leaf-500 max-w-[190px]" aria-label={t('foods.provinceLabel')}>
              <option value="All">{t('foods.provinceAll')}</option>
              {provinceOptions.map(pr => <option key={pr.id} value={pr.name}>{pr.name}</option>)}
            </select>
            {user?.location?.province && (
              <button
                onClick={() => setProvince(user.location?.province || 'All')}
                className={`flex items-center gap-1.5 px-3.5 py-3 rounded-xl text-xs font-bold border transition whitespace-nowrap ${province === user.location.province ? 'bg-leaf-600 text-white border-leaf-600' : 'bg-white border-leaf-200 text-leaf-800 hover:border-leaf-400'}`}
                title={user.location.province}
              >
                <MapPin className="w-3.5 h-3.5" /> {t('foods.nearMe')} · {user.location.province}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {['All', ...categories].map(c => (
            <button
              key={c} onClick={() => setCategory(c)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold border transition ${category === c ? 'bg-leaf-600 text-white border-leaf-600' : 'bg-white border-leaf-200 text-slate-600 hover:border-leaf-400'}`}
            >{c === 'All' ? t('foods.all') : c}</button>
          ))}
          <span className="w-px h-6 bg-leaf-200 mx-1 hidden sm:block" />
          <button onClick={() => setOrganicOnly(v => !v)} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border transition ${organicOnly ? 'bg-leaf-600 text-white border-leaf-600' : 'bg-white border-leaf-200 text-slate-600 hover:border-leaf-400'}`}>
            <Leaf className="w-3.5 h-3.5" /> {t('foods.organicOnly')}
          </button>
          <button onClick={() => setVerifiedOnly(v => !v)} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border transition ${verifiedOnly ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white border-leaf-200 text-slate-600 hover:border-leaf-400'}`}>
            <ShieldCheck className="w-3.5 h-3.5" /> {t('foods.verifiedOnly')}
          </button>
          <button onClick={() => { if (!user) { toast(t('foods.loginFav'), 'error'); onNavigate('login'); return; } setFavOnly(v => !v); }} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border transition ${favOnly ? 'bg-rose-500 text-white border-rose-500' : 'bg-white border-leaf-200 text-slate-600 hover:border-rose-300'}`}>
            <Heart className="w-3.5 h-3.5" /> {t('foods.myFavorites')}
          </button>
        </div>
      </div>

      {province !== 'All' && (
        <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-leaf-800 bg-leaf-50/90 border border-leaf-200 rounded-full px-3.5 py-2">
          <MapPin className="w-3.5 h-3.5 text-leaf-600" /> {t('foods.localPicks', { province })} — {t('foods.provinceHint')}
        </p>
      )}
      <p className="mt-5 text-xs font-bold text-slate-400 uppercase tracking-wide">
        {loading ? t('common.loading') : visible.length === 1 ? t('foods.found1') : t('foods.found', { n: visible.length })}
      </p>

      {loading ? <Spinner label={t('foods.loadingDb')} /> : visible.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={<Search className="w-7 h-7" />}
            title={favOnly ? t('foods.emptyFavTitle') : t('foods.emptyTitle')}
            text={t('foods.emptyText')}
          >
            <button onClick={() => { setQuery(''); setCategory('All'); setOrganicOnly(false); setVerifiedOnly(false); setFavOnly(false); setProvince('All'); }} className={ghostBtn}>{t('foods.clearFilters')}</button>
            <button onClick={requireAuthForCreate} className={primaryBtn}><Plus className="w-4 h-4" /> {t('foods.addCustom')}</button>
          </EmptyState>
        </div>
      ) : (
        <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map(food => (
            <FoodCard
              key={food.id}
              food={food}
              onOpen={f => onNavigate('food_detail', f.slug || f.id)}
              onToggleFavorite={toggleFavorite}
            />
          ))}
        </div>
      )}

      <FoodFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        categories={categories}
        onSaved={food => { onNavigate('food_detail', food.slug || food.id); }}
      />
    </div>
  );
};
