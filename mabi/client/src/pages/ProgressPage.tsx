import React, { useEffect, useMemo, useState } from 'react';
import {
  Flame, Scale, Target, CalendarCheck2, Download, FileJson, TrendingUp,
  TrendingDown, Minus, Lock, Droplets, NotebookPen
} from 'lucide-react';
import { api, fmt, prettyDate } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Spinner, EmptyState, useToast, primaryBtn, ghostBtn, ProgressBar } from '../components/ui';
import type { NavigateFn } from '../components/Navbar';
import { useLang, getLocaleFromStorage } from '../i18n';

type Metric = 'calories' | 'protein' | 'waterMl';

const WeightChart: React.FC<{ weights: { date: string; kg: number }[] }> = ({ weights }) => {
  if (!weights.length) return null;
  const W = 640, H = 190, PAD = { l: 38, r: 12, t: 14, b: 26 };
  const kgs = weights.map(w => w.kg);
  let min = Math.min(...kgs), max = Math.max(...kgs);
  if (min === max) { min -= 1; max += 1; }
  const padY = (max - min) * 0.18;
  min -= padY; max += padY;
  const x = (i: number) => PAD.l + (i / Math.max(1, weights.length - 1)) * (W - PAD.l - PAD.r);
  const y = (kg: number) => PAD.t + (1 - (kg - min) / (max - min)) * (H - PAD.t - PAD.b);
  const pts = weights.map((w, i) => `${x(i)},${y(w.kg)}`).join(' ');
  const labelIdx = [0, Math.floor(weights.length / 2), weights.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={getLocaleFromStorage() === 'fr-FR' ? 'Courbe de poids' : 'Weight trend chart'}>
      {[0.25, 0.5, 0.75].map(f => {
        const kg = max - f * (max - min);
        return (
          <g key={f}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(kg)} y2={y(kg)} stroke="#e3efda" strokeDasharray="3 4" />
            <text x={PAD.l - 6} y={y(kg) + 3} textAnchor="end" fontSize="10" fill="#94a3b8" fontWeight="700">{fmt(kg, 1)}</text>
          </g>
        );
      })}
      <polyline points={pts} fill="none" stroke="#3f8324" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {weights.map((w, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(w.kg)} r="4" fill="#fff" stroke="#3f8324" strokeWidth="2.5" />
          {labelIdx.includes(i) && (
            <g>
              <text x={x(i)} y={y(w.kg) - 10} textAnchor="middle" fontSize="11" fontWeight="800" fill="#23451c">{w.kg} kg</text>
              <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#94a3b8" fontWeight="600">
                {new Date(w.date + 'T12:00:00').toLocaleDateString(getLocaleFromStorage(), { day: 'numeric', month: 'short' })}
              </text>
            </g>
          )}
        </g>
      ))}
    </svg>
  );
};

const DV_AVG: { key: string; dv: number; unit: string }[] = [
  { key: 'fiber', dv: 28, unit: 'g' },
  { key: 'potassium', dv: 4700, unit: 'mg' },
  { key: 'calcium', dv: 1300, unit: 'mg' },
  { key: 'iron', dv: 18, unit: 'mg' },
  { key: 'vitaminC', dv: 90, unit: 'mg' },
  { key: 'folate', dv: 400, unit: 'mcg' },
  { key: 'magnesium', dv: 420, unit: 'mg' },
  { key: 'protein', dv: 50, unit: 'g' }
];

export const ProgressPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { t, locale } = useLang();
  const toast = useToast();
  const [days, setDays] = useState(14);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [metric, setMetric] = useState<Metric>('calories');

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await api.stats.summary(days);
        setSummary(res);
      } catch (e) { toast(e instanceof Error ? e.message : t('progress.loadError'), 'error'); }
      finally { setLoading(false); }
    })();
  }, [days, toast]);

  const isPlus = user?.plan === 'plus';

  const exportCsv = () => {
    if (!summary) return;
    if (!isPlus) { toast(t('progress.csvPlus'), 'error'); onNavigate('home'); return; }
    const rows = [['Date', 'Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Fiber (g)', 'Water (ml)', 'Weight (kg)', 'Exercise burned (kcal)', 'Logged'].join(',')];
    for (const d of summary.series) {
      rows.push([d.date, Math.round(d.calories || 0), (d.protein || 0).toFixed(1), (d.carbs || 0).toFixed(1), (d.fat || 0).toFixed(1), (d.fiber || 0).toFixed(1), d.waterMl || 0, d.weightKg ?? '', d.burned || 0, d.logged ? 'yes' : 'no'].join(','));
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mabi-progress-${days}days.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast(t('progress.csvDone'));
  };

  const exportJson = async () => {
    try {
      const res = await api.exportData();
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mabi-my-data.json';
      a.click();
      URL.revokeObjectURL(url);
      toast(t('progress.jsonDownloaded'));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  const chartMax = useMemo(() => {
    if (!summary) return 1;
    const target = metric === 'calories' ? summary.targets.calories : metric === 'protein' ? summary.targets.protein : summary.targets.waterMl;
    const peak = Math.max(...summary.series.map((d: any) => d[metric] || 0), target || 0);
    return peak * 1.1 || 1;
  }, [summary, metric]);

  const chartTarget = summary ? (metric === 'calories' ? summary.targets.calories : metric === 'protein' ? summary.targets.protein : summary.targets.waterMl) : 0;
  const metricLabel = metric === 'calories' ? 'kcal' : metric === 'protein' ? t('progress.gProtein') : t('progress.mlWater');

  if (loading && !summary) return <div className="max-w-6xl mx-auto px-4 py-10"><Spinner label={t('progress.building')} /></div>;

  if (!summary) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <EmptyState title={t('progress.unavailable')} text={t('progress.unavailableX')} />
      </div>
    );
  }

  const { series, targets, avgCalories, loggedDays, onTargetDays, streak, latestWeight, weightChange, weights, nutrientTotals } = summary;
  const hasAnyData = loggedDays > 0 || weights.length > 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600">{t('progress.eyebrow')}</p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-black text-leaf-950">{t('progress.title')}</h1>
          <p className="mt-2 text-slate-600 max-w-2xl">{t('progress.text')}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-white border border-leaf-200 rounded-xl p-0.5">
            {[7, 14, 30, 90].map(d => (
              <button key={d} onClick={() => setDays(d)} className={`px-3 py-2 rounded-lg text-xs font-extrabold transition ${days === d ? 'bg-leaf-600 text-white' : 'text-slate-500 hover:text-leaf-700'}`}>{d}d</button>
            ))}
          </div>
          <button onClick={exportCsv} className={ghostBtn}>{isPlus ? <Download className="w-4 h-4" /> : <Lock className="w-4 h-4" />} CSV</button>
          <button onClick={() => void exportJson()} className={ghostBtn}><FileJson className="w-4 h-4" /> {t('progress.jsonData')}</button>
        </div>
      </div>

      {!hasAnyData ? (
        <div className="mt-6">
          <EmptyState
            icon={<NotebookPen className="w-7 h-7" />}
            title={t('progress.emptyTitle')}
            text={t('progress.emptyText')}
          >
            <button onClick={() => onNavigate('diary')} className={primaryBtn}>{t('progress.openDiary')}</button>
          </EmptyState>
        </div>
      ) : (
        <>
          {/* Stat cards */}
          <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { icon: Flame, label: t('progress.streak'), value: `${streak}`, sub: streak === 1 ? t('progress.streakSub1') : t('progress.streakSub'), tint: 'bg-orange-50/90 text-orange-600' },
              { icon: CalendarCheck2, label: t('progress.lastDays', { n: days }), value: `${loggedDays}`, sub: onTargetDays === 1 ? t('progress.onTarget1') : t('progress.onTargetMany', { n: onTargetDays }), tint: 'bg-leaf-50/90 text-leaf-600' },
              { icon: Target, label: t('progress.avgCalories'), value: fmt(avgCalories), sub: t('progress.targetOf', { n: fmt(targets.calories) }), tint: 'bg-sky-50/90 text-sky-600' },
              {
                icon: Scale, label: t('progress.latestWeight'),
                value: latestWeight ? `${latestWeight.kg} kg` : '—',
                sub: weightChange === null ? t('progress.logTwice') : t('progress.weightOverall', { sign: weightChange > 0 ? '+' : '', n: weightChange }),
                tint: 'bg-teal-50 text-teal-600',
                trend: weightChange
              }
            ].map((c: any) => (
              <div key={c.label} className="bg-white border border-leaf-100 rounded-[22px] p-4 shadow-sm">
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${c.tint}`}><c.icon className="w-5 h-5" /></span>
                <p className="mt-2.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-400">{c.label}</p>
                <p className="text-2xl font-black text-leaf-950 leading-tight flex items-center gap-1.5">
                  {c.value}
                  {c.trend !== undefined && c.trend !== null && (
                    c.trend > 0 ? <TrendingUp className="w-4 h-4 text-orange-500" /> : c.trend < 0 ? <TrendingDown className="w-4 h-4 text-leaf-600" /> : <Minus className="w-4 h-4 text-slate-300" />
                  )}
                </p>
                <p className="text-[11px] font-semibold text-slate-400">{c.sub}</p>
              </div>
            ))}
          </div>

          {/* Daily chart */}
          <section className="mt-5 bg-white border border-leaf-100 rounded-[24px] shadow-sm p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-extrabold text-leaf-950 text-lg">{t('progress.daily', { metric: metric === 'waterMl' ? t('diary.water').toLowerCase() : metric === 'protein' ? t('diary.protein').toLowerCase() : t('progress.caloriesWord').toLowerCase() })}</h2>
                <p className="text-xs text-slate-400">{t('progress.chartHint', { n: fmt(chartTarget), unit: metricLabel })}</p>
              </div>
              <div className="flex bg-leaf-50/90 border border-leaf-100 rounded-xl p-0.5">
                {([['calories', t('progress.caloriesWord')], ['protein', t('diary.protein')], ['waterMl', t('diary.water')]] as [Metric, string][]).map(([k, label]) => (
                  <button key={k} onClick={() => setMetric(k)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${metric === k ? 'bg-leaf-600 text-white' : 'text-slate-500'}`}>
                    {k === 'waterMl' && <Droplets className="w-3.5 h-3.5" />}{label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative mt-6">
              <div className="absolute inset-x-0 border-t-2 border-dashed border-leaf-500/60" style={{ bottom: `${(chartTarget / chartMax) * 100}%` }}>
                <span className="absolute right-0 -top-5 text-[10px] font-extrabold text-leaf-600 bg-white px-1.5">{t('progress.targetWord')} {fmt(chartTarget)}</span>
              </div>
              <div className="flex items-end gap-[3px] h-44 sm:h-52">
                {series.map((d: any) => {
                  const v = d[metric] || 0;
                  const h = Math.max(v > 0 ? 4 : 1.5, (v / chartMax) * 100);
                  const isPerfect = metric === 'calories' && targets.calories && Math.abs(v - targets.calories) <= targets.calories * 0.15 && v > 0;
                  return (
                    <button
                      key={d.date}
                      onClick={() => onNavigate('diary', undefined, `date=${d.date}`)}
                      title={`${prettyDate(d.date, locale)} — ${fmt(v)} ${metricLabel}${d.logged ? '' : ` (${t('progress.nothingLogged')})`}`}
                      className="flex-1 min-w-0 flex flex-col items-center justify-end h-full group"
                    >
                      <span className="hidden sm:block text-[9px] font-bold text-slate-400 opacity-0 group-hover:opacity-100 transition mb-1">{fmt(v)}</span>
                      <span
                        className={`w-full rounded-t-md transition-all group-hover:opacity-80 ${v === 0 ? 'bg-leaf-100' : isPerfect ? 'bg-leaf-600' : metric === 'waterMl' ? 'bg-sky-400' : 'bg-leaf-400'}`}
                        style={{ height: `${h}%` }}
                      />
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-[3px] mt-1.5">
                {series.map((d: any, i: number) => (
                  <span key={d.date} className="flex-1 text-center text-[9px] font-bold text-slate-400 truncate">
                    {(i === 0 || i === series.length - 1 || series.length <= 8 || i % Math.ceil(series.length / 6) === 0)
                      ? new Date(d.date + 'T12:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'short' }) : ''}
                  </span>
                ))}
              </div>
            </div>
          </section>

          <div className="grid lg:grid-cols-2 gap-5 mt-5 items-start">
            {/* Weight chart */}
            <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-leaf-950 text-lg">{t('progress.weightTrend')}</h2>
                <span className="text-xs font-bold text-slate-400">{weights.length === 1 ? t('progress.weighIn1') : t('progress.weighIns', { n: weights.length })}</span>
              </div>
              {weights.length >= 2 ? <div className="mt-3"><WeightChart weights={weights} /></div> : weights.length === 1 ? (
                <p className="mt-3 text-sm text-slate-500">{t('progress.oneWeigh', { kg: weights[0].kg, date: prettyDate(weights[0].date, locale) })}</p>
              ) : (
                <p className="mt-3 text-sm text-slate-500">{t('progress.noWeighYet')}</p>
              )}
              <button onClick={() => onNavigate('diary')} className="mt-4 text-xs font-extrabold text-leaf-700 hover:text-leaf-600">{t('progress.logWeight')} →</button>
            </section>

            {/* Micronutrient averages */}
            <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-5 sm:p-6">
              <h2 className="font-extrabold text-leaf-950 text-lg">{t('progress.microAvg')}</h2>
              <p className="text-xs text-slate-400 mt-0.5">{t('progress.microAvgSub')}</p>
              <div className="mt-4 space-y-3">
                {DV_AVG.map(n => {
                  const avg = loggedDays ? (nutrientTotals[n.key] || 0) / loggedDays : 0;
                  const pct = Math.min(100, (avg / n.dv) * 100);
                  return (
                    <div key={n.key}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-600">{t('nut.' + n.key)}</span>
                        <span className="font-extrabold text-leaf-900">{fmt(avg, 1)} {n.unit} <span className="text-slate-400 font-bold">· {fmt(pct)}% {t('food.dv')}</span></span>
                      </div>
                      <ProgressBar value={pct} max={100} className="mt-1 h-2" />
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 text-[11px] text-slate-400">{t('progress.microTip')}</p>
            </section>
          </div>

          {/* Recent days table */}
          <section className="mt-5 bg-white border border-leaf-100 rounded-[24px] shadow-sm p-5 sm:p-6 overflow-x-auto">
            <h2 className="font-extrabold text-leaf-950 text-lg">{t('progress.recentDays')}</h2>
            <table className="w-full text-sm mt-4 min-w-[620px]">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 border-b border-leaf-100">
                  <th className="py-2 pr-3 font-extrabold">{t('progress.thDay')}</th>
                  <th className="py-2 pr-3 font-extrabold">{t('progress.caloriesWord')}</th>
                  <th className="py-2 pr-3 font-extrabold">{t('diary.protein')}</th>
                  <th className="py-2 pr-3 font-extrabold">{t('diary.water')}</th>
                  <th className="py-2 pr-3 font-extrabold">{t('profile.weightKg')}</th>
                  <th className="py-2 pr-3 font-extrabold">{t('diary.exercise')}</th>
                  <th className="py-2 font-extrabold">{t('progress.thStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {[...series].reverse().slice(0, 10).map((d: any) => (
                  <tr key={d.date} className="border-b border-leaf-50 hover:bg-leaf-50/90">
                    <td className="py-2.5 pr-3 font-bold text-leaf-950">
                      <button onClick={() => onNavigate('diary', undefined, `date=${d.date}`)} className="hover:text-leaf-600">{prettyDate(d.date, locale)}</button>
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-600">{d.logged ? `${fmt(d.calories)} kcal` : '—'}</td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-600">{d.logged ? `${fmt(d.protein, 1)} g` : '—'}</td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-600">{d.waterMl ? `${fmt(d.waterMl)} ml` : '—'}</td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-600">{d.weightKg ? `${d.weightKg} kg` : '—'}</td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-600">{d.burned ? `${fmt(d.burned)} kcal` : '—'}</td>
                    <td className="py-2.5">
                      {!d.logged ? <span className="text-[11px] font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded-full">{t('progress.noEntries')}</span>
                        : targets.calories && Math.abs(d.calories - targets.calories) <= targets.calories * 0.15
                          ? <span className="text-[11px] font-bold text-leaf-700 bg-leaf-50/90 border border-leaf-100 px-2 py-1 rounded-full">{t('progress.onTarget')}</span>
                          : <span className="text-[11px] font-bold text-amber-700 bg-amber-50/90 border border-amber-100 px-2 py-1 rounded-full">{d.calories > targets.calories ? t('progress.overTarget') : t('progress.underTarget')}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
};
