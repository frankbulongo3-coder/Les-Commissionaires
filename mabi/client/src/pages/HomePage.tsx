import React, { useEffect, useMemo, useState } from 'react';
import {
  Leaf, ShieldCheck, Zap, Barcode, Droplets, Scale, TrendingUp, Search, Star,
  Check, X, ChevronDown, ArrowRight, NotebookPen, Target, UtensilsCrossed,
  Minus, Plus, BadgeCheck, Sparkles, Clock3, Wallet
} from 'lucide-react';
import { api, fmt, type Food } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { VerifiedBadge, OrganicBadge, ProgressBar, useToast } from '../components/ui';
import type { NavigateFn } from '../components/Navbar';

const FEATURES = [
  { icon: ShieldCheck, title: 'Verified food database', text: 'Every food is checked by Mabi staff against published composition tables — organic first, no duplicates, no guesswork.', tab: 'foods' },
  { icon: Zap, title: 'Fastest logging', text: 'Search, scan a barcode, or re-add yesterday’s favourites in a couple of taps. Fewer steps, more consistency.', tab: 'diary' },
  { icon: Barcode, title: 'Barcode lookup', text: 'Point your camera at a pack or type the digits. Verified products land in your diary with full nutrients.', tab: 'foods' },
  { icon: Droplets, title: 'Water tracker', text: 'One-tap glasses toward a daily goal calculated from your body weight. Hydration, handled.', tab: 'diary' },
  { icon: Scale, title: 'Weight trends', text: 'Log your weight in seconds and watch the trend line — not just today’s number — tell the story.', tab: 'progress' },
  { icon: UtensilsCrossed, title: 'Recipes & planner', text: 'Build organic recipes from database foods, plan the week, and generate a smart grocery list.', tab: 'planner' }
];

const TESTIMONIALS = [
  { name: 'Aline M.', place: 'Kigali', text: 'Finally a tracker that knows matoke, sukuma wiki and tree tomato. Logging is fast and the organic focus keeps me honest.', stars: 5 },
  { name: 'David O.', place: 'Nairobi', text: 'I switched because barcode lookup is free and the diary just gets out of the way. The water reminders alone changed my afternoons.', stars: 5 },
  { name: 'Sarah K.', place: 'Kampala', text: 'The weekly planner + grocery list saves us money every week. Our whole family plans Sunday with Mabi now.', stars: 5 }
];

const FAQS = [
  { q: 'Is Mabi really free?', a: 'Yes. The food diary, verified database, barcode lookup, water and weight tracking, macros and recipes are free with no ads on the core diary. Mabi Plus adds the weekly planner grocery intelligence, deeper micronutrient insights and CSV export.' },
  { q: 'Where does the nutrition data come from?', a: 'Seeded foods carry USDA-style per-100 g values that Mabi staff verify before publishing. Foods you add yourself are clearly marked “not verified yet” until an admin confirms them.' },
  { q: 'Can I use Mabi without creating an account?', a: 'Use “Continue as guest” — you get a real diary that persists on this device’s account without an email. Create a free account any time for portability across devices.' },
  { q: 'What foods does the barcode scanner recognise?', a: 'Any product in the verified database (look for the green Verified badge). In this first database release we ship barcodes for our core organic staples, and admins verify new products daily. Not found? Add it as a custom food in seconds.' },
  { q: 'How are my calorie goals calculated?', a: 'Mabi uses the Mifflin–St Jeor equation with your activity level and goal (lose, maintain, gain or build muscle), then splits protein, fat and carbs. Open the Goals page to calculate and save your targets instantly.' }
];

export const HomePage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { user } = useAuth();
  const toast = useToast();

  // Live hero mini-diary
  const [heroFoods, setHeroFoods] = useState<Food[]>([]);
  const [heroQty, setHeroQty] = useState<Record<string, number>>({});

  // Live database teaser
  const [teaserQ, setTeaserQ] = useState('');
  const [teaserFoods, setTeaserFoods] = useState<Food[]>([]);

  // Micronutrient explorer
  const [nutrient, setNutrient] = useState('vitaminC');
  const [topFoods, setTopFoods] = useState<Food[]>([]);

  // Quick goal calculator
  const [quick, setQuick] = useState({ sex: 'female', age: 28, heightCm: 165, weightKg: 64, activity: 'moderate', goal: 'lose' });
  const [quickResult, setQuickResult] = useState<any>(null);

  // Plus checkout
  const [reference, setReference] = useState('');
  const [checkoutMsg, setCheckoutMsg] = useState('');
  const [checkingOut, setCheckingOut] = useState(false);

  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    api.foods.list({ limit: '6' }).then(r => {
      const foods: Food[] = r.foods || [];
      setHeroFoods(foods.slice(0, 3));
      const init: Record<string, number> = {};
      foods.slice(0, 3).forEach(f => { init[f.id] = f.servingGrams || 100; });
      setHeroQty(init);
    }).catch(() => {});
    api.foods.list({ limit: '4' }).then(r => setTeaserFoods(r.foods || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const res = await api.foods.list(teaserQ.trim() ? { q: teaserQ.trim(), limit: '4' } : { limit: '4' });
        setTeaserFoods(res.foods || []);
      } catch { /* keep last results */ }
    }, 250);
    return () => clearTimeout(t);
  }, [teaserQ]);

  useEffect(() => {
    api.foods.list({ sort: nutrient, limit: '5' }).then(r => setTopFoods(r.foods || [])).catch(() => setTopFoods([]));
  }, [nutrient]);

  useEffect(() => {
    let alive = true;
    api.goals.calculate(quick).then(r => { if (alive) setQuickResult(r); }).catch(() => {});
    return () => { alive = false; };
  }, [quick]);

  const heroCalories = useMemo(() =>
    heroFoods.reduce((s, f) => s + ((f.nutrients.calories || 0) * (heroQty[f.id] || 0)) / 100, 0),
    [heroFoods, heroQty]
  );
  const heroProtein = useMemo(() =>
    heroFoods.reduce((s, f) => s + ((f.nutrients.protein || 0) * (heroQty[f.id] || 0)) / 100, 0),
    [heroFoods, heroQty]
  );

  const handlePlusCheckout = async () => {
    if (!user) { onNavigate('register'); return; }
    setCheckingOut(true);
    setCheckoutMsg('');
    try {
      const res = await api.subscription.checkout({
        plan: 'plus',
        paymentMethod: 'Mobile Money / Bank transfer',
        reference: reference.trim() || undefined
      });
      if (res.subscription?.status === 'active') {
        setCheckoutMsg('Mabi Plus is active on your account. Enjoy!');
      } else {
        setCheckoutMsg('Order received — it is pending confirmation. Send your payment using the reference below and an admin will activate Plus (usually within a day). Your diary stays fully free meanwhile.');
        toast('Mabi Plus order created (pending confirmation).');
      }
    } catch (e) {
      setCheckoutMsg(e instanceof Error ? e.message : 'Checkout failed. Please try again.');
    } finally { setCheckingOut(false); }
  };

  const maxNutrient = Math.max(0.0001, ...topFoods.map(f => f.nutrients[nutrient] || 0));
  const nutrientLabel = ({ vitaminC: 'Vitamin C', fiber: 'Fiber', potassium: 'Potassium', calcium: 'Calcium', iron: 'Iron', protein: 'Protein' } as Record<string, string>)[nutrient] || nutrient;
  const nutrientUnit = nutrient === 'protein' || nutrient === 'fiber' ? 'g' : 'mg';

  return (
    <div className="animate-fade-up">
      {/* ================= HERO ================= */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-leaf-50 via-[#f6f8f3] to-[#f6f8f3]" />
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-leaf-200/40 blur-3xl" />
        <div className="absolute top-64 -left-32 w-80 h-80 rounded-full bg-lime-200/40 blur-3xl" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 bg-white border border-leaf-200 text-leaf-800 text-xs font-bold px-3 py-1.5 rounded-full shadow-sm">
              <Leaf className="w-3.5 h-3.5 text-leaf-600" /> Eat healthy, eat organic
              <span className="flex text-amber-400">
                {[0,1,2,3,4].map(i => <Star key={i} className="w-3.5 h-3.5 fill-current" />)}
              </span>
            </div>
            <h1 className="mt-5 text-4xl sm:text-5xl xl:text-[56px] font-black leading-[1.05] text-leaf-950">
              The free calorie tracker for <span className="mabi-gradient-text">real, organic food</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Most trackers make you choose: accurate but slow, fast but crowdsourced, free but ad-stuffed.
              Mabi doesn't split the difference — a staff-verified database of wholesome foods, instant barcode
              lookup, macros and micronutrients, water and weight tracking, all with a clean, fast diary.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button onClick={() => onNavigate(user ? 'diary' : 'register')} className="mabi-gradient-bg text-white font-extrabold px-6 py-3.5 rounded-2xl shadow-lg shadow-leaf-600/20 hover:opacity-90 active:scale-[0.98] transition inline-flex items-center gap-2">
                <NotebookPen className="w-5 h-5" /> Start my free diary
              </button>
              <button onClick={() => onNavigate('foods')} className="bg-white border border-leaf-200 text-leaf-900 font-extrabold px-6 py-3.5 rounded-2xl hover:border-leaf-400 hover:bg-leaf-50 transition inline-flex items-center gap-2">
                <Search className="w-5 h-5 text-leaf-600" /> Browse verified foods
              </button>
            </div>
            <div className="mt-8 grid grid-cols-3 max-w-lg gap-4">
              {[
                ['Verified', 'database — staff-checked, organic first'],
                ['18', 'nutrients tracked per food'],
                ['Free', 'core diary · no ads in the diary']
              ].map(([big, small]) => (
                <div key={small}>
                  <p className="text-xl sm:text-2xl font-black text-leaf-800">{big}</p>
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-500 leading-snug mt-0.5">{small}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive phone preview */}
          <div className="relative mx-auto w-full max-w-[400px]">
            <div className="absolute -inset-6 bg-gradient-to-tr from-leaf-300/40 to-lime-200/30 blur-2xl rounded-[48px]" />
            <div className="relative bg-leaf-950 rounded-[36px] p-2.5 shadow-2xl rotate-1 hover:rotate-0 transition duration-500">
              <div className="bg-[#f6f8f3] rounded-[28px] overflow-hidden">
                <div className="mabi-gradient-bg text-white px-5 pt-5 pb-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Today · Mabi Diary</p>
                    <span className="text-[10px] font-extrabold bg-white/20 px-2 py-1 rounded-full">LIVE PREVIEW</span>
                  </div>
                  <div className="flex items-end gap-2 mt-1">
                    <span className="text-4xl font-black leading-none">{fmt(heroCalories)}</span>
                    <span className="text-sm font-bold text-white/80 pb-0.5">/ 2,000 kcal</span>
                  </div>
                  <ProgressBar value={heroCalories} max={2000} className="mt-3 bg-white/25" barClassName="bg-white" />
                  <p className="text-[11px] font-semibold text-white/85 mt-2">Protein {fmt(heroProtein, 1)} g · Try the + / − buttons — this preview is interactive</p>
                </div>
                <div className="p-4 space-y-2.5">
                  {heroFoods.length === 0 && <p className="text-sm text-slate-400 text-center py-4">Loading verified foods…</p>}
                  {heroFoods.map(f => (
                    <div key={f.id} className="flex items-center gap-3 bg-white border border-leaf-100 rounded-2xl px-3 py-2.5">
                      <img src="/buddha-bowl.jpg" alt="" className="w-10 h-10 rounded-xl object-cover shrink-0 hidden" />
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-bold text-leaf-950 truncate">{f.name}</p>
                        <p className="text-[11px] text-slate-400">{fmt(f.nutrients.calories)} kcal / 100 g</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => setHeroQty(q => ({ ...q, [f.id]: Math.max(0, (q[f.id] || 0) - 25) }))}
                          className="w-7 h-7 rounded-full border border-leaf-200 flex items-center justify-center text-leaf-700 hover:bg-leaf-50 active:scale-90 transition"
                          aria-label={`Less ${f.name}`}
                        ><Minus className="w-3.5 h-3.5" /></button>
                        <span className="text-xs font-extrabold w-12 text-center">{fmt(heroQty[f.id] || 0)}g</span>
                        <button
                          onClick={() => setHeroQty(q => ({ ...q, [f.id]: (q[f.id] || 0) + 25 }))}
                          className="w-7 h-7 rounded-full bg-leaf-600 flex items-center justify-center text-white hover:bg-leaf-500 active:scale-90 transition"
                          aria-label={`More ${f.name}`}
                        ><Plus className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  ))}
                  <button onClick={() => onNavigate(user ? 'diary' : 'register')} className="w-full mt-1 bg-leaf-950 text-white font-bold text-sm py-3 rounded-2xl hover:bg-leaf-900 transition flex items-center justify-center gap-2">
                    Open my real diary <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-4 -left-4 sm:-left-10 bg-white rounded-2xl shadow-xl border border-leaf-100 px-4 py-3 flex items-center gap-3 rotate-[-2deg]">
              <img src="/buddha-bowl.jpg" alt="Organic buddha bowl" className="w-11 h-11 rounded-xl object-cover" />
              <div>
                <p className="text-xs font-extrabold text-leaf-950">Quinoa Buddha Bowl</p>
                <p className="text-[11px] font-semibold text-leaf-600">Recipe · macros calculated</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= FEATURES ================= */}
      <section className="bg-white border-y border-leaf-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600">Why Mabi</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-black text-leaf-950">Built for most people — free, accurate, and fast</h2>
            <p className="mt-3 text-slate-600 leading-relaxed">
              Everything you need to start eating with intention: a verified database, the fastest logging we could build,
              and honest numbers for calories, macros and micronutrients.
            </p>
          </div>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map(f => (
              <button key={f.title} onClick={() => onNavigate(f.tab)} className="text-left bg-[#f6f8f3] hover:bg-leaf-50 border border-leaf-100 hover:border-leaf-300 rounded-3xl p-6 transition group hover:-translate-y-0.5 hover:shadow-md">
                <span className="w-12 h-12 rounded-2xl mabi-gradient-bg text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition">
                  <f.icon className="w-6 h-6" />
                </span>
                <h3 className="mt-4 font-extrabold text-leaf-950 text-lg">{f.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{f.text}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-leaf-700">Try it <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition" /></span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ================= VERIFIED DATABASE (live) ================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 grid lg:grid-cols-2 gap-10 items-center">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600">Verified database</p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-black text-leaf-950">The largest promise: food you can trust</h2>
          <p className="mt-3 text-slate-600 leading-relaxed">
            Every food in Mabi's database is verified by our staff — not user-submitted. Each entry goes far beyond
            calories: protein, carbs, fat, fibre, vitamins, minerals and more, per 100 grams.
            Try the live search — these are real results from the database:
          </p>
          <div className="relative mt-5 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              value={teaserQ} onChange={e => setTeaserQ(e.target.value)}
              placeholder="Search verified foods… e.g. avocado"
              className="w-full rounded-2xl border border-leaf-200 bg-white pl-11 pr-4 py-3 text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-leaf-500/40 focus:border-leaf-500"
            />
          </div>
          <div className="mt-4 space-y-2 max-w-md">
            {teaserFoods.map(f => (
              <button key={f.id} onClick={() => onNavigate('food_detail', f.slug)} className="w-full flex items-center gap-3 bg-white border border-leaf-100 hover:border-leaf-300 rounded-2xl px-4 py-3 text-left transition hover:shadow-sm">
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-leaf-950 text-sm truncate">{f.name}</span>
                    {f.isOrganic && <OrganicBadge />}
                  </span>
                  <span className="block text-[11px] text-slate-400 mt-0.5">{f.category} · {fmt(f.nutrients.calories)} kcal · P {fmt(f.nutrients.protein, 1)}g · C {fmt(f.nutrients.carbs, 1)}g · F {fmt(f.nutrients.fat, 1)}g per 100 g</span>
                </span>
                <VerifiedBadge />
              </button>
            ))}
            {teaserFoods.length === 0 && <p className="text-sm text-slate-400">No matches — try “beans”, “mango” or “oats”.</p>}
          </div>
          <button onClick={() => onNavigate('foods')} className="mt-5 inline-flex items-center gap-2 font-extrabold text-leaf-700 hover:text-leaf-600">
            Explore the full food database <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        <div className="relative">
          <img src="/market.jpg" alt="Fresh organic vegetables at a market" className="rounded-[28px] w-full h-[420px] object-cover shadow-xl" />
          <div className="absolute bottom-4 left-4 right-4 sm:right-auto bg-white/95 backdrop-blur rounded-2xl shadow-lg px-4 py-3 flex items-center gap-3">
            <BadgeCheck className="w-8 h-8 text-leaf-600 shrink-0" />
            <div>
              <p className="text-sm font-extrabold text-leaf-950">Staff-verified, organic first</p>
              <p className="text-xs text-slate-500">New foods are checked before they earn the green badge.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= FAST LOGGING + MICRONUTRIENTS ================= */}
      <section className="bg-leaf-950 text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 grid lg:grid-cols-2 gap-12">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-lime-300">Fast logging</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-black">Log a meal in under 30 seconds</h2>
            <p className="mt-3 text-leaf-100/80 leading-relaxed max-w-lg">
              Speed matters for consistency. Mabi is designed so the foods you eat most are always one tap away —
              recents, favourites and barcode scans beat typing every time.
            </p>
            <ol className="mt-8 space-y-5">
              {[
                [Search, 'Search or scan', 'Type a few letters or point your camera at a barcode.'],
                [Clock3, 'Pick your portion', 'Serving chips (¼, ½, 1 serving, 100 g) — no calculator needed.'],
                [NotebookPen, 'Done — see your day', 'Calories, macros, water and remaining budget update instantly.']
              ].map(([Icon, title, text]: any, i) => (
                <li key={title} className="flex gap-4">
                  <span className="relative w-11 h-11 shrink-0 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-lime-300" />
                    <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-lime-400 text-leaf-950 text-[11px] font-black flex items-center justify-center">{i + 1}</span>
                  </span>
                  <div>
                    <h3 className="font-extrabold">{title}</h3>
                    <p className="text-sm text-leaf-100/70 mt-0.5">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <button onClick={() => onNavigate(user ? 'diary' : 'register')} className="mt-8 bg-lime-400 hover:bg-lime-300 text-leaf-950 font-extrabold px-6 py-3.5 rounded-2xl transition inline-flex items-center gap-2">
              Try the diary <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white text-leaf-950 rounded-[28px] p-6 shadow-2xl self-start">
            <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600">Micronutrient explorer</p>
            <h3 className="mt-1.5 text-2xl font-black">Where does your vitamin power come from?</h3>
            <p className="text-sm text-slate-500 mt-1.5">Pick a nutrient — Mabi ranks the verified foods richest in it, live from the database.</p>
            <div className="flex flex-wrap gap-1.5 mt-4">
              {[['vitaminC', 'Vitamin C'], ['fiber', 'Fiber'], ['potassium', 'Potassium'], ['calcium', 'Calcium'], ['iron', 'Iron'], ['protein', 'Protein']].map(([k, label]) => (
                <button
                  key={k} onClick={() => setNutrient(k)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${nutrient === k ? 'bg-leaf-600 text-white border-leaf-600' : 'border-leaf-200 text-leaf-800 hover:border-leaf-400'}`}
                >{label}</button>
              ))}
            </div>
            <div className="mt-5 space-y-3">
              {topFoods.map((f, i) => (
                <button key={f.id} onClick={() => onNavigate('food_detail', f.slug)} className="w-full text-left group">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-bold truncate group-hover:text-leaf-700">{i + 1}. {f.name}</span>
                    <span className="text-sm font-extrabold text-leaf-700 shrink-0">{fmt(f.nutrients[nutrient], 1)} {nutrientUnit}</span>
                  </div>
                  <div className="h-2 bg-leaf-100 rounded-full mt-1 overflow-hidden">
                    <div className="h-full mabi-gradient-bg rounded-full transition-all duration-500" style={{ width: `${Math.max(4, ((f.nutrients[nutrient] || 0) / maxNutrient) * 100)}%` }} />
                  </div>
                </button>
              ))}
              {topFoods.length === 0 && <p className="text-sm text-slate-400">Loading top foods…</p>}
            </div>
            <p className="text-[11px] text-slate-400 mt-4">Per 100 g · See every nutrient on the food page.</p>
          </div>
        </div>
      </section>

      {/* ================= GOALS TEASER ================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 grid lg:grid-cols-2 gap-10 items-center">
        <div className="order-2 lg:order-1 bg-white border border-leaf-100 rounded-[28px] shadow-lg p-6 sm:p-7">
          <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600 flex items-center gap-1.5"><Target className="w-4 h-4" /> Try it now — no account needed</p>
          <h3 className="mt-1.5 text-2xl font-black text-leaf-950">Your daily targets, in seconds</h3>
          <div className="grid grid-cols-2 gap-3 mt-5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1">I am</label>
              <select value={quick.sex} onChange={e => setQuick(q => ({ ...q, sex: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold">
                <option value="female">Female</option><option value="male">Male</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1">Goal</label>
              <select value={quick.goal} onChange={e => setQuick(q => ({ ...q, goal: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold">
                <option value="lose">Lose weight</option><option value="maintain">Maintain</option><option value="gain">Gain healthily</option><option value="muscle">Build muscle</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1">Weight (kg)</label>
              <input type="number" value={quick.weightKg} onChange={e => setQuick(q => ({ ...q, weightKg: Number(e.target.value) || 0 }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold" />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1">Height (cm)</label>
              <input type="number" value={quick.heightCm} onChange={e => setQuick(q => ({ ...q, heightCm: Number(e.target.value) || 0 }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold" />
            </div>
          </div>
          {quickResult && (
            <div className="mt-5 grid grid-cols-4 gap-2 text-center">
              {[
                [`${fmt(quickResult.targets.calories)}`, 'kcal / day'],
                [`${fmt(quickResult.targets.protein)} g`, 'protein'],
                [`${fmt(quickResult.targets.carbs)} g`, 'carbs'],
                [`${fmt(quickResult.targets.fat)} g`, 'fat']
              ].map(([v, l]) => (
                <div key={l} className="bg-leaf-50 rounded-2xl py-3 px-1">
                  <p className="font-extrabold text-leaf-950 text-sm sm:text-base leading-tight">{v}</p>
                  <p className="text-[10px] font-bold text-slate-400 mt-0.5">{l}</p>
                </div>
              ))}
            </div>
          )}
          <p className="text-[11px] text-slate-400 mt-3">Mifflin–St Jeor estimate. Save exact targets anytime from the Goals page.</p>
          <button onClick={() => onNavigate('goals')} className="mt-4 w-full mabi-gradient-bg text-white font-extrabold py-3 rounded-2xl hover:opacity-90 transition">Save my targets — free</button>
        </div>
        <div className="order-1 lg:order-2">
          <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600">Adaptive goals</p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-black text-leaf-950">Calorie & macro targets that fit your life</h2>
          <p className="mt-3 text-slate-600 leading-relaxed">
            Tell Mabi your body, activity and goal once. It calculates your maintenance calories from the
            Mifflin–St Jeor equation, then proposes daily calories, protein, carbs, fat, fibre and water —
            and keeps them in sync with your diary, weight trend and exercise.
          </p>
          <ul className="mt-5 space-y-2.5 text-sm font-semibold text-slate-700">
            {['Personal daily calorie budget with “left to eat” ring', 'Macro split matched to your goal', 'Water goal from body weight (33 ml/kg)', 'Exercise calories burned from MET × weight × time'].map(t => (
              <li key={t} className="flex gap-2.5"><Check className="w-5 h-5 text-leaf-600 shrink-0" /> {t}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* ================= COMPARISON ================= */}
      <section className="bg-white border-y border-leaf-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600">Free tier comparison</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-black text-leaf-950">Free means free — essentials included</h2>
            <p className="mt-3 text-slate-600">Mabi's free diary includes the features most people actually need, every day, with no ads in your diary.</p>
          </div>
          <div className="mt-10 overflow-x-auto rounded-3xl border border-leaf-100 shadow-sm">
            <table className="w-full text-sm min-w-[560px]">
              <thead>
                <tr className="text-left">
                  <th className="bg-leaf-50 px-5 py-4 font-extrabold text-leaf-950">Feature</th>
                  <th className="mabi-gradient-bg text-white px-5 py-4 font-extrabold">Mabi (Free)</th>
                  <th className="bg-leaf-50 px-5 py-4 font-extrabold text-slate-500">Typical tracker (Free)</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Staff-verified database', true, false],
                  ['Nutrients tracked', 'Up to 18 per food', 'Basic 4–8'],
                  ['Barcode lookup', true, 'Often paid'],
                  ['Organic / whole-food focus', true, false],
                  ['Macro tracking (P · C · F)', true, true],
                  ['Water tracker', true, 'Often paid'],
                  ['Weight trend chart', true, true],
                  ['Ads in the diary', false, true]
                ].map(([feature, mabi, other]) => (
                  <tr key={feature as string} className="border-t border-leaf-50">
                    <td className="px-5 py-3.5 font-semibold text-slate-700">{feature}</td>
                    <td className="px-5 py-3.5">
                      {mabi === true ? <span className="inline-flex items-center gap-1.5 font-bold text-leaf-700"><Check className="w-4 h-4" /> Included</span>
                        : mabi === false ? <span className="inline-flex items-center gap-1.5 font-semibold text-slate-400"><X className="w-4 h-4" /> No</span>
                        : <span className="font-bold text-leaf-700">{mabi}</span>}
                    </td>
                    <td className="px-5 py-3.5">
                      {other === true ? <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600"><Check className="w-4 h-4" /> Included</span>
                        : other === false ? <span className="inline-flex items-center gap-1.5 font-semibold text-slate-400"><X className="w-4 h-4" /> No</span>
                        : <span className="font-semibold text-slate-500">{other}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ================= TESTIMONIALS ================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center">
          <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600">Loved by eaters everywhere</p>
          <h2 className="mt-2 text-3xl font-black text-leaf-950">Your better life starts with your next meal</h2>
        </div>
        <div className="mt-9 grid md:grid-cols-3 gap-4">
          {TESTIMONIALS.map(t => (
            <figure key={t.name} className="bg-white border border-leaf-100 rounded-3xl p-6 shadow-sm">
              <div className="flex text-amber-400 gap-0.5">
                {Array.from({ length: t.stars }).map((_, i) => <Star key={i} className="w-4 h-4 fill-current" />)}
              </div>
              <blockquote className="mt-3 text-sm text-slate-600 leading-relaxed">“{t.text}”</blockquote>
              <figcaption className="mt-4 flex items-center gap-3">
                <span className="w-9 h-9 rounded-full mabi-gradient-bg text-white text-xs font-extrabold flex items-center justify-center">{t.name.split(' ').map(w => w[0]).join('')}</span>
                <span>
                  <span className="block text-sm font-extrabold text-leaf-950">{t.name}</span>
                  <span className="block text-[11px] font-semibold text-slate-400">{t.place}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* ================= PRICING ================= */}
      <section className="bg-white border-y border-leaf-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600 flex items-center justify-center gap-1.5"><Wallet className="w-4 h-4" /> Pricing</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-black text-leaf-950">Start free. Upgrade only if you love it.</h2>
          </div>
          <div className="mt-10 grid sm:grid-cols-2 gap-5 items-stretch">
            <div className="border border-leaf-200 rounded-[28px] p-7 bg-[#f6f8f3]">
              <h3 className="font-extrabold text-leaf-950 text-lg">Mabi Free</h3>
              <p className="mt-1"><span className="text-4xl font-black text-leaf-950">$0</span> <span className="text-sm font-semibold text-slate-400">forever</span></p>
              <ul className="mt-5 space-y-2.5 text-sm font-semibold text-slate-700">
                {['Verified food database', 'Food diary with macros & micronutrients', 'Barcode lookup', 'Water, weight & exercise tracking', 'Organic recipes'].map(f => (
                  <li key={f} className="flex gap-2.5"><Check className="w-4.5 h-4.5 w-5 h-5 text-leaf-600 shrink-0" /> {f}</li>
                ))}
              </ul>
              <button onClick={() => onNavigate(user ? 'diary' : 'register')} className="mt-6 w-full border-2 border-leaf-600 text-leaf-800 font-extrabold py-3 rounded-2xl hover:bg-leaf-600 hover:text-white transition">
                {user ? 'Open my diary' : 'Create free account'}
              </button>
            </div>
            <div className="relative border-2 border-leaf-500 rounded-[28px] p-7 bg-white shadow-xl">
              <span className="absolute -top-3 left-6 mabi-gradient-bg text-white text-[11px] font-extrabold uppercase tracking-wide px-3 py-1 rounded-full">Most popular</span>
              <h3 className="font-extrabold text-leaf-950 text-lg flex items-center gap-2">Mabi Plus <Sparkles className="w-4 h-4 text-leaf-500" /></h3>
              <p className="mt-1"><span className="text-4xl font-black text-leaf-950">$4.99</span> <span className="text-sm font-semibold text-slate-400">/ month</span></p>
              <ul className="mt-5 space-y-2.5 text-sm font-semibold text-slate-700">
                {['Everything in Free', 'Weekly meal planner & grocery list', 'Micronutrient insights & trends', 'CSV export from Progress', 'Priority support'].map(f => (
                  <li key={f} className="flex gap-2.5"><Check className="w-5 h-5 text-leaf-600 shrink-0" /> {f}</li>
                ))}
              </ul>
              <input
                value={reference} onChange={e => setReference(e.target.value)}
                placeholder="Payment reference (optional) — e.g. Mobile Money txn ID"
                className="mt-5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-leaf-500/40 focus:border-leaf-500"
              />
              <button onClick={() => void handlePlusCheckout()} disabled={checkingOut} className="mt-2.5 w-full mabi-gradient-bg text-white font-extrabold py-3 rounded-2xl hover:opacity-90 transition disabled:opacity-60">
                {checkingOut ? 'Creating order…' : user?.plan === 'plus' ? 'Mabi Plus active ✓' : 'Upgrade to Plus'}
              </button>
              {checkoutMsg && <p className="mt-3 text-xs leading-relaxed font-semibold text-leaf-800 bg-leaf-50 border border-leaf-100 rounded-xl px-3 py-2.5">{checkoutMsg}</p>}
              <p className="mt-2.5 text-[11px] text-slate-400">Orders are confirmed by the Mabi team after payment (Mobile Money / bank transfer). No card is charged automatically here.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= FAQ ================= */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <h2 className="text-3xl font-black text-leaf-950 text-center">Questions, answered</h2>
        <div className="mt-8 space-y-3">
          {FAQS.map((f, i) => (
            <div key={f.q} className="bg-white border border-leaf-100 rounded-2xl overflow-hidden">
              <button onClick={() => setOpenFaq(openFaq === i ? -1 : i)} className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left font-extrabold text-leaf-950 text-sm sm:text-base">
                {f.q}
                <ChevronDown className={`w-5 h-5 text-leaf-600 shrink-0 transition ${openFaq === i ? 'rotate-180' : ''}`} />
              </button>
              {openFaq === i && <p className="px-5 pb-5 text-sm text-slate-600 leading-relaxed">{f.a}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* ================= CTA ================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="relative overflow-hidden rounded-[32px] mabi-gradient-bg text-white px-6 py-14 sm:p-14 text-center shadow-xl">
          <img src="/buddha-bowl.jpg" alt="" className="absolute -right-10 -top-10 w-64 h-64 object-cover rounded-full opacity-25 rotate-12 hidden md:block" />
          <div className="relative max-w-2xl mx-auto">
            <img src="/logo.png" alt="Mabi" className="h-14 w-auto mx-auto bg-white rounded-2xl px-3 py-1.5 object-contain" />
            <h2 className="mt-5 text-3xl sm:text-4xl font-black">Your better life starts now. Are you in?</h2>
            <p className="mt-3 text-white/85">Join free today — log your first meal in under a minute and eat healthy, eat organic, every day.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button onClick={() => onNavigate(user ? 'diary' : 'register')} className="bg-white text-leaf-900 font-extrabold px-7 py-3.5 rounded-2xl shadow hover:scale-[1.02] active:scale-[0.98] transition">
                {user ? 'Open my diary' : 'Create my free account'}
              </button>
              <button onClick={() => onNavigate('foods')} className="border-2 border-white/60 text-white font-extrabold px-7 py-3.5 rounded-2xl hover:bg-white/10 transition">
                Browse foods first
              </button>
            </div>
            <div className="mt-6 flex items-center justify-center gap-2 text-sm font-bold text-white/90">
              <span className="flex text-amber-300">{[0,1,2,3,4].map(i => <Star key={i} className="w-4 h-4 fill-current" />)}</span>
              <TrendingUp className="w-4 h-4 ml-2" /> Free core diary · No ads in your diary
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
