import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, MapPin, Clock, Minus, Plus, Search, ShoppingBasket, Store as StoreIcon } from 'lucide-react';
import { api, type Store, type StoreProduct } from '../lib/api';
import { useLang } from '../i18n';
import { useToast, Spinner, EmptyState, CategoryIcon, OrganicBadge, ghostBtn, fieldCls } from '../components/ui';
import { useCart } from '../context/CartContext';
import type { NavigateFn } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';

export const money = (n: number) => `$${Number(n || 0).toFixed(2)}`;

export const StorePage: React.FC<{ storeId: string; onNavigate: NavigateFn }> = ({ storeId, onNavigate }) => {
  const { t } = useLang();
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const { addItem, setQty, itemsOf } = useCart();
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api.market.store(storeId)
      .then(r => {
        if (!alive) return;
        setStore(r.store || null);
        setProducts(r.products || []);
      })
      .catch(() => { if (alive) { setStore(null); setProducts([]); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [storeId]);

  const categories = useMemo(() => [...new Set(products.map(p => p.category))].sort(), [products]);
  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return products.filter(p =>
      (!category || p.category === category) &&
      (!needle || p.name.toLowerCase().includes(needle))
    );
  }, [products, search, category]);

  const cartQty = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of itemsOf(storeId)) m.set(it.productId, it.qty);
    return m;
  }, [itemsOf, storeId]);
  const cartCount = [...cartQty.values()].reduce((a, b) => a + b, 0);

  const add = (p: StoreProduct) => {
    addItem(storeId, p.id, 1);
    toast(t('market.addedToCart', { name: p.name }));
  };

  if (loading) return <Spinner label={t('common.loading')} />;

  if (!store) {
    return (
      <EmptyState icon={<ShoppingBasket className="w-8 h-8" />} title={t('market.cartEmpty')} text={t('market.subtitle')}>
        <button onClick={() => onNavigate('market')} className={`${ghostBtn} mt-4`}>{t('market.backToMarket')}</button>
      </EmptyState>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-32">
      <button onClick={() => onNavigate('market')} className="inline-flex items-center gap-1.5 text-sm font-bold text-leaf-700 hover:text-leaf-900">
        <ArrowLeft className="w-4 h-4" /> {t('market.backToMarket')}
      </button>

      <div className="mt-4 bg-white border border-leaf-100 rounded-3xl p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-black text-leaf-950">{store.name}</h1>
          {(isAdmin || (user && store.ownerId === user.id)) && (
            <button onClick={() => onNavigate('owner')} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-bold px-4 py-2.5 transition shadow-sm">
              <StoreIcon className="w-4 h-4 text-amber-400" /> {t('nav.owner')}
            </button>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-500">
          <span className="inline-flex items-center gap-1.5"><MapPin className="w-4 h-4 text-leaf-600" />{store.address}{store.commune ? `, ${store.commune}` : ''} — {store.city}, {store.province}</span>
          <span className="inline-flex items-center gap-1.5"><Clock className="w-4 h-4 text-leaf-600" />{t('market.hours')}: {store.hours}</span>
          <span className="inline-flex items-center gap-1.5">⭐ {Number(store.rating || 0).toFixed(1)}</span>
        </div>
      </div>

      <div className="mt-5 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('market.searchProductPh')} className={`${fieldCls} pl-10`} />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button onClick={() => setCategory('')} className={`px-3.5 py-2 rounded-full text-sm font-bold whitespace-nowrap transition ${category === '' ? 'bg-leaf-600 text-white' : 'bg-white border border-leaf-200 text-leaf-900'}`}>
            {t('market.allCategories')}
          </button>
          {categories.map(c => (
            <button key={c} onClick={() => setCategory(c)} className={`px-3.5 py-2 rounded-full text-sm font-bold whitespace-nowrap transition ${category === c ? 'bg-leaf-600 text-white' : 'bg-white border border-leaf-200 text-leaf-900'}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {visible.map(p => {
          const qty = cartQty.get(p.id) || 0;
          const out = p.stock <= 0;
          return (
            <article key={p.id} className="bg-white border border-leaf-100 rounded-2xl p-4 shadow-sm flex flex-col animate-fade-up">
              <div className="flex items-start gap-3">
                <span className="w-11 h-11 rounded-xl bg-leaf-50/90 text-leaf-700 flex items-center justify-center shrink-0">
                  <CategoryIcon category={p.category} className="w-6 h-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-leaf-950 leading-snug">{p.name}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{p.servingName} · {p.servingGrams} g</p>
                  <div className="mt-1 flex items-center gap-2">
                    {p.isOrganic && <OrganicBadge />}
                    <span className={`text-[11px] font-bold ${out ? 'text-red-500' : 'text-leaf-600'}`}>
                      {out ? t('market.outOfStock') : `${t('market.inStock')} · ${p.stock}`}
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-leaf-50 flex items-center justify-between gap-2">
                <div>
                  <span className="text-lg font-black text-leaf-950">{money(p.price)}</span>
                  <span className="text-xs text-slate-400"> / {t('market.perServing')}</span>
                </div>
                {qty > 0 ? (
                  <div className="inline-flex items-center gap-1 bg-leaf-50/90 border border-leaf-200 rounded-xl p-1">
                    <button onClick={() => setQty(storeId, p.id, qty - 1)} className="w-8 h-8 rounded-lg bg-white border border-leaf-200 flex items-center justify-center text-leaf-800 hover:bg-leaf-100" aria-label="-">
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="min-w-[28px] text-center font-black text-leaf-950">{qty}</span>
                    <button onClick={() => add(p)} disabled={qty >= p.stock} className="w-8 h-8 rounded-lg bg-white border border-leaf-200 flex items-center justify-center text-leaf-800 hover:bg-leaf-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:opacity-90 disabled:cursor-not-allowed" aria-label="+">
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button onClick={() => add(p)} disabled={out} className="inline-flex items-center gap-1.5 rounded-xl bg-leaf-600 hover:bg-leaf-500 disabled:bg-slate-300 disabled:text-slate-600 disabled:opacity-90 disabled:cursor-not-allowed text-white text-sm font-bold px-4 py-2 transition active:scale-[0.97]">
                    <ShoppingBasket className="w-4 h-4" /> {t('market.addToCart')}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {cartCount > 0 && (
        <button
          onClick={() => onNavigate('cart')}
          className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-2 rounded-full bg-leaf-600 hover:bg-leaf-500 text-white font-bold text-sm px-6 py-3.5 shadow-xl transition active:scale-[0.97]"
        >
          <ShoppingBasket className="w-5 h-5" /> {t('market.viewCart')} ({cartCount})
        </button>
      )}
    </div>
  );
};
