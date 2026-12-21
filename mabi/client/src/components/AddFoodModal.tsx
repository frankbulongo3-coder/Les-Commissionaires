import React, { useEffect, useRef, useState } from 'react';
import { Search, Barcode, Plus, Minus, ScanLine, Loader2, Star, History, PenLine, X } from 'lucide-react';
import { api, fmt, scaleNutrients, MEAL_LABELS, type Food } from '../lib/api';
import { Modal, VerifiedBadge, OrganicBadge, CategoryIcon, categoryTint, fieldCls, labelCls, primaryBtn, useToast } from './ui';
import { useAuth } from '../context/AuthContext';

type Tab = 'search' | 'barcode' | 'recent' | 'custom';

interface Props {
  open: boolean;
  onClose: () => void;
  date: string;
  defaultMeal?: string;
  presetFood?: Food | null;
  onAdded?: () => void;
}

export const AddFoodModal: React.FC<Props> = ({ open, onClose, date, defaultMeal = 'breakfast', presetFood, onAdded }) => {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('search');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Food[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<Food | null>(null);
  const [grams, setGrams] = useState(100);
  const [meal, setMeal] = useState(defaultMeal);
  const [saving, setSaving] = useState(false);

  const [barcode, setBarcode] = useState('');
  const [barcodeFood, setBarcodeFood] = useState<Food | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [recent, setRecent] = useState<{ food: Food; lastGrams: number }[]>([]);
  const [favorites, setFavorites] = useState<Food[]>([]);

  const [custom, setCustom] = useState({ name: '', calories: '', protein: '', carbs: '', fat: '', fiber: '', sugar: '', grams: '100' });

  // Reset / preset handling when the modal opens
  useEffect(() => {
    if (!open) return;
    setMeal(defaultMeal);
    setSelected(presetFood || null);
    if (presetFood) setGrams(presetFood.servingGrams || 100);
    setBarcodeFood(null);
    setBarcode('');
    setScanError('');
    stopScan();
    if (user) {
      api.diary.recent().then(r => setRecent(r.recent || [])).catch(() => setRecent([]));
      api.favorites.list().then(r => setFavorites(r.foods || [])).catch(() => setFavorites([]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, presetFood?.id]);

  useEffect(() => () => stopScan(), []);

  // Debounced search
  useEffect(() => {
    if (!open || tab !== 'search') return;
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.foods.list(query.trim() ? { q: query.trim() } : { limit: '12' });
        setResults((res.foods || []).slice(0, 20));
      } catch { setResults([]); }
      finally { setSearching(false); }
    }, 220);
    return () => clearTimeout(t);
  }, [query, open, tab]);

  const stopScan = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setScanning(false);
  };

  const startScan = async () => {
    setScanError('');
    const Detector = (window as unknown as { BarcodeDetector?: new (opts?: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!Detector) {
      setScanError('Live camera scanning is not supported in this browser. Type the barcode digits below instead — lookup works exactly the same.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setScanning(true);
      const detector = new Detector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
      const poll = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes.length && codes[0].rawValue) {
            const code = codes[0].rawValue;
            stopScan();
            setBarcode(code);
            void lookupBarcode(code);
            return;
          }
        } catch { /* keep polling */ }
        if (streamRef.current) requestAnimationFrame(poll);
      };
      requestAnimationFrame(poll);
    } catch {
      setScanError('Camera access was denied. Type the barcode digits below instead.');
      setScanning(false);
    }
  };

  const lookupBarcode = async (code: string) => {
    if (!code.trim()) return;
    try {
      const res = await api.foods.byBarcode(code.trim());
      setBarcodeFood(res.food);
      setSelected(res.food);
      setGrams(res.food.servingGrams || 100);
      toast('Barcode matched a verified food below.');
    } catch (e) {
      setBarcodeFood(null);
      toast(e instanceof Error ? e.message : 'Barcode not found.', 'error');
    }
  };

  const pick = (food: Food) => {
    setSelected(food);
    setGrams(food.servingGrams || 100);
  };

  const addSelected = async () => {
    if (!selected || saving) return;
    setSaving(true);
    try {
      await api.diary.add({ date, meal, foodId: selected.id, grams: Math.max(1, grams) });
      toast(`Added ${selected.name} to ${MEAL_LABELS[meal] || meal}.`);
      onAdded?.();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add food.', 'error');
    } finally { setSaving(false); }
  };

  const addCustom = async () => {
    if (saving) return;
    if (!custom.name.trim()) return toast('Give your custom entry a name.', 'error');
    const per100 = {
      calories: Number(custom.calories) || 0, protein: Number(custom.protein) || 0,
      carbs: Number(custom.carbs) || 0, fat: Number(custom.fat) || 0,
      fiber: Number(custom.fiber) || 0, sugar: Number(custom.sugar) || 0
    };
    if (!per100.calories && !per100.protein && !per100.carbs && !per100.fat) {
      return toast('Enter at least the calories for this entry (per 100 g).', 'error');
    }
    setSaving(true);
    try {
      await api.diary.add({ date, meal, grams: Math.max(1, Number(custom.grams) || 100), custom: { name: custom.name.trim(), nutrients: per100 } });
      toast(`Added “${custom.name.trim()}” to ${MEAL_LABELS[meal] || meal}.`);
      onAdded?.();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add entry.', 'error');
    } finally { setSaving(false); }
  };

  const preview = selected ? scaleNutrients(selected.nutrients, grams || 0) : null;

  const foodRow = (food: Food, gramsHint?: number) => (
    <button
      key={food.id}
      onClick={() => { pick(food); if (gramsHint) setGrams(gramsHint); }}
      className={`w-full flex items-center gap-3 text-left p-3 rounded-2xl border transition ${
        selected?.id === food.id ? 'border-leaf-500 bg-leaf-50' : 'border-leaf-100 hover:border-leaf-300 hover:bg-leaf-50/60'
      }`}
    >
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${categoryTint(food.category)}`}>
        <CategoryIcon category={food.category} className="w-5 h-5" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold text-leaf-950 truncate">{food.name}</span>
        <span className="flex items-center gap-1.5 mt-0.5">
          {food.verified && <VerifiedBadge />}
          {food.isOrganic && <OrganicBadge />}
          <span className="text-[11px] text-slate-400">{fmt(food.nutrients.calories)} kcal / 100g</span>
        </span>
      </span>
      {gramsHint ? <span className="text-[11px] font-bold text-leaf-700 bg-leaf-50 px-2 py-1 rounded-full shrink-0">last: {gramsHint}g</span> : null}
    </button>
  );

  const mealSelect = (
    <div>
      <label className={labelCls}>Meal</label>
      <div className="grid grid-cols-4 gap-1.5">
        {Object.entries(MEAL_LABELS).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setMeal(k)}
            className={`px-2 py-2 rounded-xl text-xs font-bold border transition ${meal === k ? 'bg-leaf-600 text-white border-leaf-600' : 'border-slate-200 text-slate-600 hover:border-leaf-400'}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <Modal open={open} onClose={() => { stopScan(); onClose(); }} title={presetFood ? 'Add to your diary' : 'Add food to diary'} subtitle={`${MEAL_LABELS[meal] || ''} · ${date}`} wide>
      {!presetFood && (
        <div className="flex gap-1.5 mb-4 overflow-x-auto no-scrollbar">
          {([
            ['search', 'Search', Search],
            ['barcode', 'Barcode', Barcode],
            ['recent', 'Recent & saved', History],
            ['custom', 'Quick entry', PenLine]
          ] as [Tab, string, typeof Search][]).map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => { setTab(key); stopScan(); }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition ${
                tab === key ? 'bg-leaf-600 text-white border-leaf-600' : 'border-leaf-200 text-leaf-800 hover:border-leaf-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
      )}

      {tab === 'search' && !presetFood && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400 w-5 h-5" />
            <input
              autoFocus value={query} onChange={e => setQuery(e.target.value)}
              placeholder="Search the verified database — try “avocado”, “beans”, “mango”…"
              className={`${fieldCls} pl-11`}
            />
            {searching && <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-leaf-600" />}
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {results.map(f => foodRow(f))}
            {!searching && results.length === 0 && (
              <p className="text-sm text-slate-500 text-center py-6">No matches yet. Try another word, scan a barcode, or use Quick entry.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'barcode' && !presetFood && (
        <div className="space-y-3">
          <p className="text-sm text-slate-500">Scan the barcode with your camera, or type the digits printed under it. Mabi looks the food up in the verified database instantly.</p>
          {scanning ? (
            <div className="relative rounded-2xl overflow-hidden bg-black aspect-video">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              <button onClick={stopScan} className="absolute top-3 right-3 bg-black/60 text-white rounded-full p-2" aria-label="Stop scanning"><X className="w-4 h-4" /></button>
              <div className="absolute inset-x-8 top-1/2 h-10 -translate-y-1/2 border-2 border-leaf-400 rounded-xl pointer-events-none" />
              <p className="absolute bottom-3 inset-x-0 text-center text-white text-xs font-bold">Point at a barcode…</p>
            </div>
          ) : null}
          {scanError && <p className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">{scanError}</p>}
          <div className="flex gap-2">
            <input
              value={barcode} onChange={e => setBarcode(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') void lookupBarcode(barcode); }}
              placeholder="e.g. 6291041500001"
              inputMode="numeric"
              className={`${fieldCls} flex-1 font-mono`}
            />
            <button onClick={() => void lookupBarcode(barcode)} className={primaryBtn}><Search className="w-4 h-4" /> Look up</button>
          </div>
          {!scanning && (
            <button onClick={() => void startScan()} className="w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-leaf-300 text-leaf-800 font-bold text-sm py-3 hover:bg-leaf-50 transition">
              <ScanLine className="w-5 h-5" /> Scan barcode with camera
            </button>
          )}
          {barcodeFood && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-leaf-700">Matched food</p>
              {foodRow(barcodeFood)}
            </div>
          )}
          <p className="text-[11px] text-slate-400">Tip for testing: try the seeded Mabi barcodes, e.g. <b className="font-mono text-slate-500">6291041500001</b> (avocado) or <b className="font-mono text-slate-500">6291041500049</b> (quinoa).</p>
        </div>
      )}

      {tab === 'recent' && !presetFood && (
        <div className="space-y-5 max-h-[50vh] overflow-y-auto pr-1">
          <div>
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 mb-2"><History className="w-4 h-4 text-leaf-600" /> Recently logged</h4>
            {recent.length ? <div className="space-y-2">{recent.map(r => foodRow(r.food, r.lastGrams))}</div>
              : <p className="text-sm text-slate-500">Nothing logged yet — foods you add will appear here for one-tap re-adding.</p>}
          </div>
          <div>
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 mb-2"><Star className="w-4 h-4 text-rose-500" /> Favorites</h4>
            {favorites.length ? <div className="space-y-2">{favorites.map(f => foodRow(f))}</div>
              : <p className="text-sm text-slate-500">Tap the ♥ on any food to save it here.</p>}
          </div>
        </div>
      )}

      {tab === 'custom' && !presetFood && (
        <div className="space-y-3">
          <p className="text-sm text-slate-500">Log a food that isn't in the database yet. Values are <b>per 100 g</b>; we'll scale them to your portion.</p>
          <div>
            <label className={labelCls}>What did you eat?</label>
            <input value={custom.name} onChange={e => setCustom(c => ({ ...c, name: e.target.value }))} placeholder="e.g. Grandma's vegetable soup" className={fieldCls} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {([['calories', 'Calories (kcal)'], ['protein', 'Protein (g)'], ['carbs', 'Carbs (g)'], ['fat', 'Fat (g)'], ['fiber', 'Fiber (g)'], ['sugar', 'Sugar (g)']] as const).map(([key, label]) => (
              <div key={key}>
                <label className={labelCls}>{label}</label>
                <input type="number" min="0" step="any" value={custom[key]} onChange={e => setCustom(c => ({ ...c, [key]: e.target.value }))} placeholder="0" className={fieldCls} />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 items-end">
            <div>
              <label className={labelCls}>Portion (g)</label>
              <input type="number" min="1" value={custom.grams} onChange={e => setCustom(c => ({ ...c, grams: e.target.value }))} className={fieldCls} />
            </div>
            {mealSelect}
          </div>
          <button onClick={() => void addCustom()} disabled={saving} className={`${primaryBtn} w-full py-3`}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Add to {MEAL_LABELS[meal]}
          </button>
        </div>
      )}

      {/* Quantity + confirm for a chosen food */}
      {selected && (
        <div className="mt-4 border-t border-leaf-100 pt-4 space-y-3">
          <div className="flex items-center gap-3">
            <span className={`w-11 h-11 rounded-xl flex items-center justify-center ${categoryTint(selected.category)}`}>
              <CategoryIcon category={selected.category} className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <p className="font-extrabold text-leaf-950 truncate">{selected.name}</p>
              <p className="text-xs text-slate-400">1 serving ({selected.servingName}) = {selected.servingGrams} g · {fmt(selected.nutrients.calories)} kcal/100g</p>
            </div>
          </div>

          <div>
            <label className={labelCls}>How much did you eat?</label>
            <div className="flex items-center gap-2">
              <button onClick={() => setGrams(g => Math.max(1, (g || 0) - 10))} className="w-10 h-11 rounded-xl border border-slate-200 flex items-center justify-center hover:border-leaf-400 text-slate-600" aria-label="Less"><Minus className="w-4 h-4" /></button>
              <input type="number" min="1" value={grams} onChange={e => setGrams(Math.max(0, Number(e.target.value) || 0))} className={`${fieldCls} text-center font-bold`} />
              <button onClick={() => setGrams(g => (g || 0) + 10)} className="w-10 h-11 rounded-xl border border-slate-200 flex items-center justify-center hover:border-leaf-400 text-slate-600" aria-label="More"><Plus className="w-4 h-4" /></button>
              <span className="text-sm font-bold text-slate-400">grams</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {[['¼ serving', (selected.servingGrams || 100) / 4], ['½ serving', (selected.servingGrams || 100) / 2], ['1 serving', selected.servingGrams || 100], ['100 g', 100], ['200 g', 200]].map(([label, v]) => (
                <button key={label as string} onClick={() => setGrams(Math.round(v as number))} className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition ${grams === Math.round(v as number) ? 'bg-leaf-600 text-white border-leaf-600' : 'border-leaf-200 text-leaf-800 hover:border-leaf-400'}`}>
                  {label as string}
                </button>
              ))}
            </div>
          </div>

          {mealSelect}

          {preview && (
            <div className="grid grid-cols-4 gap-2 text-center">
              {([['Calories', preview.calories, 'kcal'], ['Protein', preview.protein, 'g'], ['Carbs', preview.carbs, 'g'], ['Fat', preview.fat, 'g']] as const).map(([label, v, unit]) => (
                <div key={label} className="bg-leaf-50 rounded-xl py-2.5 px-1">
                  <p className="text-base font-extrabold text-leaf-950 leading-none">{fmt(v, label === 'Calories' ? 0 : 1)}</p>
                  <p className="text-[10px] font-bold text-slate-400 mt-1">{label} · {unit}</p>
                </div>
              ))}
            </div>
          )}

          <button onClick={() => void addSelected()} disabled={saving || !grams} className={`${primaryBtn} w-full py-3`}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Add {fmt(grams)} g to {MEAL_LABELS[meal]}
          </button>
        </div>
      )}
    </Modal>
  );
};
