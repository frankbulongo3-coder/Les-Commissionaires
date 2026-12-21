import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search, Plus, Clock3, Users, Gauge, Trash2, Pencil, Loader2, ArrowLeft,
  NotebookPen, CalendarDays, Minus, X, ChefHat
} from 'lucide-react';
import { api, fmt, scaleNutrients, todayStr, MEAL_LABELS, type Food, type Recipe } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  Modal, Spinner, EmptyState, useToast, primaryBtn, ghostBtn, fieldCls, labelCls
} from '../components/ui';
import type { NavigateFn } from '../components/Navbar';

// ---------------------------------------------------------------------------
// Recipe card
// ---------------------------------------------------------------------------
const RecipeCard: React.FC<{ recipe: Recipe; onOpen: () => void }> = ({ recipe, onOpen }) => (
  <button onClick={onOpen} className="text-left bg-white border border-leaf-100 hover:border-leaf-300 rounded-[24px] overflow-hidden transition hover:shadow-lg hover:-translate-y-0.5 group">
    <div className="relative h-36 overflow-hidden">
      <img src="/buddha-bowl.jpg" alt="" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
      <div className="absolute inset-0 bg-gradient-to-t from-leaf-950/55 to-transparent" />
      <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
        <h3 className="text-white font-extrabold leading-snug line-clamp-2 drop-shadow">{recipe.name}</h3>
      </div>
      <span className="absolute top-3 right-3 bg-white/95 text-leaf-800 text-[11px] font-extrabold px-2.5 py-1 rounded-full flex items-center gap-1">
        <Clock3 className="w-3.5 h-3.5" /> {recipe.timeMinutes} min
      </span>
    </div>
    <div className="p-4">
      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed min-h-[32px]">{recipe.description || 'A wholesome Mabi recipe.'}</p>
      <div className="flex flex-wrap gap-1.5 mt-2.5">
        {(recipe.tags || []).slice(0, 3).map(t => (
          <span key={t} className="text-[10px] font-bold uppercase tracking-wide bg-leaf-50 text-leaf-700 px-2 py-0.5 rounded-full">{t}</span>
        ))}
        <span className="text-[10px] font-bold uppercase tracking-wide bg-slate-50 text-slate-500 px-2 py-0.5 rounded-full">{recipe.difficulty}</span>
      </div>
      <div className="mt-3.5 pt-3 border-t border-leaf-50 flex items-center justify-between">
        <span className="text-sm font-bold text-slate-500 flex items-center gap-1"><Users className="w-4 h-4" /> {recipe.servings} servings</span>
        <span className="text-sm"><b className="text-leaf-950 text-base">{fmt(recipe.nutrientsPerServing?.calories)} </b><span className="text-[11px] font-bold text-slate-400">kcal / serving</span></span>
      </div>
      <div className="flex gap-3 text-[11px] font-semibold text-slate-400 mt-1">
        <span>P {fmt(recipe.nutrientsPerServing?.protein, 1)}g</span>
        <span>C {fmt(recipe.nutrientsPerServing?.carbs, 1)}g</span>
        <span>F {fmt(recipe.nutrientsPerServing?.fat, 1)}g</span>
        <span>Fiber {fmt(recipe.nutrientsPerServing?.fiber, 1)}g</span>
      </div>
    </div>
  </button>
);

// ---------------------------------------------------------------------------
// Recipe form (create + edit)
// ---------------------------------------------------------------------------
interface IngredientRow { foodId: string; grams: string }

const RecipeFormModal: React.FC<{
  open: boolean; onClose: () => void; recipe?: Recipe | null;
  onSaved: (r: Recipe) => void;
}> = ({ open, onClose, recipe, onSaved }) => {
  const toast = useToast();
  const [foods, setFoods] = useState<Food[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', instructions: '', servings: '2', timeMinutes: '30', difficulty: 'Easy', tags: '' });
  const [rows, setRows] = useState<IngredientRow[]>([{ foodId: '', grams: '100' }]);

  useEffect(() => {
    if (!open) return;
    api.foods.list({ limit: '300' }).then(r => setFoods(r.foods || [])).catch(() => {});
    if (recipe) {
      setForm({
        name: recipe.name, description: recipe.description || '', instructions: recipe.instructions || '',
        servings: String(recipe.servings || 1), timeMinutes: String(recipe.timeMinutes || 20),
        difficulty: recipe.difficulty || 'Easy', tags: (recipe.tags || []).join(', ')
      });
      setRows(recipe.ingredients?.length ? recipe.ingredients.map(i => ({ foodId: i.foodId, grams: String(i.grams) })) : [{ foodId: '', grams: '100' }]);
    } else {
      setForm({ name: '', description: '', instructions: '', servings: '2', timeMinutes: '30', difficulty: 'Easy', tags: '' });
      setRows([{ foodId: '', grams: '100' }]);
    }
  }, [open, recipe?.id]);

  const totals = useMemo(() => {
    const t: Record<string, number> = {};
    for (const row of rows) {
      const food = foods.find(f => f.id === row.foodId);
      const g = Number(row.grams) || 0;
      if (!food || !g) continue;
      const scaled = scaleNutrients(food.nutrients, g);
      for (const k of Object.keys(scaled)) t[k] = (t[k] || 0) + scaled[k];
    }
    const servings = Math.max(1, Number(form.servings) || 1);
    return {
      perServing: { calories: (t.calories || 0) / servings, protein: (t.protein || 0) / servings, carbs: (t.carbs || 0) / servings, fat: (t.fat || 0) / servings }
    };
  }, [rows, foods, form.servings]);

  const submit = async () => {
    if (!form.name.trim()) return toast('Give your recipe a name.', 'error');
    const ingredients = rows.filter(r => r.foodId && Number(r.grams) > 0).map(r => ({ foodId: r.foodId, grams: Number(r.grams) }));
    if (!ingredients.length) return toast('Add at least one ingredient.', 'error');
    const payload = {
      ...form,
      servings: Math.max(1, Number(form.servings) || 1),
      timeMinutes: Math.max(1, Number(form.timeMinutes) || 20),
      tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
      ingredients
    };
    setSaving(true);
    try {
      const res = recipe
        ? await api.recipes.update(recipe.id, payload)
        : await api.recipes.create(payload);
      toast(recipe ? 'Recipe updated.' : 'Recipe created — its macros are calculated from the database.');
      onSaved(res.recipe);
      onClose();
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not save recipe.', 'error'); }
    finally { setSaving(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={recipe ? 'Edit recipe' : 'Create a recipe'} subtitle="Pick foods from the verified database — Mabi calculates every nutrient for you." wide>
      <div className="space-y-3">
        <div>
          <label className={labelCls}>Recipe name *</label>
          <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Sunrise Mango Oats" className={fieldCls} />
        </div>
        <div>
          <label className={labelCls}>Short description</label>
          <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={2} placeholder="What makes it wholesome?" className={fieldCls} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div><label className={labelCls}>Servings</label><input type="number" min="1" value={form.servings} onChange={e => setForm(f => ({ ...f, servings: e.target.value }))} className={fieldCls} /></div>
          <div><label className={labelCls}>Minutes</label><input type="number" min="1" value={form.timeMinutes} onChange={e => setForm(f => ({ ...f, timeMinutes: e.target.value }))} className={fieldCls} /></div>
          <div>
            <label className={labelCls}>Difficulty</label>
            <select value={form.difficulty} onChange={e => setForm(f => ({ ...f, difficulty: e.target.value }))} className={fieldCls}>
              <option>Easy</option><option>Medium</option><option>Hard</option>
            </select>
          </div>
        </div>

        <div>
          <label className={labelCls}>Ingredients (total amounts for all servings)</label>
          <div className="space-y-2">
            {rows.map((row, i) => (
              <div key={i} className="flex gap-2 items-center">
                <select value={row.foodId} onChange={e => setRows(rs => rs.map((r, j) => (j === i ? { ...r, foodId: e.target.value } : r)))} className={`${fieldCls} flex-1`}>
                  <option value="">Choose a food…</option>
                  {foods.map(f => <option key={f.id} value={f.id}>{f.name}{f.isOrganic ? ' · organic' : ''}</option>)}
                </select>
                <input type="number" min="1" value={row.grams} onChange={e => setRows(rs => rs.map((r, j) => (j === i ? { ...r, grams: e.target.value } : r)))} className={`${fieldCls} w-24`} placeholder="g" />
                <button onClick={() => setRows(rs => rs.filter((_, j) => j !== i))} className="p-2 text-slate-400 hover:text-red-500 shrink-0" aria-label="Remove ingredient"><Minus className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
          <button onClick={() => setRows(rs => [...rs, { foodId: '', grams: '100' }])} className="mt-2 text-xs font-extrabold text-leaf-700 hover:text-leaf-600 flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Add ingredient
          </button>
          <div className="mt-3 bg-leaf-50 rounded-2xl px-4 py-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span className="font-bold text-slate-500">Per serving:</span>
            <span><b>{fmt(totals.perServing.calories)}</b> kcal</span>
            <span>P <b>{fmt(totals.perServing.protein, 1)}g</b></span>
            <span>C <b>{fmt(totals.perServing.carbs, 1)}g</b></span>
            <span>F <b>{fmt(totals.perServing.fat, 1)}g</b></span>
          </div>
        </div>

        <div>
          <label className={labelCls}>Tags (comma separated)</label>
          <input value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="vegan, meal-prep, high-protein" className={fieldCls} />
        </div>
        <div>
          <label className={labelCls}>Instructions (one step per line)</label>
          <textarea value={form.instructions} onChange={e => setForm(f => ({ ...f, instructions: e.target.value }))} rows={4} placeholder={"1. Chop...\n2. Cook..."} className={fieldCls} />
        </div>
        <button onClick={() => void submit()} disabled={saving} className={`${primaryBtn} w-full py-3`}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} {recipe ? 'Save recipe' : 'Create recipe'}
        </button>
      </div>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// List page
// ---------------------------------------------------------------------------
export const RecipesPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { user } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('All');
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (query.trim()) params.q = query.trim();
      if (tag !== 'All') params.tag = tag;
      const res = await api.recipes.list(params);
      setRecipes(res.recipes || []);
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not load recipes.', 'error'); }
    finally { setLoading(false); }
  }, [query, tag, toast]);

  useEffect(() => { const t = setTimeout(load, query ? 250 : 0); return () => clearTimeout(t); }, [load, query]);

  const allTags = useMemo(() => [...new Set(recipes.flatMap(r => r.tags || []))].sort(), [recipes]);

  const openCreate = () => {
    if (!user) { toast('Log in or continue as guest to create recipes.', 'error'); onNavigate('login'); return; }
    setFormOpen(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-leaf-600">Organic recipes</p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-black text-leaf-950">Cook well, track automatically</h1>
          <p className="mt-2 text-slate-600 max-w-2xl">Every Mabi recipe's calories and macros are calculated from verified ingredients — log a serving to your diary in one tap.</p>
        </div>
        <button onClick={openCreate} className={primaryBtn}><Plus className="w-4 h-4" /> Create recipe</button>
      </div>

      <div className="mt-6 relative max-w-xl">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search recipes or tags…" className="w-full rounded-2xl border border-leaf-200 bg-white pl-11 pr-4 py-3 text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-leaf-500/40 focus:border-leaf-500" />
      </div>
      {allTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {['All', ...allTags].map(t => (
            <button key={t} onClick={() => setTag(t)} className={`px-3.5 py-2 rounded-full text-xs font-bold border transition ${tag === t ? 'bg-leaf-600 text-white border-leaf-600' : 'bg-white border-leaf-200 text-slate-600 hover:border-leaf-400'}`}>{t}</button>
          ))}
        </div>
      )}

      {loading ? <Spinner label="Loading recipes…" /> : recipes.length === 0 ? (
        <div className="mt-6">
          <EmptyState icon={<ChefHat className="w-7 h-7" />} title="No recipes found" text="Try another search — or create the first recipe for it!"
          >
            <button onClick={openCreate} className={primaryBtn}><Plus className="w-4 h-4" /> Create recipe</button>
          </EmptyState>
        </div>
      ) : (
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {recipes.map(r => <RecipeCard key={r.id} recipe={r} onOpen={() => onNavigate('recipe_detail', r.slug || r.id)} />)}
        </div>
      )}

      <RecipeFormModal open={formOpen} onClose={() => setFormOpen(false)} onSaved={r => onNavigate('recipe_detail', r.slug || r.id)} />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Detail page
// ---------------------------------------------------------------------------
export const RecipeDetailPage: React.FC<{ recipeId: string; onNavigate: NavigateFn }> = ({ recipeId, onNavigate }) => {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [meal, setMeal] = useState('lunch');
  const [servings, setServings] = useState(1);
  const [logging, setLogging] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmedDelete, setConfirmedDelete] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await api.recipes.get(recipeId);
        setRecipe(res.recipe);
      } catch (e) { setError(e instanceof Error ? e.message : 'Recipe not found.'); }
      finally { setLoading(false); }
    })();
  }, [recipeId]);

  if (loading) return <div className="max-w-5xl mx-auto px-4 py-10"><Spinner label="Loading recipe…" /></div>;
  if (!recipe) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <EmptyState title="Recipe not found" text={error || undefined}>
          <button onClick={() => onNavigate('recipes')} className={primaryBtn}>All recipes</button>
        </EmptyState>
      </div>
    );
  }

  const canEdit = !!user && ((recipe as any).ownerId === (user as any).id || isAdmin);
  const perServing = recipe.nutrientsPerServing || {};
  const scaled = useMemo(() => {
    const out: Record<string, number> = {};
    for (const k of Object.keys(perServing)) out[k] = (perServing[k] || 0) * servings;
    return out;
  }, [perServing, servings]);

  const logToDiary = async () => {
    if (!user) { toast('Log in or continue as guest to log this recipe.', 'error'); onNavigate('login'); return; }
    setLogging(true);
    try {
      await api.recipes.logToDiary(recipe.id, { date: todayStr(), meal, servings });
      toast(`Logged ${servings} serving${servings === 1 ? '' : 's'} to ${MEAL_LABELS[meal]}.`);
      onNavigate('diary', undefined, `date=${todayStr()}`);
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not log recipe.', 'error'); }
    finally { setLogging(false); }
  };

  const removeRecipe = async () => {
    try {
      await api.recipes.remove(recipe.id);
      toast('Recipe deleted.');
      onNavigate('recipes');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not delete recipe.', 'error'); }
  };

  const steps = (recipe.instructions || '').split('\n').map(s => s.trim()).filter(Boolean);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
      <button onClick={() => onNavigate('recipes')} className="flex items-center gap-1.5 text-sm font-bold text-leaf-700 hover:text-leaf-600">
        <ArrowLeft className="w-4 h-4" /> All recipes
      </button>

      <div className="mt-5 grid lg:grid-cols-[1fr_380px] gap-6 items-start">
        <div>
          <div className="relative rounded-[28px] overflow-hidden shadow-lg">
            <img src="/buddha-bowl.jpg" alt={recipe.name} className="w-full h-64 sm:h-80 object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-leaf-950/80 via-leaf-950/20 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-6">
              <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight">{recipe.name}</h1>
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {(recipe.tags || []).map(t => <span key={t} className="text-[10px] font-bold uppercase tracking-wide bg-white/20 text-white px-2 py-0.5 rounded-full backdrop-blur">{t}</span>)}
                <span className="text-[10px] font-bold uppercase tracking-wide bg-lime-400 text-leaf-950 px-2 py-0.5 rounded-full">{recipe.difficulty}</span>
              </div>
            </div>
          </div>

          {recipe.description && <p className="mt-5 text-slate-600 leading-relaxed">{recipe.description}</p>}

          <div className="grid grid-cols-3 gap-3 mt-5">
            {[
              [Clock3, `${recipe.timeMinutes} min`, 'Total time'],
              [Users, `${recipe.servings}`, 'Servings in recipe'],
              [Gauge, `${fmt(perServing.fiber, 1)} g`, 'Fiber / serving']
            ].map(([Icon, v, l]: any) => (
              <div key={l} className="bg-white border border-leaf-100 rounded-2xl py-4 text-center">
                <Icon className="w-5 h-5 mx-auto text-leaf-600" />
                <p className="font-extrabold text-leaf-950 mt-1.5">{v}</p>
                <p className="text-[11px] font-bold text-slate-400">{l}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 bg-white border border-leaf-100 rounded-[24px] p-6 shadow-sm">
            <h2 className="font-extrabold text-leaf-950 text-lg">Ingredients</h2>
            <p className="text-xs text-slate-400 mt-0.5">Totals for {recipe.servings} servings · {fmt(recipe.totalGrams)} g</p>
            <ul className="mt-4 divide-y divide-leaf-50">
              {(recipe.ingredients || []).map(ing => (
                <li key={ing.foodId + ing.foodName} className="flex items-center justify-between gap-3 py-2.5">
                  <button onClick={() => onNavigate('food_detail', ing.foodSlug || ing.foodId)} className="text-sm font-bold text-leaf-900 hover:text-leaf-600 text-left truncate">
                    {ing.foodName}
                  </button>
                  <span className="text-sm font-extrabold text-slate-500 shrink-0">{fmt(ing.grams)} g</span>
                </li>
              ))}
            </ul>
          </div>

          {steps.length > 0 && (
            <div className="mt-5 bg-white border border-leaf-100 rounded-[24px] p-6 shadow-sm">
              <h2 className="font-extrabold text-leaf-950 text-lg">Method</h2>
              <ol className="mt-4 space-y-3.5">
                {steps.map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="w-7 h-7 shrink-0 rounded-full mabi-gradient-bg text-white text-xs font-black flex items-center justify-center">{i + 1}</span>
                    <p className="text-sm text-slate-600 leading-relaxed pt-1">{s.replace(/^\d+[.)]\s*/, '')}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {canEdit && (
            <div className="mt-5 flex flex-wrap gap-2">
              <button onClick={() => setEditOpen(true)} className={ghostBtn}><Pencil className="w-4 h-4" /> Edit recipe</button>
              {!confirmedDelete ? (
                <button onClick={() => setConfirmedDelete(true)} className="inline-flex items-center gap-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-sm font-bold px-4 py-2.5 transition">
                  <Trash2 className="w-4 h-4" /> Delete recipe
                </button>
              ) : (
                <span className="inline-flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  <span className="text-xs font-bold text-red-700">Really delete?</span>
                  <button onClick={() => void removeRecipe()} className="text-xs font-extrabold bg-red-600 text-white px-2.5 py-1.5 rounded-lg">Yes, delete</button>
                  <button onClick={() => setConfirmedDelete(false)} className="text-xs font-extrabold text-slate-500 px-2 py-1.5">Keep</button>
                </span>
              )}
            </div>
          )}
        </div>

        <aside className="bg-leaf-950 text-white rounded-[28px] p-6 shadow-xl lg:sticky lg:top-24">
          <h2 className="font-extrabold text-lg flex items-center gap-2"><NotebookPen className="w-5 h-5 text-lime-300" /> Nutrition per serving</h2>
          <div className="grid grid-cols-2 gap-2 mt-4">
            {([
              ['Calories', perServing.calories, 'kcal'], ['Protein', perServing.protein, 'g'],
              ['Carbs', perServing.carbs, 'g'], ['Fat', perServing.fat, 'g'],
              ['Fiber', perServing.fiber, 'g'], ['Sugar', perServing.sugar, 'g']
            ] as const).map(([label, v, unit]) => (
              <div key={label} className="bg-white/10 rounded-2xl py-3 px-2 text-center">
                <p className="font-extrabold leading-none">{fmt(v, label === 'Calories' ? 0 : 1)} <span className="text-[10px] text-white/50">{unit}</span></p>
                <p className="text-[10px] font-bold text-white/60 mt-1">{label}</p>
              </div>
            ))}
          </div>

          <div className="mt-5">
            <label className="block text-[11px] font-bold uppercase tracking-wide text-leaf-100/60 mb-1.5">Servings to log</label>
            <div className="flex items-center gap-2">
              <button onClick={() => setServings(s => Math.max(0.5, Math.round((s - 0.5) * 2) / 2))} className="w-10 h-11 rounded-xl bg-white/10 flex items-center justify-center hover:bg-white/20 active:scale-90 transition" aria-label="Fewer servings"><Minus className="w-4 h-4" /></button>
              <input type="number" min="0.5" step="0.5" value={servings} onChange={e => setServings(Math.max(0, Number(e.target.value) || 0.5))} className="flex-1 min-w-0 rounded-xl bg-white/10 border border-white/15 px-3 py-2.5 text-center font-extrabold focus:outline-none focus:ring-2 focus:ring-lime-400/60" />
              <button onClick={() => setServings(s => s + 0.5)} className="w-10 h-11 rounded-xl bg-white/10 flex items-center justify-center hover:bg-white/20 active:scale-90 transition" aria-label="More servings"><Plus className="w-4 h-4" /></button>
            </div>
          </div>
          <div className="mt-4">
            <label className="block text-[11px] font-bold uppercase tracking-wide text-leaf-100/60 mb-1.5">Meal (today)</label>
            <div className="grid grid-cols-4 gap-1.5">
              {Object.entries(MEAL_LABELS).map(([k, label]) => (
                <button key={k} onClick={() => setMeal(k)} className={`px-1 py-2 rounded-xl text-[11px] font-bold border transition ${meal === k ? 'bg-lime-400 text-leaf-950 border-lime-400' : 'border-white/20 text-white/80 hover:border-white/50'}`}>{label}</button>
              ))}
            </div>
          </div>
          <p className="mt-4 text-center text-sm font-bold text-lime-200">
            {fmt(scaled.calories)} kcal · P {fmt(scaled.protein, 1)}g · C {fmt(scaled.carbs, 1)}g · F {fmt(scaled.fat, 1)}g
          </p>
          <button onClick={() => void logToDiary()} disabled={logging} className="mt-3 w-full bg-lime-400 hover:bg-lime-300 text-leaf-950 font-extrabold py-3.5 rounded-2xl transition disabled:opacity-60 flex items-center justify-center gap-2">
            {logging ? <Loader2 className="w-4 h-4 animate-spin" /> : <NotebookPen className="w-5 h-5" />}
            Log to {MEAL_LABELS[meal]}
          </button>
          <button onClick={() => onNavigate('planner', undefined, `recipe=${recipe.slug || recipe.id}`)} className="mt-2.5 w-full border border-white/25 hover:bg-white/10 font-bold py-3 rounded-2xl transition flex items-center justify-center gap-2 text-sm">
            <CalendarDays className="w-4 h-4" /> Plan it this week
          </button>
        </aside>
      </div>

      <RecipeFormModal open={editOpen} onClose={() => setEditOpen(false)} recipe={recipe} onSaved={r => setRecipe(r)} />
    </div>
  );
};
