import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft, ChevronRight, Plus, Copy, Droplets, Flame, Pencil, Trash2,
  Loader2, NotebookPen, Activity, Scale, Save, X
} from 'lucide-react';
import {
  api, fmt, prettyDate, shiftDate, todayStr, MEAL_LABELS, type Food
} from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../i18n';
import {
  CalorieRing, MacroStat, ProgressBar, Modal, Spinner, useToast,
  primaryBtn, ghostBtn, fieldCls, labelCls
} from '../components/ui';
import { AddFoodModal } from '../components/AddFoodModal';
import type { NavigateFn } from '../components/Navbar';

interface DayData {
  date: string;
  entries: any[];
  totals: Record<string, number>;
  remaining: Record<string, number>;
  targets: { calories: number; protein: number; carbs: number; fat: number; fiber: number; waterMl: number };
  waterMl: number;
  waterEntries: any[];
  burned: number;
  exerciseLogs: any[];
  note: string;
  meals: { key: string; label: string; entries: any[]; totals: Record<string, number> }[];
}

export const DiaryPage: React.FC<{ onNavigate: NavigateFn; initialDate?: string }> = ({ onNavigate, initialDate }) => {
  const { user } = useAuth();
  const { t } = useLang();
  const toast = useToast();
  const [date, setDate] = useState(initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : todayStr());
  const [day, setDay] = useState<DayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [addMeal, setAddMeal] = useState('breakfast');

  const [editing, setEditing] = useState<any | null>(null);
  const [editGrams, setEditGrams] = useState(100);
  const [editMeal, setEditMeal] = useState('breakfast');
  const [editSaving, setEditSaving] = useState(false);

  const [waterAmount, setWaterAmount] = useState('250');
  const [waterBusy, setWaterBusy] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  const [catalog, setCatalog] = useState<any[]>([]);
  const [exerciseId, setExerciseId] = useState('');
  const [minutes, setMinutes] = useState('30');
  const [exerciseBusy, setExerciseBusy] = useState(false);

  const [weightKg, setWeightKg] = useState('');
  const [weightBusy, setWeightBusy] = useState(false);
  const [todayWeight, setTodayWeight] = useState<number | null>(null);

  const load = useCallback(async (d: string) => {
    setLoading(true);
    try {
      const res = await api.diary.day(d);
      setDay(res.day);
      setNoteDraft(res.day.note || '');
    } catch (e) {
      toast(e instanceof Error ? e.message : t('diary.loadError'), 'error');
    } finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { void load(date); }, [date, load]);

  useEffect(() => {
    api.exercise.catalog().then(r => {
      setCatalog(r.exercises || []);
      if (r.exercises?.length) setExerciseId(r.exercises[0].id);
    }).catch(() => {});
    api.weight.list().then(r => {
      const t = (r.entries || []).find((w: any) => w.date === todayStr());
      if (t) { setTodayWeight(t.kg); setWeightKg(String(t.kg)); }
    }).catch(() => {});
  }, []);

  const openAdd = (mealKey: string) => { setAddMeal(mealKey); setAddOpen(true); };

  const removeEntry = async (entry: any) => {
    try {
      const res = await api.diary.remove(entry.id);
      setDay(res.day);
      toast(t('diary.removedEntry', { name: entry.name }));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  const saveEdit = async () => {
    if (!editing) return;
    setEditSaving(true);
    try {
      const res = await api.diary.update(editing.id, { grams: Math.max(1, editGrams), meal: editMeal });
      setDay(res.day);
      setEditing(null);
      toast(t('diary.entryUpdated'));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
    finally { setEditSaving(false); }
  };

  const copyYesterday = async () => {
    const from = shiftDate(date, -1);
    try {
      const res = await api.diary.copyFrom({ fromDate: from, toDate: date });
      setDay(res.day);
      toast(t(res.copied === 1 ? 'diary.copiedOne' : 'diary.copiedMany', { n: res.copied, date: prettyDate(from) }));
    } catch (e) { toast(e instanceof Error ? e.message : t('diary.nothingCopy'), 'error'); }
  };

  const addWater = async (ml: number) => {
    if (waterBusy) return;
    setWaterBusy(true);
    try {
      const res = await api.water.add({ date, amountMl: ml });
      setDay(d => (d ? { ...d, waterMl: res.totalMl, waterEntries: [...d.waterEntries, res.entry] } : d));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
    finally { setWaterBusy(false); }
  };

  const removeWater = async (id: string) => {
    try {
      await api.water.remove(id);
      void load(date);
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  const addExercise = async () => {
    if (!exerciseId || exerciseBusy) return;
    const mins = Number(minutes) || 0;
    if (!mins) return toast(t('diary.enterMinutes'), 'error');
    setExerciseBusy(true);
    try {
      const res = await api.exercise.add({ date, exerciseId, minutes: mins });
      setDay(d => (d ? { ...d, exerciseLogs: [...d.exerciseLogs, res.log], burned: d.burned + res.log.caloriesBurned } : d));
      toast(t('diary.exerciseLogged', { k: fmt(res.log.caloriesBurned) }));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
    finally { setExerciseBusy(false); }
  };

  const removeExercise = async (id: string) => {
    try {
      await api.exercise.remove(id);
      void load(date);
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  const saveNote = async () => {
    setNoteBusy(true);
    try {
      await api.diary.note({ date, note: noteDraft });
      toast(t('diary.noteSaved'));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
    finally { setNoteBusy(false); }
  };

  const saveWeight = async () => {
    const kg = Number(weightKg) || 0;
    if (!(kg >= 20 && kg <= 400)) return toast(t('diary.weightRange'), 'error');
    setWeightBusy(true);
    try {
      await api.weight.add({ date, kg });
      setTodayWeight(kg);
      toast(t('diary.weightSaved', { kg, date: prettyDate(date) }));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
    finally { setWeightBusy(false); }
  };

  const isToday = date === todayStr();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600">{t('diary.eyebrow')}</p>
          <h1 className="mt-1 text-3xl font-black text-leaf-950">
            {isToday ? t('diary.today') : prettyDate(date)}
            <span className="text-base font-bold text-slate-400 ml-2">{prettyDate(date)}</span>
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setDate(d => shiftDate(d, -1))} className="w-10 h-10 rounded-xl bg-white border border-leaf-200 flex items-center justify-center text-leaf-800 hover:border-leaf-400 active:scale-95 transition" aria-label={t('diary.prevDay')}>
            <ChevronLeft className="w-5 h-5" />
          </button>
          <input
            type="date" value={date} max={todayStr()}
            onChange={e => { if (e.target.value) setDate(e.target.value); }}
            className="rounded-xl border border-leaf-200 bg-white px-3 py-2.5 text-sm font-bold shadow-sm focus:outline-none focus:border-leaf-500"
          />
          <button onClick={() => setDate(d => shiftDate(d, 1))} disabled={isToday} className="w-10 h-10 rounded-xl bg-white border border-leaf-200 flex items-center justify-center text-leaf-800 hover:border-leaf-400 active:scale-95 transition disabled:opacity-90 disabled:cursor-not-allowed" aria-label={t('diary.nextDay')}>
            <ChevronRight className="w-5 h-5" />
          </button>
          {!isToday && (
            <button onClick={() => setDate(todayStr())} className="ml-1 text-xs font-extrabold bg-leaf-600 text-white px-3 py-2.5 rounded-xl hover:bg-leaf-500">{t('diary.today')}</button>
          )}
        </div>
      </div>

      {loading && !day ? <Spinner label={t('diary.opening')} /> : day && (
        <>
          {/* Summary */}
          <section className="mt-6 bg-white border border-leaf-100 rounded-[28px] shadow-sm p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start">
              <CalorieRing value={day.totals.calories || 0} max={day.targets.calories || 2000} />
              <div className="flex-1 w-full">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 justify-center sm:justify-start text-center sm:text-left">
                  <span className="text-2xl font-black text-leaf-950">{fmt(day.totals.calories)}</span>
                  <span className="text-sm font-semibold text-slate-400">{t('diary.eatenOf', { n: fmt(day.targets.calories) })}</span>
                  {day.burned > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-orange-600 bg-orange-50/90 border border-orange-100 rounded-full px-2.5 py-1">
                      <Flame className="w-3.5 h-3.5" /> {t('diary.burnedByExercise', { n: fmt(day.burned) })}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-4">
                  <MacroStat label={t('diary.protein')} value={day.totals.protein || 0} target={day.targets.protein || 0} colorClass="bg-leaf-500" />
                  <MacroStat label={t('diary.carbs')} value={day.totals.carbs || 0} target={day.targets.carbs || 0} colorClass="bg-amber-400" />
                  <MacroStat label={t('diary.fat')} value={day.totals.fat || 0} target={day.targets.fat || 0} colorClass="bg-rose-400" />
                  <MacroStat label={t('diary.fiber')} value={day.totals.fiber || 0} target={day.targets.fiber || 0} colorClass="bg-teal-500" />
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  <button onClick={() => openAdd('breakfast')} className={primaryBtn}><Plus className="w-4 h-4" /> {t('diary.addFood')}</button>
                  <button onClick={() => void copyYesterday()} className={ghostBtn}><Copy className="w-4 h-4" /> {t('diary.copyFrom', { date: prettyDate(shiftDate(date, -1)) })}</button>
                  <button onClick={() => onNavigate('goals')} className={ghostBtn}>{t('diary.adjustTargets')}</button>
                </div>
              </div>
            </div>
          </section>

          {/* Meals */}
          <section className="mt-5 space-y-4">
            {day.meals.map(meal => (
              <div key={meal.key} className="bg-white border border-leaf-100 rounded-[24px] shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3.5 bg-leaf-50/90 border-b border-leaf-100">
                  <h2 className="font-extrabold text-leaf-950">{t('meal.' + meal.key)}</h2>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-slate-500">
                      {fmt(meal.totals.calories)} kcal · P {fmt(meal.totals.protein, 1)}g · C {fmt(meal.totals.carbs, 1)}g · F {fmt(meal.totals.fat, 1)}g
                    </span>
                    <button onClick={() => openAdd(meal.key)} className="flex items-center gap-1 text-xs font-extrabold bg-leaf-600 hover:bg-leaf-500 text-white px-3 py-1.5 rounded-full transition active:scale-95">
                      <Plus className="w-3.5 h-3.5" /> {t('diary.add')}
                    </button>
                  </div>
                </div>
                {meal.entries.length === 0 ? (
                  <button onClick={() => openAdd(meal.key)} className="w-full px-5 py-4 text-left text-sm font-semibold text-slate-400 hover:text-leaf-700 hover:bg-leaf-50/90 transition flex items-center gap-2">
                    <NotebookPen className="w-4 h-4" /> {t('diary.emptyMeal', { meal: t('meal.' + meal.key) })}
                  </button>
                ) : (
                  <ul className="divide-y divide-leaf-50">
                    {meal.entries.map((e: any) => (
                      <li key={e.id} className="flex items-center gap-3 px-5 py-3 hover:bg-leaf-50/90 transition">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-leaf-950 truncate">{e.name}</p>
                          <p className="text-[11px] font-semibold text-slate-400">
                            {e.unitLabel || `${fmt(e.grams)} g`} · P {fmt(e.nutrients.protein, 1)}g · C {fmt(e.nutrients.carbs, 1)}g · F {fmt(e.nutrients.fat, 1)}g{e.sourceType === 'recipe' ? ` · ${t('diary.recipeTag')}` : e.sourceType === 'custom' ? ` · ${t('diary.customTag')}` : ''}
                          </p>
                        </div>
                        <span className="text-sm font-extrabold text-leaf-900 shrink-0">{fmt(e.nutrients.calories)} <span className="text-[10px] text-slate-400 font-bold">kcal</span></span>
                        <button
                          onClick={() => { setEditing(e); setEditGrams(e.grams || 100); setEditMeal(e.meal); }}
                          className="p-2 rounded-lg text-slate-400 hover:text-leaf-700 hover:bg-leaf-50/90 transition" aria-label={t('diary.editEntry')}
                        ><Pencil className="w-4 h-4" /></button>
                        <button
                          onClick={() => void removeEntry(e)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50/90 transition" aria-label={t('diary.deleteEntry')}
                        ><Trash2 className="w-4 h-4" /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>

          {/* Water + exercise + weight */}
          <section className="mt-5 grid md:grid-cols-3 gap-4">
            <div className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-5">
              <h3 className="font-extrabold text-leaf-950 flex items-center gap-2"><Droplets className="w-5 h-5 text-sky-500" /> {t('diary.water')}</h3>
              <div className="flex items-baseline gap-1.5 mt-2">
                <span className="text-2xl font-black text-leaf-950">{fmt(day.waterMl)}</span>
                <span className="text-xs font-bold text-slate-400">/ {fmt(day.targets.waterMl || 2000)} ml</span>
              </div>
              <ProgressBar value={day.waterMl} max={day.targets.waterMl || 2000} className="mt-2" barClassName="bg-sky-400" />
              <div className="flex gap-1.5 mt-3">
                {[150, 250, 500].map(ml => (
                  <button key={ml} onClick={() => void addWater(ml)} disabled={waterBusy} className="flex-1 text-xs font-extrabold border border-sky-200 text-sky-700 hover:bg-sky-50/90 rounded-xl py-2 transition active:scale-95 disabled:bg-slate-100 disabled:text-slate-500 disabled:opacity-90 disabled:cursor-not-allowed">+{ml} ml</button>
                ))}
              </div>
              <div className="flex gap-2 mt-2">
                <input type="number" min="10" max="3000" value={waterAmount} onChange={e => setWaterAmount(e.target.value)} className={`${fieldCls} flex-1 py-2`} placeholder="ml" />
                <button onClick={() => void addWater(Math.max(10, Number(waterAmount) || 0))} disabled={waterBusy} className="bg-sky-500 hover:bg-sky-400 text-white text-xs font-extrabold px-3.5 rounded-xl transition disabled:bg-slate-300 disabled:text-slate-600 disabled:opacity-90 disabled:cursor-not-allowed">{t('diary.add')}</button>
              </div>
              {day.waterEntries.length > 0 && (
                <ul className="mt-3 space-y-1 max-h-28 overflow-y-auto">
                  {day.waterEntries.map((w: any) => (
                    <li key={w.id} className="flex items-center justify-between text-xs font-semibold text-slate-500 bg-sky-50/90 rounded-lg px-2.5 py-1.5">
                      <span>{fmt(w.amountMl)} ml{w.label ? ` · ${w.label}` : ''}</span>
                      <button onClick={() => void removeWater(w.id)} className="text-slate-400 hover:text-red-500" aria-label={t('diary.removeWater')}><X className="w-3.5 h-3.5" /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-5">
              <h3 className="font-extrabold text-leaf-950 flex items-center gap-2"><Activity className="w-5 h-5 text-orange-500" /> {t('diary.exercise')}</h3>
              <p className="text-xs font-semibold text-slate-400 mt-1.5">{t('diary.burnedToday', { n: fmt(day.burned) })}</p>
              <label className={`${labelCls} mt-3`}>{t('diary.activity')}</label>
              <select value={exerciseId} onChange={e => setExerciseId(e.target.value)} className={fieldCls}>
                {catalog.map((x: any) => <option key={x.id} value={x.id}>{x.name} ({x.met} MET)</option>)}
              </select>
              <label className={`${labelCls} mt-3`}>{t('diary.minutes')}</label>
              <div className="flex gap-2">
                <input type="number" min="1" max="600" value={minutes} onChange={e => setMinutes(e.target.value)} className={`${fieldCls} flex-1`} />
                <button onClick={() => void addExercise()} disabled={exerciseBusy} className={`${primaryBtn} shrink-0`}>
                  {exerciseBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} {t('diary.log')}
                </button>
              </div>
              {day.exerciseLogs.length > 0 && (
                <ul className="mt-3 space-y-1 max-h-28 overflow-y-auto">
                  {day.exerciseLogs.map((x: any) => (
                    <li key={x.id} className="flex items-center justify-between text-xs font-semibold text-slate-500 bg-orange-50/90 rounded-lg px-2.5 py-1.5">
                      <span>{x.name} · {x.minutes} min · {fmt(x.caloriesBurned)} kcal</span>
                      <button onClick={() => void removeExercise(x.id)} className="text-slate-400 hover:text-red-500" aria-label={t('diary.removeExercise')}><X className="w-3.5 h-3.5" /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-5">
              <h3 className="font-extrabold text-leaf-950 flex items-center gap-2"><Scale className="w-5 h-5 text-leaf-600" /> {t('diary.weightToday')}</h3>
              <p className="text-xs font-semibold text-slate-400 mt-1.5">
                {todayWeight ? t('diary.loggedKg', { kg: todayWeight }) : t('diary.noWeigh')} {t('diary.trendHint')}
              </p>
              <label className={`${labelCls} mt-3`}>{t('diary.weightKg')}</label>
              <div className="flex gap-2">
                <input type="number" min="20" max="400" step="0.1" value={weightKg} onChange={e => setWeightKg(e.target.value)} placeholder="e.g. 68.4" className={`${fieldCls} flex-1`} />
                <button onClick={() => void saveWeight()} disabled={weightBusy} className={`${primaryBtn} shrink-0`}>
                  {weightBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} {t('diary.save')}
                </button>
              </div>
              <button onClick={() => onNavigate('progress')} className="mt-3 text-xs font-extrabold text-leaf-700 hover:text-leaf-600">{t('diary.viewTrend')} →</button>
              <div className="mt-4 pt-4 border-t border-leaf-50">
                <label className={labelCls}>{t('diary.noteLabel')}</label>
                <textarea value={noteDraft} onChange={e => setNoteDraft(e.target.value)} rows={2} placeholder={t('diary.notePh')} className={fieldCls} />
                <button onClick={() => void saveNote()} disabled={noteBusy} className={`${ghostBtn} w-full mt-2 py-2 text-xs`}>
                  {noteBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} {t('diary.saveNote')}
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      <AddFoodModal open={addOpen} onClose={() => setAddOpen(false)} date={date} defaultMeal={addMeal} onAdded={() => void load(date)} />

      <Modal open={!!editing} onClose={() => setEditing(null)} title={t('diary.editEntry')} subtitle={editing?.name}>
        {editing && (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t('food.amountG')}</label>
              <input type="number" min="1" value={editGrams} onChange={e => setEditGrams(Math.max(0, Number(e.target.value) || 0))} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>{t('food.meal')}</label>
              <div className="grid grid-cols-4 gap-1.5">
                {Object.entries(MEAL_LABELS).map(([k]) => (
                  <button key={k} onClick={() => setEditMeal(k)} className={`px-2 py-2 rounded-xl text-xs font-bold border transition ${editMeal === k ? 'bg-leaf-600 text-white border-leaf-600' : 'border-slate-200 text-slate-600 hover:border-leaf-400'}`}>{t('meal.' + k)}</button>
                ))}
              </div>
            </div>
            <button onClick={() => void saveEdit()} disabled={editSaving || !editGrams} className={`${primaryBtn} w-full py-3`}>
              {editSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} {t('diary.saveChanges')}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
};
