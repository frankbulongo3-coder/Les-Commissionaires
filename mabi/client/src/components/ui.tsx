import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  Leaf, ShieldCheck, X, CheckCircle2, AlertCircle, Carrot, Apple, Wheat,
  Milk, Drumstick, Droplets, CupSoda, Sparkles
} from 'lucide-react';
import { fmt, type Food } from '../lib/api';
import { useLang } from '../i18n';

// ---- Toast ---------------------------------------------------------------
interface Toast { id: number; message: string; kind: 'success' | 'error' }
const ToastCtx = createContext<(message: string, kind?: 'success' | 'error') => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, kind: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t.slice(-3), { id, message, kind }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-[90] flex flex-col items-center gap-2 w-[92%] max-w-md pointer-events-none px-2">
        {toasts.map(t => (
          <div key={t.id} className={`animate-toast pointer-events-auto flex items-start gap-2.5 text-white text-sm font-semibold rounded-2xl px-4 py-3 shadow-xl w-full ${t.kind === 'success' ? 'bg-leaf-700' : 'bg-red-600'}`}>
            {t.kind === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
            <span className="leading-snug">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
};

// ---- Modal ---------------------------------------------------------------
export const Modal: React.FC<{
  open: boolean; onClose: () => void; title: string; subtitle?: string;
  children: React.ReactNode; wide?: boolean;
}> = ({ open, onClose, title, subtitle, children, wide }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-leaf-950/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className={`animate-pop relative bg-white w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl`}>
        <div className="sticky top-0 bg-white/95 backdrop-blur px-5 sm:px-6 pt-5 pb-3 flex items-start justify-between gap-3 border-b border-leaf-100 z-10">
          <div>
            <h3 className="text-lg font-extrabold text-leaf-950 leading-tight">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="p-2 -mr-2 rounded-full hover:bg-leaf-50/90 text-slate-500 hover:text-leaf-800 transition">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-5 sm:px-6 py-4">{children}</div>
      </div>
    </div>
  );
};

// ---- Badges ----------------------------------------------------------------
export const OrganicBadge: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide bg-leaf-600 text-white px-2 py-0.5 rounded-full ${className}`}>
    <Leaf className="w-3 h-3" /> Organic
  </span>
);

export const VerifiedBadge: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide bg-emerald-50/90 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full ${className}`}>
    <ShieldCheck className="w-3 h-3" /> Verified
  </span>
);

// ---- Category icon ---------------------------------------------------------
export function CategoryIcon({ category, className = 'w-6 h-6' }: { category: string; className?: string }) {
  const c = (category || '').toLowerCase();
  if (c.includes('fruit')) return <Apple className={className} />;
  if (c.includes('grain') || c.includes('cereal')) return <Wheat className={className} />;
  if (c.includes('dairy') || c.includes('egg')) return <Milk className={className} />;
  if (c.includes('protein')) return <Drumstick className={className} />;
  if (c.includes('drink') || c.includes('beverage')) return <CupSoda className={className} />;
  if (c.includes('fat')) return <Droplets className={className} />;
  if (c.includes('legume') || c.includes('nut')) return <Sparkles className={className} />;
  return <Carrot className={className} />;
}

const CATEGORY_TINTS: Record<string, string> = {
  Vegetables: 'bg-green-50 text-green-700',
  Fruits: 'bg-rose-50 text-rose-600',
  'Grains & Cereals': 'bg-amber-50/90 text-amber-600',
  'Legumes & Nuts': 'bg-orange-50/90 text-orange-600',
  'Dairy & Eggs': 'bg-sky-50/90 text-sky-600',
  Proteins: 'bg-red-50/90 text-red-500',
  'Healthy Fats': 'bg-yellow-50 text-yellow-600',
  Drinks: 'bg-teal-50 text-teal-600'
};
export const categoryTint = (c: string) => CATEGORY_TINTS[c] || 'bg-leaf-50/90 text-leaf-700';

// ---- Food card -------------------------------------------------------------
export const FoodCard: React.FC<{
  food: Food;
  onOpen: (food: Food) => void;
  onToggleFavorite?: (food: Food) => void;
  right?: React.ReactNode;
}> = ({ food, onOpen, onToggleFavorite, right }) => {
  const { t } = useLang();
  return (
  <div
    onClick={() => onOpen(food)}
    className="group bg-white border border-leaf-100 hover:border-leaf-300 rounded-2xl p-4 cursor-pointer transition hover:shadow-md hover:-translate-y-0.5"
  >
    <div className="flex items-start gap-3">
      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${categoryTint(food.category)}`}>
        <CategoryIcon category={food.category} className="w-6 h-6" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h4 className="font-bold text-leaf-950 text-sm leading-snug group-hover:text-leaf-700 line-clamp-2">{food.name}</h4>
          {onToggleFavorite && (
            <button
              onClick={e => { e.stopPropagation(); onToggleFavorite(food); }}
              aria-label={food.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              className={`shrink-0 text-lg leading-none transition ${food.isFavorite ? 'text-rose-500' : 'text-slate-300 hover:text-rose-400'}`}
            >
              ♥
            </button>
          )}
        </div>
        <p className="text-[11px] text-slate-400 mt-0.5">{food.category} · {t('home.per100g')}</p>
        <div className="flex flex-wrap gap-1 mt-2">
          {food.verified && <VerifiedBadge />}
          {food.isOrganic && <OrganicBadge />}
        </div>
      </div>
    </div>
    <div className="mt-3 pt-3 border-t border-leaf-50 flex items-center justify-between gap-2">
      <div className="flex items-baseline gap-1">
        <span className="text-xl font-extrabold text-leaf-950">{fmt(food.nutrients.calories)}</span>
        <span className="text-[11px] font-semibold text-slate-400">kcal</span>
      </div>
      <div className="flex gap-3 text-[11px] font-semibold text-slate-500">
        <span>P <b className="text-slate-700">{fmt(food.nutrients.protein, 1)}g</b></span>
        <span>C <b className="text-slate-700">{fmt(food.nutrients.carbs, 1)}g</b></span>
        <span>F <b className="text-slate-700">{fmt(food.nutrients.fat, 1)}g</b></span>
      </div>
      {right}
    </div>
  </div>
  );
};

// ---- Progress bars & ring ---------------------------------------------------
export const ProgressBar: React.FC<{ value: number; max: number; className?: string; barClassName?: string }> = ({
  value, max, className, barClassName = 'bg-leaf-500'
}) => {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={`h-2.5 bg-leaf-100/80 rounded-full overflow-hidden ${className || ''}`}>
      <div className={`h-full rounded-full transition-all duration-500 ${barClassName}`} style={{ width: `${pct}%` }} />
    </div>
  );
};

export const CalorieRing: React.FC<{ value: number; max: number; size?: number }> = ({ value, max, size = 128 }) => {
  const { t } = useLang();
  const stroke = 10;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#e3efda" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2} cy={size / 2} r={r} stroke="url(#mabiRingGrad)" strokeWidth={stroke} fill="none"
          strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - pct)}
          style={{ transition: 'stroke-dashoffset .6s ease' }}
        />
        <defs>
          <linearGradient id="mabiRingGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8dc63f" />
            <stop offset="100%" stopColor="#157347" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className="text-[22px] leading-none font-extrabold text-leaf-950">{fmt(Math.max(0, max - value))}</span>
        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mt-1">{t('diary.kcalLeft')}</span>
      </div>
    </div>
  );
};

// ---- Misc -------------------------------------------------------------------
export const Spinner: React.FC<{ label?: string }> = ({ label }) => {
  const { t } = useLang();
  const text = label ?? t('common.loading');
  return (
  <div className="flex flex-col items-center justify-center py-16 gap-3">
    <div className="w-10 h-10 rounded-full border-[3px] border-leaf-200 border-t-leaf-600 animate-spin" />
    <p className="text-sm font-semibold text-slate-500">{text}</p>
  </div>
  );
};

export const EmptyState: React.FC<{ icon?: React.ReactNode; title: string; text?: string; children?: React.ReactNode }> = ({
  icon, title, text, children
}) => (
  <div className="bg-white border border-dashed border-leaf-200 rounded-3xl px-6 py-10 text-center">
    <div className="mx-auto w-14 h-14 rounded-2xl bg-leaf-50/90 text-leaf-600 flex items-center justify-center">
      {icon || <Leaf className="w-7 h-7" />}
    </div>
    <h3 className="mt-4 font-extrabold text-leaf-950">{title}</h3>
    {text && <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">{text}</p>}
    {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
  </div>
);

export const MacroStat: React.FC<{ label: string; value: number; target: number; unit?: string; colorClass: string }> = ({
  label, value, target, unit = 'g', colorClass
}) => (
  <div className="bg-leaf-50/90 rounded-2xl p-3">
    <div className="flex items-baseline justify-between">
      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</span>
      <span className="text-sm font-extrabold text-leaf-950">{fmt(value, 1)}<span className="text-[10px] text-slate-400 font-semibold"> / {fmt(target)}{unit}</span></span>
    </div>
    <ProgressBar value={value} max={target || 1} className="mt-2 h-2" barClassName={colorClass} />
  </div>
);

export const fieldCls = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-leaf-500/40 focus:border-leaf-500 transition';
export const labelCls = 'block text-xs font-bold uppercase tracking-wide text-slate-500 mb-1.5';
export const primaryBtn = 'inline-flex items-center justify-center gap-2 rounded-xl bg-leaf-600 hover:bg-leaf-500 active:scale-[0.98] text-white text-sm font-bold px-4 py-2.5 transition shadow-sm disabled:bg-slate-300 disabled:text-slate-600 disabled:border-slate-300 disabled:shadow-none disabled:opacity-90 disabled:cursor-not-allowed disabled:pointer-events-none';
export const ghostBtn = 'inline-flex items-center justify-center gap-2 rounded-xl border border-leaf-200 hover:border-leaf-400 hover:bg-leaf-50/90 text-leaf-800 text-sm font-bold px-4 py-2.5 transition disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-200 disabled:opacity-90 disabled:cursor-not-allowed';
