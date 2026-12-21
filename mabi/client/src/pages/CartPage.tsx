import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Trash2, ShoppingBasket, Truck } from 'lucide-react';
import { api, type Store, type StoreProduct } from '../lib/api';
import { useLang } from '../i18n';
import { Spinner, EmptyState, primaryBtn, ghostBtn } from '../components/ui';
import { useCart } from '../context/CartContext';
import { money } from './StorePage';
import type { NavigateFn } from '../components/Navbar';

interface StoreCart {
  store: Store;
  lines: { product: StoreProduct; qty: number }[];
  subtotal: number;
  count: number;
}

export const CartPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { t } = useLang();
  const { cart, storeIds, setQty, itemsOf } = useCart();
  const [data, setData] = useState<Record<string, { store: Store; products: Map<string, StoreProduct> }>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all(storeIds.map(async id => {
      try {
        const r = await api.market.store(id);
        const products = new Map<string, StoreProduct>((r.products || []).map((p: StoreProduct) => [p.id, p]));
        return [id, { store: r.store as Store, products }] as const;
      } catch {
        return [id, null] as const;
      }
    })).then(entries => {
      if (!alive) return;
      const next: Record<string, { store: Store; products: Map<string, StoreProduct> }> = {};
      for (const [id, v] of entries) if (v) next[id] = v;
      setData(next);
      setLoading(false);
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeIds.join(',')]);

  const groups: StoreCart[] = useMemo(() => storeIds.flatMap(id => {
    const entry = data[id];
    if (!entry) return [];
    const lines = itemsOf(id)
      .map(it => ({ product: entry.products.get(it.productId), qty: it.qty }))
      .filter((l): l is { product: StoreProduct; qty: number } => !!l.product);
    if (lines.length === 0) return [];
    return [{
      store: entry.store,
      lines,
      subtotal: lines.reduce((s, l) => s + l.product.price * l.qty, 0),
      count: lines.reduce((s, l) => s + l.qty, 0)
    }];
  }), [storeIds, data, itemsOf, cart]);

  if (loading && storeIds.length > 0) return <Spinner label={t('common.loading')} />;

  if (groups.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <EmptyState icon={<ShoppingBasket className="w-8 h-8" />} title={t('market.cartEmpty')} text={t('market.cartEmptyText')}>
          <button onClick={() => onNavigate('market')} className={`${primaryBtn} mt-5`}>{t('market.browseMarket')}</button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      <h1 className="text-3xl font-black text-leaf-950 flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl mabi-gradient-bg text-white flex items-center justify-center shadow">
          <ShoppingBasket className="w-6 h-6" />
        </span>
        {t('market.cartTitle')}
      </h1>

      <div className="mt-6 space-y-5">
        {groups.map(g => (
          <section key={g.store.id} className="bg-white border border-leaf-100 rounded-3xl shadow-sm overflow-hidden animate-fade-up">
            <header className="px-5 py-4 bg-leaf-50/90 border-b border-leaf-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-black text-leaf-950">{g.store.name}</h2>
                <p className="text-xs text-slate-500">{g.store.city}, {g.store.province} · {t('market.itemsCount', { n: g.count })}</p>
              </div>
              <button onClick={() => onNavigate('checkout', g.store.id)} className={`${primaryBtn}`}>
                <Truck className="w-4 h-4" /> {t('market.checkoutBtn')}
              </button>
            </header>
            <ul className="divide-y divide-leaf-50">
              {g.lines.map(({ product, qty }) => (
                <li key={product.id} className="px-5 py-3.5 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-leaf-950 truncate">{product.name}</p>
                    <p className="text-xs text-slate-400">{money(product.price)} / {t('market.perServing')}</p>
                  </div>
                  <div className="inline-flex items-center gap-1 bg-leaf-50/90 border border-leaf-200 rounded-xl p-1">
                    <button onClick={() => setQty(g.store.id, product.id, qty - 1)} className="w-8 h-8 rounded-lg bg-white border border-leaf-200 flex items-center justify-center text-leaf-800 hover:bg-leaf-100" aria-label="-">
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="min-w-[28px] text-center font-black text-leaf-950">{qty}</span>
                    <button onClick={() => setQty(g.store.id, product.id, Math.min(product.stock, qty + 1))} disabled={qty >= product.stock} className="w-8 h-8 rounded-lg bg-white border border-leaf-200 flex items-center justify-center text-leaf-800 hover:bg-leaf-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:opacity-90 disabled:cursor-not-allowed" aria-label="+">
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <span className="w-20 text-right font-black text-leaf-950">{money(product.price * qty)}</span>
                  <button onClick={() => setQty(g.store.id, product.id, 0)} className="text-slate-300 hover:text-red-500 transition p-1" aria-label={t('market.remove')}>
                    <Trash2 className="w-4.5 h-4.5" />
                  </button>
                </li>
              ))}
            </ul>
            <footer className="px-5 py-3.5 bg-leaf-50/90 flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-500">{t('market.subtotal')}</span>
              <span className="font-black text-leaf-950 text-base">{money(g.subtotal)}</span>
            </footer>
          </section>
        ))}
      </div>

      <button onClick={() => onNavigate('market')} className={`${ghostBtn} mt-6`}>{t('market.backToMarket')}</button>
    </div>
  );
};
