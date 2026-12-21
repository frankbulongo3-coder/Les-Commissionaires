import React, { useCallback, useEffect, useState } from 'react';
import { Bike, Package, XCircle } from 'lucide-react';
import { api, type MarketOrder } from '../lib/api';
import { useLang, type Lang } from '../i18n';
import { useToast, Spinner, EmptyState, primaryBtn, ghostBtn } from '../components/ui';
import { prettyDate } from '../lib/api';
import { money } from './StorePage';
import { statusChipClass } from './TrackOrderPage';
import type { NavigateFn } from '../components/Navbar';

export const MyOrdersPage: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { t, lang } = useLang() as { t: (k: string, p?: Record<string, string | number>) => string; lang: Lang };
  const toast = useToast();
  const [orders, setOrders] = useState<MarketOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const r = await api.market.mine();
      setOrders(r.orders || []);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const cancel = async (o: MarketOrder) => {
    try {
      await api.market.cancelOrder(o.id);
      toast(t('orders.cancelled'));
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : t('common.tryAgain'), 'error');
    }
  };

  if (loading) return <Spinner label={t('common.loading')} />;

  if (orders.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <EmptyState icon={<Package className="w-8 h-8" />} title={t('orders.empty')} text={t('orders.emptyText')}>
          <button onClick={() => onNavigate('market')} className={`${primaryBtn} mt-5`}>{t('orders.shopNow')}</button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      <h1 className="text-3xl font-black text-leaf-950 flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl mabi-gradient-bg text-white flex items-center justify-center shadow"><Package className="w-6 h-6" /></span>
        {t('orders.title')}
      </h1>

      <div className="mt-6 space-y-3">
        {orders.map(o => (
          <article key={o.id} className="bg-white border border-leaf-100 rounded-3xl p-5 shadow-sm animate-fade-up">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-lg font-black text-leaf-950 tracking-wide">{o.code}</p>
                <p className="text-xs text-slate-400">{o.storeName} · {prettyDate(o.createdAt, lang)}</p>
              </div>
              <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${statusChipClass(o.status)}`}>
                {t(`market.status.${o.status}`)}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-500 line-clamp-1">
              {o.items.map(it => `${it.name} ×${it.qty}`).join(', ')}
            </p>
            <div className="mt-3 pt-3 border-t border-leaf-50 flex flex-wrap items-center justify-between gap-3">
              <span className="font-black text-leaf-950">{money(o.total)} <span className="text-xs font-semibold text-slate-400">· {o.paymentMethod}</span></span>
              <div className="flex gap-2">
                {o.status === 'pending' && (
                  <button onClick={() => void cancel(o)} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50/90 text-sm font-bold px-3.5 py-2 transition">
                    <XCircle className="w-4 h-4" /> {t('orders.cancelBtn')}
                  </button>
                )}
                <button
                  onClick={() => onNavigate('track_order', o.code, `phone=${encodeURIComponent(o.customer.phone || '')}`)}
                  className={`${primaryBtn}`}
                >
                  <Bike className="w-4 h-4" /> {t('orders.trackBtn')}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <button onClick={() => onNavigate('market')} className={`${ghostBtn} mt-6`}>{t('orders.shopNow')}</button>
    </div>
  );
};
