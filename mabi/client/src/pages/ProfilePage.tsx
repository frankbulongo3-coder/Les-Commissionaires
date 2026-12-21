import React, { useEffect, useState } from 'react';
import {
  User, Save, Loader2, Download, Trash2, Sparkles, Heart, UtensilsCrossed,
  Apple, ShieldCheck, Crown
} from 'lucide-react';
import { api, fmt, type Food, type Recipe } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast, primaryBtn, ghostBtn, fieldCls, labelCls, Spinner, VerifiedBadge, OrganicBadge } from '../components/ui';
import type { NavigateFn } from '../components/Navbar';

const PREFS = ['Vegetarian', 'Vegan', 'Gluten-free', 'Dairy-free', 'High-protein', 'Low-sugar', 'Organic only'];

export const ProfilePage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: '', sex: 'female', age: '28', heightCm: '165', weightKg: '64',
    activity: 'moderate', goal: 'lose', targetWeightKg: ''
  });
  const [prefs, setPrefs] = useState<string[]>([]);
  const [myFoods, setMyFoods] = useState<Food[]>([]);
  const [myRecipes, setMyRecipes] = useState<Recipe[]>([]);
  const [favorites, setFavorites] = useState<Food[]>([]);
  const [subscription, setSubscription] = useState<any>(null);
  const [loadingLists, setLoadingLists] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name || '',
      sex: user.profile?.sex || 'female',
      age: String(user.profile?.age ?? 28),
      heightCm: String(user.profile?.heightCm ?? 165),
      weightKg: String(user.profile?.weightKg ?? 64),
      activity: user.profile?.activity || 'moderate',
      goal: user.profile?.goal || 'lose',
      targetWeightKg: user.profile?.targetWeightKg ? String(user.profile.targetWeightKg) : ''
    });
    setPrefs(user.dietaryPreferences || []);
    (async () => {
      setLoadingLists(true);
      try {
        const [foodsRes, recipesRes, favRes, subRes] = await Promise.all([
          api.foods.list({ mine: 'true', limit: '100' }),
          api.recipes.list({}),
          api.favorites.list(),
          api.subscription.me()
        ]);
        setMyFoods(foodsRes.foods || []);
        setMyRecipes((recipesRes.recipes || []).filter((r: any) => r.ownerId === (user as any).id));
        setFavorites(favRes.foods || []);
        setSubscription(subRes.subscription || null);
      } catch { /* lists are non-critical */ }
      finally { setLoadingLists(false); }
    })();
  }, [user?.email]);

  if (!user) return null;

  const save = async () => {
    setBusy(true);
    try {
      const res = await api.auth.updateProfile({
        name: form.name.trim(),
        sex: form.sex, age: Number(form.age) || 30, heightCm: Number(form.heightCm) || 170,
        weightKg: Number(form.weightKg) || 70, activity: form.activity, goal: form.goal,
        targetWeightKg: form.targetWeightKg ? Number(form.targetWeightKg) : null,
        dietaryPreferences: prefs
      });
      setUser(res.user);
      toast('Profile saved — targets recalculated.');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not save profile.', 'error'); }
    finally { setBusy(false); }
  };

  const exportJson = async () => {
    try {
      const res = await api.exportData();
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'mabi-my-data.json'; a.click();
      URL.revokeObjectURL(url);
      toast('Your data export downloaded.');
    } catch (e) { toast(e instanceof Error ? e.message : 'Export failed.', 'error'); }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await api.auth.deleteAccount();
      logout();
      toast('Account and personal data deleted.');
      onNavigate('home');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not delete account.', 'error'); }
    finally { setDeleting(false); }
  };

  const initials = user.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const isPlus = user.plan === 'plus';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
      <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600 flex items-center gap-1.5"><User className="w-4 h-4" /> My profile</p>
      <h1 className="mt-1.5 text-3xl sm:text-4xl font-black text-leaf-950">Hello, {user.name.split(' ')[0]}</h1>

      <div className="grid lg:grid-cols-[380px_1fr] gap-5 mt-6 items-start">
        {/* Identity + plan */}
        <div className="space-y-4">
          <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-6 text-center">
            <span className="mx-auto w-20 h-20 rounded-full mabi-gradient-bg text-white text-2xl font-black flex items-center justify-center">{initials}</span>
            <h2 className="mt-3 font-extrabold text-leaf-950 text-lg">{user.name}</h2>
            <p className="text-sm text-slate-400">{user.email}</p>
            <div className="flex justify-center gap-1.5 mt-3 flex-wrap">
              <span className="text-[10px] font-extrabold uppercase tracking-wide bg-leaf-50 text-leaf-700 border border-leaf-100 px-2.5 py-1 rounded-full capitalize">
                {user.role === 'guest' ? 'Guest account' : user.role}
              </span>
              {isPlus ? (
                <span className="text-[10px] font-extrabold uppercase tracking-wide bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-full inline-flex items-center gap-1"><Crown className="w-3 h-3" /> Mabi Plus</span>
              ) : (
                <span className="text-[10px] font-extrabold uppercase tracking-wide bg-slate-50 text-slate-500 border border-slate-200 px-2.5 py-1 rounded-full">Free plan</span>
              )}
            </div>
            {subscription?.status === 'pending' && (
              <p className="mt-3 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                Plus order pending confirmation (ref: {subscription.reference || '—'}). We'll activate it after payment lands.
              </p>
            )}
            {!isPlus && (
              <button onClick={() => onNavigate('home')} className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-white text-sm font-extrabold py-2.5 transition">
                <Sparkles className="w-4 h-4" /> Upgrade to Mabi Plus
              </button>
            )}
            <div className="grid grid-cols-3 gap-2 mt-5 text-center">
              {[
                [String(favorites.length), 'Favorites'],
                [String(myFoods.length), 'Custom foods'],
                [String(myRecipes.length), 'My recipes']
              ].map(([v, l]) => (
                <div key={l} className="bg-leaf-50/70 rounded-2xl py-3">
                  <p className="font-black text-leaf-950">{v}</p>
                  <p className="text-[10px] font-bold text-slate-400">{l}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-5">
            <h3 className="font-extrabold text-leaf-950 text-sm">Your data</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">Download everything Mabi holds about you (diary, water, weight, exercise, planner…) as JSON.</p>
            <button onClick={() => void exportJson()} className={`${ghostBtn} w-full mt-3 py-2.5 text-xs`}><Download className="w-4 h-4" /> Download my data (JSON)</button>
            <div className="mt-4 pt-4 border-t border-red-100">
              <h4 className="text-sm font-extrabold text-red-600 flex items-center gap-1.5"><Trash2 className="w-4 h-4" /> Danger zone</h4>
              <p className="text-xs text-slate-500 mt-1">Permanently delete your account and all diary data. This cannot be undone.</p>
              {!confirmDelete ? (
                <button onClick={() => setConfirmDelete(true)} className="mt-2.5 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-sm font-bold py-2.5 transition">Delete my account…</button>
              ) : (
                <div className="mt-2.5 bg-red-50 border border-red-200 rounded-xl p-3 space-y-2">
                  <p className="text-xs font-bold text-red-700 text-center">Delete everything, permanently?</p>
                  <div className="flex gap-2">
                    <button onClick={() => void deleteAccount()} disabled={deleting} className="flex-1 bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold py-2.5 rounded-xl transition disabled:opacity-60">
                      {deleting ? 'Deleting…' : 'Yes, delete everything'}
                    </button>
                    <button onClick={() => setConfirmDelete(false)} className="flex-1 border border-red-200 text-red-600 text-xs font-extrabold py-2.5 rounded-xl">Keep my account</button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Editable body + targets */}
        <div className="space-y-5">
          <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-6">
            <h2 className="font-extrabold text-leaf-950 text-lg">Body, goal & preferences</h2>
            <p className="text-xs text-slate-400 mt-0.5">Saving recalculates your daily calories, macros and water goal.</p>
            <div className="grid grid-cols-2 gap-3 mt-5">
              <div className="col-span-2">
                <label className={labelCls}>Display name</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>Sex</label>
                <select value={form.sex} onChange={e => setForm(f => ({ ...f, sex: e.target.value }))} className={fieldCls}>
                  <option value="female">Female</option><option value="male">Male</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Goal</label>
                <select value={form.goal} onChange={e => setForm(f => ({ ...f, goal: e.target.value }))} className={fieldCls}>
                  <option value="lose">Lose weight</option><option value="maintain">Maintain</option><option value="gain">Gain healthily</option><option value="muscle">Build muscle</option>
                </select>
              </div>
              <div><label className={labelCls}>Age</label><input type="number" value={form.age} onChange={e => setForm(f => ({ ...f, age: e.target.value }))} className={fieldCls} /></div>
              <div><label className={labelCls}>Height (cm)</label><input type="number" value={form.heightCm} onChange={e => setForm(f => ({ ...f, heightCm: e.target.value }))} className={fieldCls} /></div>
              <div><label className={labelCls}>Weight (kg)</label><input type="number" step="0.1" value={form.weightKg} onChange={e => setForm(f => ({ ...f, weightKg: e.target.value }))} className={fieldCls} /></div>
              <div><label className={labelCls}>Target weight (kg)</label><input type="number" step="0.1" value={form.targetWeightKg} onChange={e => setForm(f => ({ ...f, targetWeightKg: e.target.value }))} placeholder="Optional" className={fieldCls} /></div>
              <div className="col-span-2">
                <label className={labelCls}>Activity level</label>
                <select value={form.activity} onChange={e => setForm(f => ({ ...f, activity: e.target.value }))} className={fieldCls}>
                  <option value="sedentary">Sedentary — desk job</option>
                  <option value="light">Lightly active — 1–3 days/week</option>
                  <option value="moderate">Moderately active — 3–5 days/week</option>
                  <option value="active">Very active — 6–7 days/week</option>
                  <option value="athlete">Athlete — 2× per day</option>
                </select>
              </div>
            </div>
            <div className="mt-4">
              <label className={labelCls}>Dietary preferences</label>
              <div className="flex flex-wrap gap-1.5">
                {PREFS.map(p => (
                  <button key={p} onClick={() => setPrefs(list => (list.includes(p) ? list.filter(x => x !== p) : [...list, p]))} className={`px-3.5 py-2 rounded-full text-xs font-bold border transition ${prefs.includes(p) ? 'bg-leaf-600 text-white border-leaf-600' : 'border-leaf-200 text-slate-600 hover:border-leaf-400'}`}>{p}</button>
                ))}
              </div>
            </div>
            {user.targets && (
              <p className="mt-4 text-sm font-semibold text-slate-500 bg-leaf-50/70 border border-leaf-100 rounded-2xl px-4 py-3">
                Current diary targets: <b className="text-leaf-900">{fmt(user.targets.calories)} kcal</b> · protein {fmt(user.targets.protein)}g · carbs {fmt(user.targets.carbs)}g · fat {fmt(user.targets.fat)}g · fiber {fmt(user.targets.fiber)}g · water {fmt(user.targets.waterMl)} ml
              </p>
            )}
            <button onClick={() => void save()} disabled={busy} className={`${primaryBtn} mt-4 py-3 px-6`}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save profile
            </button>
          </section>

          {loadingLists ? <Spinner label="Loading your foods…" /> : (
            <>
              <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-6">
                <h2 className="font-extrabold text-leaf-950 flex items-center gap-2"><Apple className="w-5 h-5 text-leaf-600" /> My custom foods <span className="text-xs font-bold text-slate-400">({myFoods.length})</span></h2>
                {myFoods.length === 0 ? (
                  <p className="text-sm text-slate-500 mt-3">None yet. Add foods missing from the database on the <button onClick={() => onNavigate('foods')} className="font-bold text-leaf-700 underline underline-offset-2">Foods page</button> — they appear here for editing.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-leaf-50">
                    {myFoods.map(f => (
                      <li key={f.id} className="flex items-center gap-3 py-2.5">
                        <button onClick={() => onNavigate('food_detail', f.slug || f.id)} className="flex-1 min-w-0 text-left">
                          <span className="block text-sm font-bold text-leaf-950 truncate">{f.name}</span>
                          <span className="block text-[11px] text-slate-400">{fmt(f.nutrients.calories)} kcal / 100 g · {f.category}</span>
                        </button>
                        {f.verified ? <VerifiedBadge /> : <span className="text-[10px] font-bold uppercase bg-amber-50 text-amber-700 border border-amber-100 px-2 py-0.5 rounded-full">Awaiting verification</span>}
                        {f.isOrganic && <OrganicBadge />}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-6">
                <h2 className="font-extrabold text-leaf-950 flex items-center gap-2"><UtensilsCrossed className="w-5 h-5 text-leaf-600" /> My recipes <span className="text-xs font-bold text-slate-400">({myRecipes.length})</span></h2>
                {myRecipes.length === 0 ? (
                  <p className="text-sm text-slate-500 mt-3">No recipes yet. <button onClick={() => onNavigate('recipes')} className="font-bold text-leaf-700 underline underline-offset-2">Create your first recipe</button> from verified ingredients.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-leaf-50">
                    {myRecipes.map(r => (
                      <li key={r.id}>
                        <button onClick={() => onNavigate('recipe_detail', r.slug || r.id)} className="w-full flex items-center gap-3 py-2.5 text-left group">
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm font-bold text-leaf-950 truncate group-hover:text-leaf-700">{r.name}</span>
                            <span className="block text-[11px] text-slate-400">{fmt(r.nutrientsPerServing?.calories)} kcal/serving · {r.timeMinutes} min · {r.servings} servings</span>
                          </span>
                          <ShieldCheck className="w-4 h-4 text-leaf-500 shrink-0" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-6">
                <h2 className="font-extrabold text-leaf-950 flex items-center gap-2"><Heart className="w-5 h-5 text-rose-500" /> Favorites <span className="text-xs font-bold text-slate-400">({favorites.length})</span></h2>
                {favorites.length === 0 ? (
                  <p className="text-sm text-slate-500 mt-3">Tap the ♥ on any food to pin it here for one-tap logging.</p>
                ) : (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {favorites.map(f => (
                      <button key={f.id} onClick={() => onNavigate('food_detail', f.slug || f.id)} className="bg-leaf-50 hover:bg-leaf-100 border border-leaf-100 rounded-full pl-3 pr-3.5 py-2 text-xs font-bold text-leaf-900 transition">
                        ♥ {f.name} · {fmt(f.nutrients.calories)} kcal
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
