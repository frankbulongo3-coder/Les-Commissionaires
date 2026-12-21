import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft, ChevronRight, Plus, X, ShoppingBasket, Printer, Copy,
  NotebookPen, Search, Loader2, CalendarDays, Sparkles, Lock
} from 'lucide-react';
import { api, fmt, prettyDate, shiftDate, mondayOf, todayStr, MEAL_LABELS, MEALS, type Food, type Recipe } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Modal, Spinner, useToast, primaryBtn, ghostBtn, fieldCls, CategoryIcon, categoryTint } from '../components/ui';
import type { NavigateFn } from '../components/Navbar';
import { useLang } from '../i18n';

interface PlannerItem {
  id: string; date: string; meal: string; refType: 'food' | 'recipe'; refId: string;
  name: string; grams: number; nutrients: Record<string, number>;
}

export const PlannerPage: React.FC<{ onNavigate: NavigateFn; initialRecipe?: string }> = ({ onNavigate, initialRecipe }) => {
  const { user } = useAuth();
  const { t, locale } = useLang();
  const toast = useToast();
  const isPlus = user?.plan === 'plus';

  const [weekStart, setWeekStart] = useState(() => mondayOf(todayStr()));
  const [items, setItems] = useState<PlannerItem[]>([]);
  const [grocery, setGrocery] = useState<{ foodId: string; foodName: string; grams: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerDate, setPickerDate] = useState(todayStr());
  const [pickerMeal, setPickerMeal] = useState<string>('lunch');
  const [pickerTab, setPickerTab] = useState<'food' | 'recipe'>('food');
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerFoods, setPickerFoods] = useState<Food[]>([]);
  const [pickerRecipes, setPickerRecipes] = useState<Recipe[]>([]);
  const [pickerBusy, setPickerBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [planRes, groRes] = await Promise.all([
        api.planner.week(weekStart),
        api.planner.grocery(weekStart)
      ]);
      setItems(planRes.items || []);
      setGrocery(groRes.grocery || []);
      const stored = localStorage.getItem(`mabi_grocery_${weekStart}`);
      setChecked(stored ? JSON.parse(stored) : {});
    } catch (e) {
      toast(e instanceof Error ? e.message : t('planner.loadError'), 'error');
    } finally { setLoading(false); }
  }, [weekStart, toast]);

  useEffect(() => { void load(); }, [load]);

  // "Plan it this week" deep-link from a recipe page
  useEffect(() => {
    if (!initialRecipe) return;
    (async () => {
      try {
        const res = await api.recipes.get(initialRecipe);
        setPickerTab('recipe');
        setPickerDate(todayStr());
        setPickerMeal('lunch');
        setPickerOpen(true);
        setPickerRecipes([res.recipe]);
        toast(t('planner.planningRecipe', { name: res.recipe.name }));
      } catch { /* planner stillusable manually */ }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRecipe]);

  useEffect(() => {
    if (!pickerOpen) return;
    const t = setTimeout(async () => {
      try {
        const [f, r] = await Promise.all([
          api.foods.list({ q: pickerQuery.trim(), limit: '30' }),
          api.recipes.list(pickerQuery.trim() ? { q: pickerQuery.trim() } : {})
        ]);
        setPickerFoods(f.foods || []);
        setPickerRecipes(r.recipes || []);
      } catch { /* keep previous */ }
    }, 220);
    return () => clearTimeout(t);
  }, [pickerQuery, pickerOpen]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => shiftDate(weekStart, i)), [weekStart]);
  const itemFor = (date: string, meal: string) => items.find(it => it.date === date && it.meal === meal);

  const openPicker = (date: string, meal: string) => {
    setPickerDate(date);
    setPickerMeal(meal);
    setPickerQuery('');
    setPickerOpen(true);
  };

  const assign = async (refType: 'food' | 'recipe', refId: string, food?: Food) => {
    setPickerBusy(true);
    try {
      const res = await api.planner.set({ date: pickerDate, meal: pickerMeal, refType, refId, grams: food?.servingGrams });
      setItems(list => [...list.filter(it => !(it.date === pickerDate && it.meal === pickerMeal)), res.item]);
      void load();
      setPickerOpen(false);
      toast(t('planner.plannedFor', { meal: t('meal.' + pickerMeal), date: prettyDate(pickerDate, locale) }));
    } catch (e) { toast(e instanceof Error ? e.message : t('planner.planError'), 'error'); }
    finally { setPickerBusy(false); }
  };

  const clearItem = async (date: string, meal: string) => {
    try {
      await api.planner.clear(date, meal);
      setItems(list => list.filter(it => !(it.date === date && it.meal === meal)));
      void load();
      toast(t('planner.cleared'));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  const logItemToDiary = async (item: PlannerItem) => {
    try {
      if (item.refType === 'recipe') {
        await api.diary.add({ date: item.date, meal: item.meal, recipeId: item.refId, servings: 1 });
      } else {
        await api.diary.add({ date: item.date, meal: item.meal, foodId: item.refId, grams: item.grams || 100 });
      }
      toast(t('planner.loggedTo', { name: item.name, date: prettyDate(item.date, locale) }));
      onNavigate('diary', undefined, `date=${item.date}`);
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  const toggleChecked = (foodId: string) => {
    setChecked(prev => {
      const next = { ...prev, [foodId]: !prev[foodId] };
      localStorage.setItem(`mabi_grocery_${weekStart}`, JSON.stringify(next));
      return next;
    });
  };

  const copyGrocery = async () => {
    const text = grocery.map(g => `${g.foodName} — ${fmt(g.grams)} g`).join('\n');
    try {
      await navigator.clipboard.writeText(`${t('planner.groceryClipboardTitle')} · ${t('planner.weekOf', { date: prettyDate(weekStart, locale) })}\n${text}`);
      toast(t('planner.copied'));
    } catch { toast(t('planner.clipboardError'), 'error'); }
  };

  const weekLabel = `${prettyDate(days[0], locale)} — ${prettyDate(days[6], locale)}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600 flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4" /> {t('planner.eyebrow')}
          </p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-black text-leaf-950">{t('planner.title')}</h1>
          <p className="mt-2 text-slate-600 max-w-2xl">
            {t('planner.text')}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setWeekStart(w => shiftDate(w, -7))} className="w-10 h-10 rounded-xl bg-white border border-leaf-200 flex items-center justify-center text-leaf-800 hover:border-leaf-400 active:scale-95 transition" aria-label={t('planner.prevWeek')}><ChevronLeft className="w-5 h-5" /></button>
          <div className="text-center px-2 min-w-[170px]">
            <p className="text-sm font-extrabold text-leaf-950">{weekLabel}</p>
            <button onClick={() => setWeekStart(mondayOf(todayStr()))} className="text-[11px] font-bold text-leaf-600 hover:text-leaf-500">{t('planner.thisWeek')}</button>
          </div>
          <button onClick={() => setWeekStart(w => shiftDate(w, 7))} className="w-10 h-10 rounded-xl bg-white border border-leaf-200 flex items-center justify-center text-leaf-800 hover:border-leaf-400 active:scale-95 transition" aria-label={t('planner.nextWeek')}><ChevronRight className="w-5 h-5" /></button>
        </div>
      </div>

      {!isPlus && (
        <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3 bg-amber-50/90 border border-amber-200 rounded-2xl px-4 py-3">
          <Lock className="w-5 h-5 text-amber-600 shrink-0" />
          <p className="text-sm font-semibold text-amber-800 flex-1">
            {t('planner.plusNote')}
          </p>
          <button onClick={() => onNavigate('home')} className="text-xs font-extrabold bg-amber-500 hover:bg-amber-400 text-white px-3.5 py-2 rounded-xl transition shrink-0">{t('planner.seePlus')}</button>
        </div>
      )}

      {loading ? <Spinner label={t('planner.loading')} /> : (
        <div className="mt-6 grid lg:grid-cols-[1fr_320px] gap-5 items-start">
          <div className="grid sm:grid-cols-2 xl:grid-cols-7 gap-3">
            {days.map(date => {
              const isToday = date === todayStr();
              return (
                <div key={date} className={`bg-white border rounded-[20px] p-3 shadow-sm ${isToday ? 'border-leaf-500 ring-1 ring-leaf-500/30' : 'border-leaf-100'}`}>
                  <div className="text-center pb-2.5 border-b border-leaf-50">
                    <p className={`text-[11px] font-extrabold uppercase tracking-wide ${isToday ? 'text-leaf-600' : 'text-slate-400'}`}>
                      {new Date(date + 'T12:00:00').toLocaleDateString(locale, { weekday: 'short' })}{isToday ? ` · ${t('diary.today').toLowerCase()}` : ''}
                    </p>
                    <p className="text-lg font-black text-leaf-950 leading-tight">{new Date(date + 'T12:00:00').getDate()}</p>
                    <p className="text-[10px] font-bold text-slate-400">{new Date(date + 'T12:00:00').toLocaleDateString(locale, { month: 'short' })}</p>
                  </div>
                  <div className="space-y-2 mt-2.5">
                    {MEALS.map(meal => {
                      const item = itemFor(date, meal);
                      return item ? (
                        <div key={meal} className="bg-leaf-50/90 border border-leaf-100 rounded-xl p-2.5 group">
                          <p className="text-[9px] font-extrabold uppercase tracking-wide text-leaf-600">{t('meal.' + meal)}</p>
                          <p className="text-xs font-bold text-leaf-950 leading-snug mt-0.5 line-clamp-2">{item.name}</p>
                          <p className="text-[10px] font-semibold text-slate-400 mt-0.5">{fmt(item.nutrients?.calories)} kcal · {item.refType === 'recipe' ? t('planner.oneServing') : `${fmt(item.grams)} g`}</p>
                          <div className="flex gap-1 mt-2">
                            <button onClick={() => void logItemToDiary(item)} className="flex-1 inline-flex items-center justify-center gap-1 text-[10px] font-extrabold bg-leaf-600 text-white rounded-lg py-1.5 hover:bg-leaf-500 transition" title={t('planner.logTitle')}>
                              <NotebookPen className="w-3 h-3" /> {t('diary.log')}
                            </button>
                            <button onClick={() => openPicker(date, meal)} className="px-2 rounded-lg border border-leaf-200 text-leaf-700 hover:bg-white transition" title={t('planner.changeTitle')}><Plus className="w-3.5 h-3.5" /></button>
                            <button onClick={() => void clearItem(date, meal)} className="px-2 rounded-lg border border-red-100 text-red-400 hover:bg-red-50/90 transition" title={t('planner.clearTitle')}><X className="w-3.5 h-3.5" /></button>
                          </div>
                        </div>
                      ) : (
                        <button key={meal} onClick={() => openPicker(date, meal)} className="w-full text-left border border-dashed border-leaf-200 hover:border-leaf-400 hover:bg-leaf-50/90 rounded-xl px-2.5 py-2 transition group">
                          <span className="block text-[9px] font-extrabold uppercase tracking-wide text-slate-400 group-hover:text-leaf-600">{t('meal.' + meal)}</span>
                          <span className="flex items-center gap-1 text-[11px] font-bold text-slate-400 group-hover:text-leaf-700 mt-0.5"><Plus className="w-3 h-3" /> {t('planner.planMeal')}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Grocery list */}
          <aside className="bg-leaf-950 text-white rounded-[24px] p-5 shadow-xl lg:sticky lg:top-24">
            <h2 className="font-extrabold flex items-center gap-2"><ShoppingBasket className="w-5 h-5 text-lime-300" /> {t('planner.groceryTitle')}</h2>
            <p className="text-xs text-leaf-100/70 mt-1">{items.length === 1 ? t('planner.grocerySub1', { n: items.length }) : t('planner.grocerySub', { n: items.length })}</p>
            {grocery.length === 0 ? (
              <p className="mt-4 text-sm text-white/60 leading-relaxed">{t('planner.groceryEmpty')}</p>
            ) : (
              <>
                <ul className="mt-4 space-y-1.5 max-h-[46vh] overflow-y-auto pr-1">
                  {grocery.map(g => (
                    <li key={g.foodId}>
                      <label className="flex items-center gap-2.5 bg-white/15 hover:bg-white/25 border border-white/25 rounded-xl px-3 py-2 cursor-pointer transition">
                        <input type="checkbox" checked={!!checked[g.foodId]} onChange={() => toggleChecked(g.foodId)} className="w-4.5 h-4.5 w-5 h-5 rounded accent-lime-400 shrink-0" />
                        <span className={`flex-1 text-sm font-semibold truncate ${checked[g.foodId] ? 'line-through text-white/40' : ''}`}>{g.foodName}</span>
                        <span className="text-xs font-extrabold text-lime-300 shrink-0">{fmt(g.grams)} g</span>
                      </label>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2 mt-4">
                  <button onClick={copyGrocery} className="flex-1 inline-flex items-center justify-center gap-1.5 bg-white/15 hover:bg-white/25 text-xs font-extrabold py-2.5 rounded-xl transition"><Copy className="w-3.5 h-3.5" /> {t('planner.copyList')}</button>
                  <button onClick={() => window.print()} className="flex-1 inline-flex items-center justify-center gap-1.5 bg-lime-400 hover:bg-lime-300 text-leaf-950 text-xs font-extrabold py-2.5 rounded-xl transition"><Printer className="w-3.5 h-3.5" /> {t('planner.print')}</button>
                </div>
              </>
            )}
            <p className="mt-4 flex items-center gap-1.5 text-[11px] font-semibold text-white/50"><Sparkles className="w-3.5 h-3.5" /> {t('planner.groceryNote')}</p>
          </aside>
        </div>
      )}

      {/* Picker modal */}
      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title={t('planner.planMeal')} subtitle={`${t('meal.' + pickerMeal)} · ${prettyDate(pickerDate, locale)}`} wide>
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">{t('food.meal')}</label>
            <div className="grid grid-cols-4 gap-1.5">
              {Object.entries(MEAL_LABELS).map(([k]) => (
                <button key={k} onClick={() => setPickerMeal(k)} className={`px-2 py-2 rounded-xl text-xs font-bold border transition ${pickerMeal === k ? 'bg-leaf-600 text-white border-leaf-600' : 'border-slate-200 text-slate-600 hover:border-leaf-400'}`}>{t('meal.' + k)}</button>
              ))}
            </div>
          </div>
          <div className="flex gap-1.5">
            {([['food', t('planner.tabFood')], ['recipe', t('planner.tabRecipe')]] as const).map(([k, label]) => (
              <button key={k} onClick={() => setPickerTab(k)} className={`px-4 py-2 rounded-full text-xs font-bold border transition ${pickerTab === k ? 'bg-leaf-950 text-white border-leaf-950' : 'border-leaf-200 text-leaf-800 hover:border-leaf-400'}`}>{label}</button>
            ))}
          </div>
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={pickerQuery} onChange={e => setPickerQuery(e.target.value)} placeholder={pickerTab === 'food' ? t('planner.searchFoodsPh') : t('planner.searchRecipesPh')} className={`${fieldCls} pl-10`} />
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {pickerBusy && <p className="text-center py-4"><Loader2 className="w-5 h-5 animate-spin mx-auto text-leaf-600" /></p>}
            {!pickerBusy && pickerTab === 'food' && pickerFoods.map(f => (
              <button key={f.id} onClick={() => void assign('food', f.id, f)} className="w-full flex items-center gap-3 text-left p-3 rounded-2xl border border-leaf-100 hover:border-leaf-400 hover:bg-leaf-50/90 transition">
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${categoryTint(f.category)}`}><CategoryIcon category={f.category} className="w-5 h-5" /></span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold text-leaf-950 truncate">{f.name}</span>
                  <span className="block text-[11px] text-slate-400">{fmt(f.nutrients.calories)} kcal / 100 g · {t('planner.serving')} {f.servingGrams} g</span>
                </span>
                <Plus className="w-4 h-4 text-leaf-600 shrink-0" />
              </button>
            ))}
            {!pickerBusy && pickerTab === 'recipe' && pickerRecipes.map(r => (
              <button key={r.id} onClick={() => void assign('recipe', r.id)} className="w-full flex items-center gap-3 text-left p-3 rounded-2xl border border-leaf-100 hover:border-leaf-400 hover:bg-leaf-50/90 transition">
                <img src="buddha-bowl.jpg" alt="" className="w-10 h-10 rounded-xl object-cover shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold text-leaf-950 truncate">{r.name}</span>
                  <span className="block text-[11px] text-slate-400">{fmt(r.nutrientsPerServing?.calories)} kcal / {t('planner.servingLow')} · {r.timeMinutes} min</span>
                </span>
                <Plus className="w-4 h-4 text-leaf-600 shrink-0" />
              </button>
            ))}
            {!pickerBusy && ((pickerTab === 'food' && pickerFoods.length === 0) || (pickerTab === 'recipe' && pickerRecipes.length === 0)) && (
              <p className="text-sm text-slate-400 text-center py-6">{t('common.noMatches')}</p>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
};
