import React, { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { api, NUTRIENT_KEYS, NUTRIENT_META, type Food } from '../lib/api';
import { Modal, fieldCls, labelCls, primaryBtn, useToast } from './ui';
import { useLang, nutrientLabel } from '../i18n';
import { MapPin } from 'lucide-react';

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
  const { t, lang } = useLang();
  const isEdit = !!food;
  const [saving, setSaving] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [form, setForm] = useState({
    name: '', category: 'Custom', servingName: '100 g', servingGrams: '100',
    barcode: '', isOrganic: true, tags: '', description: ''
  });
  const [nutrients, setNutrients] = useState<Record<string, string>>({});
  const [regions, setRegions] = useState<string[]>([]);
  const [provinceOptions, setProvinceOptions] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (!open) return;
    if (provinceOptions.length === 0) {
      api.geography.provinces().then(r => setProvinceOptions(r.provinces || [])).catch(() => {});
    }
    if (food) {
      setForm({
        name: food.name, category: food.category, servingName: food.servingName,
        servingGrams: String(food.servingGrams || 100), barcode: food.barcode || '',
        isOrganic: !!food.isOrganic, tags: (food.tags || []).join(', '), description: food.description || ''
      });
      setRegions(food.regions || []);
      const n: Record<string, string> = {};
      for (const k of NUTRIENT_KEYS) n[k] = food.nutrients?.[k] ? String(food.nutrients[k]) : '';
      setNutrients(n);
    } else {
      setForm({ name: '', category: 'Custom', servingName: '100 g', servingGrams: '100', barcode: '', isOrganic: true, tags: '', description: '' });
      setNutrients({});
      setRegions([]);
    }
  }, [open, food?.id]);

  const allCategories = [...new Set([...(categories || []), ...DEFAULT_CATEGORIES])];

  const submit = async () => {
    if (!form.name.trim()) return toast(t('foodform.nameErr'), 'error');
    const n: Record<string, number> = {};
    for (const k of NUTRIENT_KEYS) n[k] = Number(nutrients[k]) || 0;
    if (!n.calories && !n.protein && !n.carbs && !n.fat) return toast(t('foodform.kcalErr'), 'error');
    const payload = {
      ...form,
      servingGrams: Math.max(1, Number(form.servingGrams) || 100),
      barcode: form.barcode.trim() || null,
      tags: form.tags.split(',').map(x => x.trim()).filter(Boolean),
      regions,
      nutrients: n
    };
    setSaving(true);
    try {
      const res = isEdit
        ? await api.foods.update(food!.id, payload)
        : await api.foods.create(payload);
      toast(isEdit ? t('foodform.savedEdit') : t('foodform.savedCreate'));
      onSaved(res.food);
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    } finally { setSaving(false); }
  };

  const shownKeys = showAll ? NUTRIENT_KEYS : MAIN_KEYS;

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? t('foodform.editT') : t('foodform.createT')} subtitle={t('foodform.sub')} wide>
      <div className="space-y-3">
        <div>
          <label className={labelCls}>{t('foodform.name')}</label>
          <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder={t('foodform.namePh')} className={fieldCls} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>{t('foodform.category')}</label>
            <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className={fieldCls}>
              {allCategories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t('foodform.barcode')}</label>
            <input value={form.barcode} onChange={e => setForm(f => ({ ...f, barcode: e.target.value }))} placeholder={t('foodform.barcodePh')} className={`${fieldCls} font-mono`} />
          </div>
          <div>
            <label className={labelCls}>{t('foodform.servingName')}</label>
            <input value={form.servingName} onChange={e => setForm(f => ({ ...f, servingName: e.target.value }))} placeholder={t('foodform.servingNamePh')} className={fieldCls} />
          </div>
          <div>
            <label className={labelCls}>{t('foodform.servingG')}</label>
            <input type="number" min="1" value={form.servingGrams} onChange={e => setForm(f => ({ ...f, servingGrams: e.target.value }))} className={fieldCls} />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold uppercase tracking-wide text-slate-500">{t('foodform.per100')}</label>
            <button onClick={() => setShowAll(v => !v)} className="text-xs font-bold text-leaf-700 hover:text-leaf-600">
              {showAll ? t('foodform.showEssential') : t('foodform.showAll')}
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {shownKeys.map(k => (
              <div key={k}>
                <label className={labelCls}>{nutrientLabel(k, lang)} <span className="normal-case font-semibold text-slate-400">({NUTRIENT_META[k].unit})</span></label>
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
            <label className={labelCls}>{t('foodform.tags')}</label>
            <input value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder={t('foodform.tagsPh')} className={fieldCls} />
          </div>
          <label className="flex items-end gap-2.5 pb-1 cursor-pointer select-none">
            <input type="checkbox" checked={form.isOrganic} onChange={e => setForm(f => ({ ...f, isOrganic: e.target.checked }))} className="w-5 h-5 rounded accent-leaf-600" />
            <span className="text-sm font-bold text-slate-700">{t('foodform.organic')}</span>
          </label>
        </div>
        <div>
          <label className={labelCls}>{t('foodform.notes')}</label>
          <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={2} placeholder={t('foodform.notesPh')} className={fieldCls} />
        </div>
        <div className="bg-leaf-50/90 border border-leaf-100 rounded-2xl p-3.5">
          <label className={labelCls}><MapPin className="w-3.5 h-3.5 inline -mt-0.5 mr-1 text-leaf-600" />{t('foodform.regions')}</label>
          <p className="text-[11px] text-slate-400 mb-2">{t('foodform.regionsHint')}</p>
          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
            {provinceOptions.map(pr => {
              const on = regions.includes(pr.name);
              return (
                <button
                  key={pr.id} type="button"
                  onClick={() => setRegions(list => (on ? list.filter(x => x !== pr.name) : [...list, pr.name]))}
                  className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition ${on ? 'bg-leaf-600 text-white border-leaf-600' : 'bg-white border-leaf-200 text-slate-600 hover:border-leaf-400'}`}
                >{pr.name}</button>
              );
            })}
          </div>
          {regions.length === 0 && <p className="mt-2 text-[11px] font-bold text-leaf-700">{t('foodform.everywhere')}</p>}
        </div>
        <button onClick={() => void submit()} disabled={saving} className={`${primaryBtn} w-full py-3`}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {isEdit ? t('foodform.saveEdit') : t('foodform.saveCreate')}
        </button>
      </div>
    </Modal>
  );
};
