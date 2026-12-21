import React, { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { api, NUTRIENT_KEYS, NUTRIENT_META, type Food } from '../lib/api';
import { Modal, fieldCls, labelCls, primaryBtn, useToast } from './ui';

const DEFAULT_CATEGORIES = ['Vegetables', 'Fruits', 'Grains & Cereals', 'Legumes & Nuts', 'Dairy & Eggs', 'Proteins', 'Healthy Fats', 'Drinks', 'Custom'];
const MAIN_KEYS = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium', 'potassium'];

interface Props {
  open: boolean;
  onClose: () => void;
  food?: Food | null;
  categories?: string[];
  onSaved: (food: Food) => void;
}

export const FoodFormModal: React.FC<Props> = ({ open, onClose, food, categories, onSaved }) => {
  const toast = useToast();
  const isEdit = !!food;
  const [saving, setSaving] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [form, setForm] = useState({
    name: '', category: 'Custom', servingName: '100 g', servingGrams: '100',
    barcode: '', isOrganic: true, tags: '', description: ''
  });
  const [nutrients, setNutrients] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    if (food) {
      setForm({
        name: food.name, category: food.category, servingName: food.servingName,
        servingGrams: String(food.servingGrams || 100), barcode: food.barcode || '',
        isOrganic: !!food.isOrganic, tags: (food.tags || []).join(', '), description: food.description || ''
      });
      const n: Record<string, string> = {};
      for (const k of NUTRIENT_KEYS) n[k] = food.nutrients?.[k] ? String(food.nutrients[k]) : '';
      setNutrients(n);
    } else {
      setForm({ name: '', category: 'Custom', servingName: '100 g', servingGrams: '100', barcode: '', isOrganic: true, tags: '', description: '' });
      setNutrients({});
    }
  }, [open, food?.id]);

  const allCategories = [...new Set([...(categories || []), ...DEFAULT_CATEGORIES])];

  const submit = async () => {
    if (!form.name.trim()) return toast('Give the food a name.', 'error');
    const n: Record<string, number> = {};
    for (const k of NUTRIENT_KEYS) n[k] = Number(nutrients[k]) || 0;
    if (!n.calories && !n.protein && !n.carbs && !n.fat) return toast('Enter at least calories per 100 g.', 'error');
    const payload = {
      ...form,
      servingGrams: Math.max(1, Number(form.servingGrams) || 100),
      barcode: form.barcode.trim() || null,
      tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
      nutrients: n
    };
    setSaving(true);
    try {
      const res = isEdit
        ? await api.foods.update(food!.id, payload)
        : await api.foods.create(payload);
      toast(isEdit ? 'Food updated.' : 'Custom food saved. An admin can verify it any time.');
      onSaved(res.food);
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save food.', 'error');
    } finally { setSaving(false); }
  };

  const shownKeys = showAll ? NUTRIENT_KEYS : MAIN_KEYS;

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit food' : 'Add a custom food'} subtitle="Nutrients are per 100 grams. Custom foods show as “not verified yet” until an admin checks them." wide>
      <div className="space-y-3">
        <div>
          <label className={labelCls}>Food name *</label>
          <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Homemade granola, Organic" className={fieldCls} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Category</label>
            <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className={fieldCls}>
              {allCategories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Barcode (optional)</label>
            <input value={form.barcode} onChange={e => setForm(f => ({ ...f, barcode: e.target.value }))} placeholder=" digits on the pack" className={`${fieldCls} font-mono`} />
          </div>
          <div>
            <label className={labelCls}>Serving name</label>
            <input value={form.servingName} onChange={e => setForm(f => ({ ...f, servingName: e.target.value }))} placeholder="1 cup, 1 slice…" className={fieldCls} />
          </div>
          <div>
            <label className={labelCls}>Serving size (g)</label>
            <input type="number" min="1" value={form.servingGrams} onChange={e => setForm(f => ({ ...f, servingGrams: e.target.value }))} className={fieldCls} />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Nutrition per 100 g</label>
            <button onClick={() => setShowAll(v => !v)} className="text-xs font-bold text-leaf-700 hover:text-leaf-600">
              {showAll ? 'Show essential nutrients' : 'Show all 18 nutrients'}
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {shownKeys.map(k => (
              <div key={k}>
                <label className={labelCls}>{NUTRIENT_META[k].label} <span className="normal-case font-semibold text-slate-400">({NUTRIENT_META[k].unit})</span></label>
                <input
                  type="number" min="0" step="any" value={nutrients[k] || ''}
                  onChange={e => setNutrients(n => ({ ...n, [k]: e.target.value }))}
                  placeholder="0" className={fieldCls}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Tags (comma separated)</label>
            <input value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="protein, fiber-rich" className={fieldCls} />
          </div>
          <label className="flex items-end gap-2.5 pb-1 cursor-pointer select-none">
            <input type="checkbox" checked={form.isOrganic} onChange={e => setForm(f => ({ ...f, isOrganic: e.target.checked }))} className="w-5 h-5 rounded accent-leaf-600" />
            <span className="text-sm font-bold text-slate-700">Organically produced</span>
          </label>
        </div>
        <div>
          <label className={labelCls}>Notes (optional)</label>
          <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={2} placeholder="Where it's from, how it's prepared…" className={fieldCls} />
        </div>
        <button onClick={() => void submit()} disabled={saving} className={`${primaryBtn} w-full py-3`}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {isEdit ? 'Save changes' : 'Save custom food'}
        </button>
      </div>
    </Modal>
  );
};
