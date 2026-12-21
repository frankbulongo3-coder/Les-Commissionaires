import React, { useEffect, useState } from 'react';
import {
  ArrowLeft, Barcode, Copy, Heart, Plus, Minus, NotebookPen, Pencil, Trash2,
  Loader2, ShieldCheck, Leaf
} from 'lucide-react';
import { api, fmt, scaleNutrients, todayStr, MEAL_LABELS, NUTRIENT_KEYS, NUTRIENT_META, type Food } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLang, nutrientLabel, mealLabel } from '../i18n';
import { MapPin } from 'lucide-react';
import {
  VerifiedBadge, OrganicBadge, CategoryIcon, categoryTint, Spinner, EmptyState,
  useToast, primaryBtn, ghostBtn, fieldCls, labelCls
} from '../components/ui';
import { AddFoodModal } from '../components/AddFoodModal';
import { FoodFormModal } from '../components/FoodFormModal';
import type { NavigateFn } from '../components/Navbar';

const DV: Record<string, number> = {
  calories: 2000, protein: 50, carbs: 275, fat: 78, fiber: 28, sugar: 50,
  sodium: 2300, potassium: 4700, calcium: 1300, iron: 18, magnesium: 420,
  phosphorus: 1250, zinc: 11, vitaminC: 90, vitaminA: 900, vitaminD: 20, vitaminB12: 2.4, folate: 400
};

const GROUPS: { titleKey: string; keys: string[] }[] = [
  { titleKey: 'food.grpMacros', keys: ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar'] },
  { titleKey: 'food.grpMinerals', keys: ['sodium', 'potassium', 'calcium', 'iron', 'magnesium', 'phosphorus', 'zinc'] },
  { titleKey: 'food.grpVitamins', keys: ['vitaminC', 'vitaminA', 'vitaminD', 'vitaminB12', 'folate'] }
];

export const FoodDetailPage: React.FC<{ foodId: string; onNavigate: NavigateFn }> = ({ foodId, onNavigate }) => {
  const { user, isAdmin } = useAuth();
  const { t, lang, locale } = useLang();
  const toast = useToast();
  const [food, setFood] = useState<Food | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [grams, setGrams] = useState(100);
  const [basis, setBasis] = useState<'100g' | 'serving'>('serving');
  const [meal, setMeal] = useState('breakfast');
  const [adding, setAdding] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [similar, setSimilar] = useState<Food[]>([]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.foods.get(foodId);
      setFood(res.food);
      setGrams(res.food.servingGrams || 100);
      api.foods.list({ category: res.food.category, limit: '6' })
        .then(r => setSimilar((r.foods || []).filter((f: Food) => f.id !== res.food.id).slice(0, 4)))
        .catch(() => setSimilar([]));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'LOAD_ERROR');
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, [foodId]);

  if (loading) return <div className="max-w-5xl mx-auto px-4 py-10"><Spinner label={t('food.loadingProfile')} /></div>;

  if (!food) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14 animate-fade-up">
        <EmptyState title={t('food.notFoundT')} text={error === 'LOAD_ERROR' ? t('food.notFoundX') : (error || t('food.notFoundX'))}>
          <button onClick={() => onNavigate('foods')} className={primaryBtn}>{t('food.backDb')}</button>
        </EmptyState>
      </div>
    );
  }

  const isMine = !!user && (food.ownerId === user.email || food.ownerId === (user as any).id);
  // ownerId is a user id; compare properly:
  const canEdit = !!user && ((food as any).ownerId === (user as any).id || isAdmin);

  const toggleFavorite = async () => {
    if (!user) { toast(t('foods.loginFavSave'), 'error'); onNavigate('login'); return; }
    try {
      const res = await api.favorites.toggle(food.id);
      setFood(f => (f ? { ...f, isFavorite: res.isFavorite } : f));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  const addDirect = async () => {
    if (!user) { setAddOpen(false); toast(t('food.loginDiary'), 'error'); onNavigate('login'); return; }
    setAdding(true);
    try {
      await api.diary.add({ date: todayStr(), meal, foodId: food.id, grams: Math.max(1, grams) });
      toast(t('food.addedToMeal', { g: fmt(grams), name: food.name, meal: mealLabel(meal, lang) }));
      onNavigate('diary', undefined, `date=${todayStr()}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally { setAdding(false); }
  };

  const deleteFood = async () => {
    if (!window.confirm(t('food.deleteConfirm', { name: food.name }))) return;
    try {
      await api.foods.remove(food.id);
      toast(t('food.deleted'));
      onNavigate('foods');
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  const servingGrams = food.servingGrams || 100;
  const preview = scaleNutrients(food.nutrients, grams || 0);
  const tableScale = basis === 'serving' ? servingGrams : 100;
  const tableNutrients = scaleNutrients(food.nutrients, tableScale);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
      <button onClick={() => onNavigate('foods')} className="flex items-center gap-1.5 text-sm font-bold text-leaf-700 hover:text-leaf-600">
        <ArrowLeft className="w-4 h-4" /> {t('food.allFoods')}
      </button>

      <div className="mt-5 grid lg:grid-cols-[1fr_380px] gap-6 items-start">
        <div>
          {/* Header */}
          <div className="bg-white border border-leaf-100 rounded-[28px] p-6 shadow-sm">
            <div className="flex items-start gap-4">
              <span className={`w-16 h-16 rounded-3xl flex items-center justify-center shrink-0 ${categoryTint(food.category)}`}>
                <CategoryIcon category={food.category} className="w-8 h-8" />
              </span>
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl sm:text-3xl font-black text-leaf-950 leading-tight">{food.name}</h1>
                <p className="text-sm text-slate-400 font-semibold mt-1">
                  {food.category} · {t('food.oneServing', { serving: food.servingName, g: servingGrams })}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 mt-3">
                  {food.verified
                    ? <VerifiedBadge />
                    : <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide bg-amber-50/90 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">{t('food.customAwaiting')}</span>}
                  {food.isOrganic && <OrganicBadge />}
                  {(food.tags || []).map(t => (
                    <span key={t} className="text-[10px] font-bold uppercase tracking-wide bg-leaf-50/90 text-leaf-700 px-2 py-0.5 rounded-full">{t}</span>
                  ))}
                </div>
                {food.description && <p className="mt-3 text-sm text-slate-600 leading-relaxed">{food.description}</p>}
                {food.regions && food.regions.length > 0 ? (
                  <div className="mt-3 flex items-start gap-2 text-xs font-semibold text-leaf-800 bg-leaf-50/90 border border-leaf-200 rounded-xl px-3 py-2.5">
                    <MapPin className="w-4 h-4 shrink-0 text-leaf-600 mt-px" />
                    <span>{t('food.availableIn', { list: food.regions.join(', ') })}</span>
                  </div>
                ) : (
                  <div className="mt-3 flex items-start gap-2 text-xs font-semibold text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
                    <MapPin className="w-4 h-4 shrink-0 text-slate-400 mt-px" />
                    <span>{t('food.availableEverywhere')}</span>
                  </div>
                )}
                {food.barcode && (
                  <div className="mt-4 inline-flex items-center gap-2 bg-leaf-50/90 border border-leaf-100 rounded-xl px-3 py-2">
                    <Barcode className="w-5 h-5 text-leaf-700" />
                    <span className="font-mono text-sm font-bold text-leaf-900">{food.barcode}</span>
                    <button
                      onClick={() => { navigator.clipboard?.writeText(food.barcode || '').catch(() => {}); toast(t('food.barcodeCopied')); }}
                      className="text-leaf-600 hover:text-leaf-800" aria-label="Copy barcode"
                    ><Copy className="w-4 h-4" /></button>
                  </div>
                )}
              </div>
              <button
                onClick={toggleFavorite} aria-label="Toggle favorite"
                className={`shrink-0 w-11 h-11 rounded-2xl border flex items-center justify-center transition active:scale-90 ${food.isFavorite ? 'bg-rose-50 border-rose-200 text-rose-500' : 'border-leaf-200 text-slate-300 hover:text-rose-400 hover:border-rose-200'}`}
              >
                <Heart className={`w-5 h-5 ${food.isFavorite ? 'fill-current' : ''}`} />
              </button>
            </div>

            {canEdit && (
              <div className="mt-5 pt-4 border-t border-leaf-50 flex flex-wrap gap-2">
                <button onClick={() => setEditOpen(true)} className={ghostBtn}><Pencil className="w-4 h-4" /> {t('food.edit')}</button>
                <button onClick={deleteFood} className="inline-flex items-center gap-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50/90 text-sm font-bold px-4 py-2.5 transition">
                  <Trash2 className="w-4 h-4" /> {t('food.delete')}
                </button>
                {isAdmin && !food.verified && <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50/90 border border-amber-100 rounded-xl px-3 py-2"><ShieldCheck className="w-4 h-4" /> {t('food.adminVerifyHint')}</span>}
              </div>
            )}
          </div>

          {/* Nutrient table */}
          <div className="mt-5 bg-white border border-leaf-100 rounded-[28px] p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-extrabold text-leaf-950 text-lg">{t('food.nutritionFacts')}</h2>
              <div className="flex bg-leaf-50/90 rounded-xl p-0.5 border border-leaf-100">
                <button onClick={() => setBasis('serving')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${basis === 'serving' ? 'bg-leaf-600 text-white' : 'text-slate-500'}`}>{t('food.perServing', { g: servingGrams })}</button>
                <button onClick={() => setBasis('100g')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${basis === '100g' ? 'bg-leaf-600 text-white' : 'text-slate-500'}`}>{t('food.per100gT')}</button>
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-1">{t('food.dvNote')}</p>

            <div className="mt-5 space-y-6">
              {GROUPS.map(group => (
                <div key={group.titleKey}>
                  <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-leaf-600">{t(group.titleKey)}</h3>
                  <div className="mt-2.5 divide-y divide-leaf-50">
                    {group.keys.map(k => {
                      const v = tableNutrients[k] || 0;
                      const dv = DV[k] ? Math.round((v / DV[k]) * 100) : 0;
                      return (
                        <div key={k} className="flex items-center gap-3 py-2">
                          <span className="w-28 sm:w-36 text-sm font-semibold text-slate-700 shrink-0">{nutrientLabel(k, lang)}</span>
                          <span className="w-20 text-sm font-extrabold text-leaf-950 shrink-0">{fmt(v, v < 10 && v % 1 !== 0 ? 1 : 0)} <span className="text-[11px] font-semibold text-slate-400">{NUTRIENT_META[k].unit}</span></span>
                          <div className="flex-1 h-2 bg-leaf-100/70 rounded-full overflow-hidden">
                            <div className="h-full bg-leaf-500 rounded-full transition-all" style={{ width: `${Math.min(100, dv)}%` }} />
                          </div>
                          <span className="w-12 text-right text-xs font-bold text-slate-400 shrink-0">{dv}% {t('food.dv')}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {similar.length > 0 && (
            <div className="mt-5">
              <h2 className="font-extrabold text-leaf-950">{t('food.moreIn', { category: food.category })}</h2>
              <div className="flex flex-wrap gap-2 mt-3">
                {similar.map(f => (
                  <button key={f.id} onClick={() => onNavigate('food_detail', f.slug || f.id)} className="bg-white border border-leaf-100 hover:border-leaf-300 rounded-2xl px-4 py-3 text-left transition hover:shadow-sm">
                    <span className="block text-sm font-bold text-leaf-950">{f.name}</span>
                    <span className="block text-[11px] text-slate-400 mt-0.5">{fmt(f.nutrients.calories)} kcal / 100 g</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Add-to-diary panel */}
        <aside className="bg-leaf-950 text-white rounded-[28px] p-6 shadow-xl lg:sticky lg:top-24">
          <h2 className="font-extrabold text-lg flex items-center gap-2"><NotebookPen className="w-5 h-5 text-lime-300" /> {t('food.addDiary')}</h2>
          <p className="text-xs text-leaf-100/70 mt-1">{t('food.today', { date: new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }) })}</p>

          <div className="mt-5">
            <label className="block text-[11px] font-bold uppercase tracking-wide text-leaf-100/60 mb-1.5">{t('food.amountG')}</label>
            <div className="flex items-center gap-2">
              <button onClick={() => setGrams(g => Math.max(1, g - 10))} className="w-10 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center hover:bg-white/25 active:scale-90 transition" aria-label="Less"><Minus className="w-4 h-4" /></button>
              <input
                type="number" min="1" value={grams}
                onChange={e => setGrams(Math.max(0, Number(e.target.value) || 0))}
                className="flex-1 min-w-0 rounded-xl bg-white/15 border border-white/25 px-3 py-2.5 text-center font-extrabold focus:outline-none focus:ring-2 focus:ring-lime-400/60"
              />
              <button onClick={() => setGrams(g => g + 10)} className="w-10 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center hover:bg-white/25 active:scale-90 transition" aria-label="More"><Plus className="w-4 h-4" /></button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {([[t('food.halfServing'), servingGrams / 2], [t('food.oneServing', { serving: food.servingName }), servingGrams], [`100 g`, 100], [`150 g`, 150], [`200 g`, 200]] as [string, number][]).map(([label, v]) => (
                <button key={label} onClick={() => setGrams(Math.round(v))} className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition ${grams === Math.round(v) ? 'bg-lime-400 text-leaf-950 border-lime-400' : 'border-white/25 bg-white/15 text-white hover:border-white/60'}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-[11px] font-bold uppercase tracking-wide text-leaf-100/60 mb-1.5">{t('food.meal')}</label>
            <div className="grid grid-cols-4 gap-1.5">
              {Object.entries(MEAL_LABELS).map(([k]) => (
                <button key={k} onClick={() => setMeal(k)} className={`px-1 py-2 rounded-xl text-[11px] font-bold border transition ${meal === k ? 'bg-lime-400 text-leaf-950 border-lime-400' : 'border-white/25 bg-white/15 text-white hover:border-white/60'}`}>
                  {mealLabel(k, lang)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 mt-5 text-center">
            {([['food.calories', preview.calories, 'kcal', 0], ['food.protein', preview.protein, 'g', 1], ['food.carbs', preview.carbs, 'g', 1], ['food.fat', preview.fat, 'g', 1]] as const).map(([labelKey, v, unit, dec]) => (
              <div key={labelKey} className="bg-white/15 rounded-2xl py-3 px-1">
                <p className="text-base font-extrabold leading-none">{fmt(v, dec)}</p>
                <p className="text-[10px] font-bold text-white/60 mt-1">{t(labelKey)} · {unit}</p>
              </div>
            ))}
          </div>

          <button onClick={() => void addDirect()} disabled={adding || !grams} className="mt-5 w-full bg-lime-400 hover:bg-lime-300 text-leaf-950 font-extrabold py-3.5 rounded-2xl transition disabled:bg-slate-300 disabled:text-slate-600 disabled:border-slate-300 disabled:opacity-90 disabled:cursor-not-allowed flex items-center justify-center gap-2">
            {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-5 h-5" />}
            {t('food.addTo', { meal: mealLabel(meal, lang) })}
          </button>
          {!user && (
            <p className="mt-3 text-[11px] text-white/60 text-center leading-relaxed">
              {t('food.loginHint')}
            </p>
          )}
          {food.isOrganic && (
            <p className="mt-4 flex items-center gap-2 text-xs font-semibold text-lime-200 bg-white/15 border border-white/25 rounded-xl px-3 py-2.5">
              <Leaf className="w-4 h-4 shrink-0" /> {t('food.organicNote')}
            </p>
          )}
        </aside>
      </div>

      <AddFoodModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        date={todayStr()}
        defaultMeal={meal}
        presetFood={food}
        onAdded={() => onNavigate('diary', undefined, `date=${todayStr()}`)}
      />
      <FoodFormModal open={editOpen} onClose={() => setEditOpen(false)} food={food} onSaved={f => setFood(f)} />
    </div>
  );
};
