import React, { useEffect, useState } from 'react';
import {
  User, Save, Loader2, Download, Trash2, Sparkles, Heart, UtensilsCrossed,
  Apple, ShieldCheck, Crown, Store as StoreIcon
} from 'lucide-react';
import { api, fmt, type Food, type Recipe } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast, primaryBtn, ghostBtn, fieldCls, labelCls, Spinner, VerifiedBadge, OrganicBadge } from '../components/ui';
import type { NavigateFn } from '../components/Navbar';
import { useLang, goalLabel } from '../i18n';
import { LocationSelects, locationSummary, type LocationValue } from '../components/LocationSelects';
import { MapPin } from 'lucide-react';

const PREFS = [
  { value: 'Vegetarian', key: 'pref.vegetarian' },
  { value: 'Vegan', key: 'pref.vegan' },
  { value: 'Gluten-free', key: 'pref.glutenFree' },
  { value: 'Dairy-free', key: 'pref.dairyFree' },
  { value: 'High-protein', key: 'pref.highProtein' },
  { value: 'Low-sugar', key: 'pref.lowSugar' },
  { value: 'Organic only', key: 'pref.organicOnly' }
];

export const ProfilePage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { user, setUser, logout } = useAuth();
  const { t, lang } = useLang();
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
  const [location, setLocation] = useState<LocationValue>({ provinceId: '', cityId: '', communeId: '' });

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
    setLocation({
      provinceId: user.location?.provinceId || '',
      cityId: user.location?.cityId || '',
      communeId: user.location?.communeId || ''
    });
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
        dietaryPreferences: prefs,
        location: (location.provinceId || location.cityId || location.communeId)
          ? { provinceId: location.provinceId || null, cityId: location.cityId || null, communeId: location.communeId || null }
          : { provinceId: null, cityId: null, communeId: null }
      });
      setUser(res.user);
      toast(t('profile.saved'));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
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
      toast(t('profile.exported'));
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await api.auth.deleteAccount();
      logout();
      toast(t('profile.deleted'));
      onNavigate('home');
    } catch (e) { toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error'); }
    finally { setDeleting(false); }
  };

  const initials = user.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const isPlus = user.plan === 'plus';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
      <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600 flex items-center gap-1.5"><User className="w-4 h-4" /> {t('profile.eyebrow')}</p>
      <h1 className="mt-1.5 text-3xl sm:text-4xl font-black text-leaf-950">{t('profile.hello', { name: user.name.split(' ')[0] })}</h1>

      <div className="grid lg:grid-cols-[380px_1fr] gap-5 mt-6 items-start">
        {/* Identity + plan */}
        <div className="space-y-4">
          <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-6 text-center">
            <span className="mx-auto w-20 h-20 rounded-full mabi-gradient-bg text-white text-2xl font-black flex items-center justify-center">{initials}</span>
            <h2 className="mt-3 font-extrabold text-leaf-950 text-lg">{user.name}</h2>
            <p className="text-sm text-slate-400">{user.email}</p>
            <div className="flex justify-center gap-1.5 mt-3 flex-wrap">
              <span className="text-[10px] font-extrabold uppercase tracking-wide bg-leaf-50/90 text-leaf-700 border border-leaf-100 px-2.5 py-1 rounded-full capitalize">
                {user.role === 'owner' ? t('admin.roleOwner') : user.role === 'admin' ? t('admin.roleAdmin') : user.role === 'guest' ? t('profile.roleGuest') : t('admin.roleUser')}
              </span>
              {isPlus ? (
                <span className="text-[10px] font-extrabold uppercase tracking-wide bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-full inline-flex items-center gap-1"><Crown className="w-3 h-3" /> {t('profile.plusBadge')}</span>
              ) : (
                <span className="text-[10px] font-extrabold uppercase tracking-wide bg-slate-50 text-slate-500 border border-slate-200 px-2.5 py-1 rounded-full">{t('profile.freeBadge')}</span>
              )}
            </div>
            {subscription?.status === 'pending' && (
              <p className="mt-3 text-xs font-bold text-amber-700 bg-amber-50/90 border border-amber-100 rounded-xl px-3 py-2">
                {t('profile.plusPending', { ref: subscription.reference || '—' })}
              </p>
            )}
            <button onClick={() => onNavigate('owner')} className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-extrabold py-2.5 transition">
              <StoreIcon className="w-4 h-4 text-amber-400" /> {t('nav.owner')}
            </button>
            {!isPlus && (
              <button onClick={() => onNavigate('home')} className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-white text-sm font-extrabold py-2.5 transition">
                <Sparkles className="w-4 h-4" /> {t('profile.upgrade')}
              </button>
            )}
            <div className="grid grid-cols-3 gap-2 mt-5 text-center">
              {[
                [String(favorites.length), t('profile.statFav')],
                [String(myFoods.length), t('profile.statFoods')],
                [String(myRecipes.length), t('profile.statRecipes')]
              ].map(([v, l]) => (
                <div key={l} className="bg-leaf-50/90 rounded-2xl py-3">
                  <p className="font-black text-leaf-950">{v}</p>
                  <p className="text-[10px] font-bold text-slate-400">{l}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-5">
            <h3 className="font-extrabold text-leaf-950 text-sm">{t('profile.dataTitle')}</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{t('profile.dataText')}</p>
            <button onClick={() => void exportJson()} className={`${ghostBtn} w-full mt-3 py-2.5 text-xs`}><Download className="w-4 h-4" /> {t('profile.download')}</button>
            <div className="mt-4 pt-4 border-t border-red-100">
              <h4 className="text-sm font-extrabold text-red-600 flex items-center gap-1.5"><Trash2 className="w-4 h-4" /> {t('profile.danger')}</h4>
              <p className="text-xs text-slate-500 mt-1">{t('profile.dangerText')}</p>
              {!confirmDelete ? (
                <button onClick={() => setConfirmDelete(true)} className="mt-2.5 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50/90 text-sm font-bold py-2.5 transition">{t('profile.deleteAccountBtn')}</button>
              ) : (
                <div className="mt-2.5 bg-red-50/90 border border-red-200 rounded-xl p-3 space-y-2">
                  <p className="text-xs font-bold text-red-700 text-center">{t('profile.deleteConfirm')}</p>
                  <div className="flex gap-2">
                    <button onClick={() => void deleteAccount()} disabled={deleting} className="flex-1 bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold py-2.5 rounded-xl transition disabled:bg-slate-300 disabled:text-slate-600 disabled:opacity-90 disabled:cursor-not-allowed">
                      {deleting ? t('profile.deleting') : t('profile.yesDelete')}
                    </button>
                    <button onClick={() => setConfirmDelete(false)} className="flex-1 border border-red-200 text-red-600 text-xs font-extrabold py-2.5 rounded-xl">{t('profile.keepAccount')}</button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Editable body + targets */}
        <div className="space-y-5">
          <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-6">
            <h2 className="font-extrabold text-leaf-950 text-lg">{t('profile.bodyTitle')}</h2>
            <p className="text-xs text-slate-400 mt-0.5">{t('profile.bodyText')}</p>
            <div className="grid grid-cols-2 gap-3 mt-5">
              <div className="col-span-2">
                <label className={labelCls}>{t('profile.name')}</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>{t('profile.sex')}</label>
                <select value={form.sex} onChange={e => setForm(f => ({ ...f, sex: e.target.value }))} className={fieldCls}>
                  <option value="female">{t('profile.female')}</option><option value="male">{t('profile.male')}</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('profile.goal')}</label>
                <select value={form.goal} onChange={e => setForm(f => ({ ...f, goal: e.target.value }))} className={fieldCls}>
                  <option value="lose">{goalLabel('lose', lang)}</option><option value="maintain">{goalLabel('maintain', lang)}</option><option value="gain">{goalLabel('gain', lang)}</option><option value="muscle">{goalLabel('muscle', lang)}</option>
                </select>
              </div>
              <div><label className={labelCls}>{t('profile.age')}</label><input type="number" value={form.age} onChange={e => setForm(f => ({ ...f, age: e.target.value }))} className={fieldCls} /></div>
              <div><label className={labelCls}>{t('profile.heightCm')}</label><input type="number" value={form.heightCm} onChange={e => setForm(f => ({ ...f, heightCm: e.target.value }))} className={fieldCls} /></div>
              <div><label className={labelCls}>{t('profile.weightKg')}</label><input type="number" step="0.1" value={form.weightKg} onChange={e => setForm(f => ({ ...f, weightKg: e.target.value }))} className={fieldCls} /></div>
              <div><label className={labelCls}>{t('profile.targetWeight')}</label><input type="number" step="0.1" value={form.targetWeightKg} onChange={e => setForm(f => ({ ...f, targetWeightKg: e.target.value }))} placeholder={t('profile.optional')} className={fieldCls} /></div>
              <div className="col-span-2">
                <label className={labelCls}>{t('profile.activity')}</label>
                <select value={form.activity} onChange={e => setForm(f => ({ ...f, activity: e.target.value }))} className={fieldCls}>
                  <option value="sedentary">{t('profile.actSedentary')}</option>
                  <option value="light">{t('profile.actLight')}</option>
                  <option value="moderate">{t('profile.actModerate')}</option>
                  <option value="active">{t('profile.actActive')}</option>
                  <option value="athlete">{t('profile.actAthlete')}</option>
                </select>
              </div>
            </div>
            <div className="mt-4">
              <label className={`${labelCls} flex items-center gap-1.5`}><MapPin className="w-3.5 h-3.5 text-leaf-600" /> {t('geo.title')}</label>
              <LocationSelects value={location} onChange={setLocation} />
              {user.location?.province && (
                <p className="mt-1.5 text-[11px] font-semibold text-leaf-700">{t('geo.current')}: {locationSummary(user.location)}</p>
              )}
              <p className="mt-1 text-[11px] text-slate-400">{t('geo.help')}</p>
            </div>
            <div className="mt-4">
              <label className={labelCls}>{t('profile.prefs')}</label>
              <div className="flex flex-wrap gap-1.5">
                {PREFS.map(p => (
                  <button key={p.value} onClick={() => setPrefs(list => (list.includes(p.value) ? list.filter(x => x !== p.value) : [...list, p.value]))} className={`px-3.5 py-2 rounded-full text-xs font-bold border transition ${prefs.includes(p.value) ? 'bg-leaf-600 text-white border-leaf-600' : 'border-leaf-200 text-slate-600 hover:border-leaf-400'}`}>{t(p.key)}</button>
                ))}
              </div>
            </div>
            {user.targets && (
              <p className="mt-4 text-sm font-semibold text-slate-500 bg-leaf-50/90 border border-leaf-100 rounded-2xl px-4 py-3">
                {t('profile.targetsPrefix')} <b className="text-leaf-900">{fmt(user.targets.calories)} kcal</b> · {t('profile.targetsUnit', { p: fmt(user.targets.protein), c: fmt(user.targets.carbs), f: fmt(user.targets.fat), fi: fmt(user.targets.fiber), w: fmt(user.targets.waterMl) })}
              </p>
            )}
            <button onClick={() => void save()} disabled={busy} className={`${primaryBtn} mt-4 py-3 px-6`}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} {t('profile.saveBtn')}
            </button>
          </section>

          {loadingLists ? <Spinner label={t('profile.loadingFoods')} /> : (
            <>
              <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-6">
                <h2 className="font-extrabold text-leaf-950 flex items-center gap-2"><Apple className="w-5 h-5 text-leaf-600" /> {t('profile.myFoods')} <span className="text-xs font-bold text-slate-400">({myFoods.length})</span></h2>
                {myFoods.length === 0 ? (
                  <p className="text-sm text-slate-500 mt-3">{t('profile.myFoodsEmptyA')}<button onClick={() => onNavigate('foods')} className="font-bold text-leaf-700 underline underline-offset-2">{t('profile.myFoodsEmptyLink')}</button>{t('profile.myFoodsEmptyB')}</p>
                ) : (
                  <ul className="mt-3 divide-y divide-leaf-50">
                    {myFoods.map(f => (
                      <li key={f.id} className="flex items-center gap-3 py-2.5">
                        <button onClick={() => onNavigate('food_detail', f.slug || f.id)} className="flex-1 min-w-0 text-left">
                          <span className="block text-sm font-bold text-leaf-950 truncate">{f.name}</span>
                          <span className="block text-[11px] text-slate-400">{fmt(f.nutrients.calories)} kcal / 100 g · {f.category}</span>
                        </button>
                        {f.verified ? <VerifiedBadge /> : <span className="text-[10px] font-bold uppercase bg-amber-50/90 text-amber-700 border border-amber-100 px-2 py-0.5 rounded-full">{t('profile.awaiting')}</span>}
                        {f.isOrganic && <OrganicBadge />}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-6">
                <h2 className="font-extrabold text-leaf-950 flex items-center gap-2"><UtensilsCrossed className="w-5 h-5 text-leaf-600" /> {t('profile.myRecipes')} <span className="text-xs font-bold text-slate-400">({myRecipes.length})</span></h2>
                {myRecipes.length === 0 ? (
                  <p className="text-sm text-slate-500 mt-3">{t('profile.myRecipesEmptyA')}<button onClick={() => onNavigate('recipes')} className="font-bold text-leaf-700 underline underline-offset-2">{t('profile.myRecipesEmptyLink')}</button>{t('profile.myRecipesEmptyB')}</p>
                ) : (
                  <ul className="mt-3 divide-y divide-leaf-50">
                    {myRecipes.map(r => (
                      <li key={r.id}>
                        <button onClick={() => onNavigate('recipe_detail', r.slug || r.id)} className="w-full flex items-center gap-3 py-2.5 text-left group">
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm font-bold text-leaf-950 truncate group-hover:text-leaf-700">{r.name}</span>
                            <span className="block text-[11px] text-slate-400">{t('profile.recipeMeta', { kcal: fmt(r.nutrientsPerServing?.calories), min: r.timeMinutes, n: r.servings })}</span>
                          </span>
                          <ShieldCheck className="w-4 h-4 text-leaf-500 shrink-0" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="bg-white border border-leaf-100 rounded-[24px] shadow-sm p-6">
                <h2 className="font-extrabold text-leaf-950 flex items-center gap-2"><Heart className="w-5 h-5 text-rose-500" /> {t('profile.favorites')} <span className="text-xs font-bold text-slate-400">({favorites.length})</span></h2>
                {favorites.length === 0 ? (
                  <p className="text-sm text-slate-500 mt-3">{t('profile.favoritesEmpty')}</p>
                ) : (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {favorites.map(f => (
                      <button key={f.id} onClick={() => onNavigate('food_detail', f.slug || f.id)} className="bg-leaf-50/90 hover:bg-leaf-100 border border-leaf-100 rounded-full pl-3 pr-3.5 py-2 text-xs font-bold text-leaf-900 transition">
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
