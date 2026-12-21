import React, { useEffect, useState } from 'react';
import { Target, Calculator, Save, Loader2, Droplets, Flame, Info } from 'lucide-react';
import { api, fmt } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast, primaryBtn, ghostBtn, fieldCls, labelCls, ProgressBar } from '../components/ui';
import type { NavigateFn } from '../components/Navbar';

const ACTIVITIES = [
  ['sedentary', 'Sedentary — desk job, little exercise'],
  ['light', 'Lightly active — 1–3 days / week'],
  ['moderate', 'Moderately active — 3–5 days / week'],
  ['active', 'Very active — 6–7 days / week'],
  ['athlete', 'Athlete — training 2× / day']
] as const;

const GOALS = [
  ['lose', 'Lose weight (−500 kcal/day)'],
  ['maintain', 'Maintain weight'],
  ['gain', 'Gain weight healthily (+300 kcal/day)'],
  ['muscle', 'Build muscle (+250 kcal/day)']
] as const;

const PREFS = ['Vegetarian', 'Vegan', 'Gluten-free', 'Dairy-free', 'High-protein', 'Low-sugar', 'Organic only'];

export const GoalsPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { user, setUser, continueAsGuest } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    sex: 'female', age: '28', heightCm: '165', weightKg: '64',
    activity: 'moderate', goal: 'lose', targetWeightKg: ''
  });
  const [prefs, setPrefs] = useState<string[]>([]);
  const [manualCalories, setManualCalories] = useState('');
  const [result, setResult] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  // Preload from profile
  useEffect(() => {
    if (user?.profile) {
      setForm(f => ({
        ...f,
        sex: user.profile?.sex || f.sex,
        age: String(user.profile?.age ?? f.age),
        heightCm: String(user.profile?.heightCm ?? f.heightCm),
        weightKg: String(user.profile?.weightKg ?? f.weightKg),
        activity: user.profile?.activity || f.activity,
        goal: user.profile?.goal || f.goal,
        targetWeightKg: user.profile?.targetWeightKg ? String(user.profile.targetWeightKg) : ''
      }));
    }
    if (user?.dietaryPreferences) setPrefs(user.dietaryPreferences);
  }, [user?.email]);

  // Live calculation via the API (same engine the server uses to save targets)
  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const res = await api.goals.calculate({
          sex: form.sex, age: Number(form.age) || 30, heightCm: Number(form.heightCm) || 170,
          weightKg: Number(form.weightKg) || 70, activity: form.activity, goal: form.goal
        });
        setResult(res);
      } catch { /* keep last */ }
    }, 200);
    return () => clearTimeout(t);
  }, [form]);

  const save = async () => {
    if (!user) { toast('Log in (or continue as guest) to save your targets.', 'error'); onNavigate('login'); return; }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        sex: form.sex, age: Number(form.age) || 30, heightCm: Number(form.heightCm) || 170,
        weightKg: Number(form.weightKg) || 70, activity: form.activity, goal: form.goal,
        dietaryPreferences: prefs,
        targetWeightKg: form.targetWeightKg ? Number(form.targetWeightKg) : null
      };
      if (manualCalories) {
        // Start from calculated macros, override calories only.
        payload.targets = { ...(result?.targets || {}), calories: Number(manualCalories) };
      }
      const res = await api.auth.updateProfile(payload);
      setUser(res.user);
      toast('Your targets are saved — your diary now uses them.');
      onNavigate('diary');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not save targets.', 'error'); }
    finally { setSaving(false); }
  };

  const t = result?.targets || { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, waterMl: 0 };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
      <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600 flex items-center gap-1.5"><Target className="w-4 h-4" /> Goals calculator</p>
      <h1 className="mt-1.5 text-3xl sm:text-4xl font-black text-leaf-950">Targets that adapt to you</h1>
      <p className="mt-2 text-slate-600 max-w-2xl">
        Advanced, honest maths: Mifflin–St Jeor basal metabolic rate × your activity level, adjusted for your goal.
        Change anything and watch your prescription update instantly.
      </p>

      <div className="grid lg:grid-cols-[1fr_380px] gap-6 mt-7 items-start">
        <section className="bg-white border border-leaf-100 rounded-[28px] shadow-sm p-6">
          <h2 className="font-extrabold text-leaf-950 flex items-center gap-2"><Calculator className="w-5 h-5 text-leaf-600" /> Your body & goal</h2>
          <div className="grid grid-cols-2 gap-3 mt-5">
            <div>
              <label className={labelCls}>Sex</label>
              <select value={form.sex} onChange={e => setForm(f => ({ ...f, sex: e.target.value }))} className={fieldCls}>
                <option value="female">Female</option><option value="male">Male</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Age (years)</label>
              <input type="number" min="10" max="100" value={form.age} onChange={e => setForm(f => ({ ...f, age: e.target.value }))} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Height (cm)</label>
              <input type="number" min="100" max="230" value={form.heightCm} onChange={e => setForm(f => ({ ...f, heightCm: e.target.value }))} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Current weight (kg)</label>
              <input type="number" min="30" max="300" step="0.1" value={form.weightKg} onChange={e => setForm(f => ({ ...f, weightKg: e.target.value }))} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Activity level</label>
              <select value={form.activity} onChange={e => setForm(f => ({ ...f, activity: e.target.value }))} className={fieldCls}>
                {ACTIVITIES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Goal</label>
              <select value={form.goal} onChange={e => setForm(f => ({ ...f, goal: e.target.value }))} className={fieldCls}>
                {GOALS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Target weight (kg, optional)</label>
              <input type="number" min="30" max="300" step="0.1" value={form.targetWeightKg} onChange={e => setForm(f => ({ ...f, targetWeightKg: e.target.value }))} placeholder="e.g. 60" className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Override calories (optional)</label>
              <input type="number" min="1200" max="6000" value={manualCalories} onChange={e => setManualCalories(e.target.value)} placeholder={`Auto: ${fmt(t.calories)} kcal`} className={fieldCls} />
            </div>
          </div>

          <div className="mt-5">
            <label className={labelCls}>Dietary preferences</label>
            <div className="flex flex-wrap gap-1.5">
              {PREFS.map(p => (
                <button
                  key={p}
                  onClick={() => setPrefs(list => (list.includes(p) ? list.filter(x => x !== p) : [...list, p]))}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold border transition ${prefs.includes(p) ? 'bg-leaf-600 text-white border-leaf-600' : 'border-leaf-200 text-slate-600 hover:border-leaf-400'}`}
                >{p}</button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">Saved to your profile so your plan feels personal. The organic filter is always one tap in the food database.</p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 mt-6">
            <button onClick={() => void save()} disabled={saving} className={`${primaryBtn} flex-1 py-3`}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {user ? 'Save targets to my diary' : 'Log in to save targets'}
            </button>
            {!user && (
              <button
                onClick={async () => { try { await continueAsGuest(); toast('Guest account created — save your targets now.'); } catch { toast('Could not create guest account.', 'error'); } }}
                className={`${ghostBtn} py-3`}
              >Continue as guest</button>
            )}
          </div>
          {user?.targets && (
            <p className="mt-3 text-xs font-semibold text-slate-400">
              Currently saved in your diary: <b className="text-leaf-700">{fmt(user.targets.calories)} kcal</b> · P {fmt(user.targets.protein)}g · C {fmt(user.targets.carbs)}g · F {fmt(user.targets.fat)}g · water {fmt(user.targets.waterMl)} ml.
            </p>
          )}
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <section className="bg-leaf-950 text-white rounded-[28px] p-6 shadow-xl">
            <h2 className="font-extrabold flex items-center gap-2"><Flame className="w-5 h-5 text-lime-300" /> Your prescription</h2>
            <div className="mt-4 text-center bg-white/10 rounded-3xl py-5">
              <p className="text-4xl font-black">{fmt(manualCalories ? Number(manualCalories) : t.calories)}</p>
              <p className="text-xs font-bold text-white/60 mt-1">kcal per day{manualCalories ? ' (your override)' : ''}</p>
              {result && <p className="text-[11px] text-white/50 mt-1">Maintenance (TDEE) ≈ {fmt(result.tdee)} kcal · BMR {fmt(result.bmr)} kcal</p>}
            </div>
            <div className="space-y-3.5 mt-5">
              {([
                ['Protein', t.protein, 'g', 'bg-lime-400'],
                ['Carbohydrate', t.carbs, 'g', 'bg-amber-400'],
                ['Fat', t.fat, 'g', 'bg-rose-400'],
                ['Fiber', t.fiber, 'g', 'bg-teal-400']
              ] as const).map(([label, v, unit, bar]) => {
                const kcalShare = label === 'Protein' ? (v * 4) / Math.max(1, t.calories) : label === 'Carbohydrate' ? (v * 4) / Math.max(1, t.calories) : label === 'Fat' ? (v * 9) / Math.max(1, t.calories) : 0;
                return (
                  <div key={label}>
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-white/70">{label}{label !== 'Fiber' && <span className="text-white/40"> · {fmt(kcalShare * 100)}%</span>}</span>
                      <span>{fmt(v)} {unit}</span>
                    </div>
                    <div className="h-2 bg-white/10 rounded-full mt-1.5 overflow-hidden">
                      <div className={`h-full ${bar} rounded-full transition-all`} style={{ width: `${label === 'Fiber' ? Math.min(100, (v / Math.max(1, t.fiber)) * 100) : Math.min(100, kcalShare * 100)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 flex items-center gap-3 bg-white/10 rounded-2xl px-4 py-3">
              <Droplets className="w-6 h-6 text-sky-300 shrink-0" />
              <div>
                <p className="font-extrabold leading-none">{fmt(t.waterMl)} ml <span className="text-xs font-bold text-white/60">water / day</span></p>
                <p className="text-[11px] text-white/50 mt-1">33 ml per kg of body weight.</p>
              </div>
            </div>
          </section>

          <section className="bg-white border border-leaf-100 rounded-[24px] p-5 shadow-sm">
            <h3 className="font-extrabold text-leaf-950 flex items-center gap-2 text-sm"><Info className="w-4 h-4 text-leaf-600" /> How Mabi calculates</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-slate-500 leading-relaxed list-disc pl-4">
              <li>BMR via the Mifflin–St Jeor equation (sex, age, height, weight).</li>
              <li>TDEE = BMR × activity factor (1.2 sedentary → 1.9 athlete).</li>
              <li>Goal adjustment: −500 / 0 / +300 / +250 kcal.</li>
              <li>Protein 1.4–1.8 g/kg by goal; fat ≈30% of calories; carbs fill the rest.</li>
            </ul>
            <button onClick={() => onNavigate('progress')} className="mt-3 text-xs font-extrabold text-leaf-700 hover:text-leaf-600">See how today compares →</button>
          </section>
        </aside>
      </div>
    </div>
  );
};
