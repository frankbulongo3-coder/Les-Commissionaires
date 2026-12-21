import React, { useEffect, useRef, useState } from 'react';
import {
  Home, Search, NotebookPen, UtensilsCrossed, CalendarDays, TrendingUp,
  Target, User, LogOut, Menu, X, ShieldCheck, ChevronDown, Leaf, ShoppingBasket, Package, Store as StoreIcon
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../i18n';
import { useCart } from '../context/CartContext';

export type NavigateFn = (tab: string, param?: string, query?: string) => void;

const LINKS: { tab: string; labelKey: string; icon: React.ReactNode }[] = [
  { tab: 'foods', labelKey: 'nav.foods', icon: <Search className="w-4 h-4" /> },
  { tab: 'diary', labelKey: 'nav.diary', icon: <NotebookPen className="w-4 h-4" /> },
  { tab: 'recipes', labelKey: 'nav.recipes', icon: <UtensilsCrossed className="w-4 h-4" /> },
  { tab: 'planner', labelKey: 'nav.planner', icon: <CalendarDays className="w-4 h-4" /> },
  { tab: 'progress', labelKey: 'nav.progress', icon: <TrendingUp className="w-4 h-4" /> },
  { tab: 'goals', labelKey: 'nav.goals', icon: <Target className="w-4 h-4" /> },
  { tab: 'market', labelKey: 'nav.market', icon: <ShoppingBasket className="w-4 h-4" /> },
  { tab: 'parcel', labelKey: 'nav.parcel', icon: <Package className="w-4 h-4" /> }
];

export const Logo: React.FC<{ onClick: () => void; light?: boolean }> = ({ onClick }) => (
  <button onClick={onClick} className="flex items-center shrink-0" aria-label="Mabi home">
    <img src="logo.png" alt="Mabi — eat healthy, eat organic" className="h-10 sm:h-11 w-auto object-contain" />
  </button>
);

export const Navbar: React.FC<{ currentTab: string; onNavigate: NavigateFn }> = ({ currentTab, onNavigate }) => {
  const { user, logout, isAdmin, isOwner } = useAuth();
  const { t, lang, setLang } = useLang();
  const { count: cartCount } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const initials = user ? user.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() : '';

  const go = (tab: string) => { setMenuOpen(false); setUserOpen(false); onNavigate(tab); };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-leaf-100 shadow-[0_1px_0_0_rgba(21,115,71,0.06)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          <Logo onClick={() => go('home')} />

          <nav className="hidden lg:flex items-center gap-1">
            {LINKS.map(l => (
              <button
                key={l.tab}
                onClick={() => go(l.tab)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition ${
                  currentTab === l.tab ? 'bg-leaf-50/90 text-leaf-800' : 'text-slate-600 hover:text-leaf-800 hover:bg-leaf-50/90'
                }`}
              >
                {l.icon}<span>{t(l.labelKey)}</span>
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                onClick={() => go('admin')}
                className={`hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition ${
                  currentTab === 'admin' ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-amber-50/90 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <ShieldCheck className="w-4 h-4" /> {t('nav.admin')}
              </button>
            )}

            <button
              onClick={() => go('cart')}
              className="relative w-10 h-10 rounded-xl border border-leaf-200 bg-white flex items-center justify-center text-leaf-800 hover:bg-leaf-50/90 transition"
              aria-label={t('market.cartTitle')}
            >
              <ShoppingBasket className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-leaf-600 text-white text-[10px] font-black flex items-center justify-center">{cartCount}</span>
              )}
            </button>

            {/* Language: FR / EN */}
            <div className="flex bg-leaf-50/90 border border-leaf-200 rounded-xl p-0.5" role="group" aria-label="Language / Langue">
              {(['fr', 'en'] as const).map(l => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold uppercase transition ${lang === l ? 'bg-leaf-600 text-white shadow-sm' : 'text-leaf-700 hover:text-leaf-900'}`}
                >{l}</button>
              ))}
            </div>

            {user ? (
              <div className="relative" ref={userRef}>
                <button
                  onClick={() => setUserOpen(v => !v)}
                  className="flex items-center gap-2 rounded-xl pl-1.5 pr-2.5 py-1.5 hover:bg-leaf-50/90 transition"
                >
                  <span className="w-8 h-8 rounded-full mabi-gradient-bg text-white text-xs font-extrabold flex items-center justify-center">{initials}</span>
                  <span className="hidden md:block text-left leading-tight">
                    <span className="block text-xs font-bold text-leaf-950 max-w-[110px] truncate">{user.name}</span>
                    <span className="block text-[10px] font-semibold text-leaf-600 capitalize">{user.plan === 'plus' ? t('nav.plusPlan') : user.role === 'owner' ? t('admin.roleOwner') : user.role === 'guest' ? t('nav.guestAccount') : t('nav.freePlan')}</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition ${userOpen ? 'rotate-180' : ''}`} />
                </button>
                {userOpen && (
                  <div className="animate-pop absolute right-0 top-full mt-2 w-56 bg-white border border-leaf-100 rounded-2xl shadow-xl py-2 z-50">
                    <div className="px-4 py-2 border-b border-leaf-50">
                      <p className="text-sm font-bold text-leaf-950 truncate">{user.name}</p>
                      <p className="text-xs text-slate-400 truncate">{user.email}</p>
                    </div>
                    <button onClick={() => go('profile')} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-leaf-50/90 hover:text-leaf-800">
                      <User className="w-4 h-4" /> {t('nav.myProfile')}
                    </button>
                    <button onClick={() => go('diary')} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-leaf-50/90 hover:text-leaf-800">
                      <NotebookPen className="w-4 h-4" /> {t('nav.todayDiary')}
                    </button>
                    <button onClick={() => go('my_orders')} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-leaf-50/90 hover:text-leaf-800">
                      <Package className="w-4 h-4" /> {t('orders.title')}
                    </button>
                    <button onClick={() => go('owner')} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-amber-50/90">
                      <StoreIcon className="w-4 h-4 text-amber-600" /> {t('nav.owner')}
                      {isOwner && <span className="ml-auto text-[10px] font-black px-1.5 py-0.5 rounded-full bg-slate-950 text-amber-400">{t('admin.roleOwner')}</span>}
                    </button>
                    {isAdmin && (
                      <button onClick={() => go('admin')} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-amber-700 hover:bg-amber-50/90">
                        <ShieldCheck className="w-4 h-4" /> {t('nav.admin')}
                      </button>
                    )}
                    <button
                      onClick={() => { setUserOpen(false); logout(); go('home'); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50/90 border-t border-leaf-50"
                    >
                      <LogOut className="w-4 h-4" /> {t('nav.logout')}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <button onClick={() => go('login')} className="hidden sm:block text-sm font-bold text-leaf-800 hover:text-leaf-600 px-3 py-2">
                  {t('nav.login')}
                </button>
                <button onClick={() => go('register')} className="mabi-gradient-bg text-white text-sm font-bold px-4 py-2.5 rounded-xl shadow-sm hover:brightness-105 active:scale-[0.98] transition">
                  {t('nav.freeAccount')}
                </button>
              </>
            )}

            <button
              onClick={() => setMenuOpen(v => !v)}
              className="lg:hidden p-2.5 rounded-xl hover:bg-leaf-50/90 text-slate-600"
              aria-label="Menu"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {menuOpen && (
        <nav className="lg:hidden border-t border-leaf-100 bg-white/95 px-4 py-3 space-y-1">
          <button onClick={() => go('home')} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-leaf-50/90">
            <Home className="w-4 h-4 text-leaf-600" /> {t('nav.menuHome')}
          </button>
          {LINKS.map(l => (
            <button key={l.tab} onClick={() => go(l.tab)} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-leaf-50/90">
              <span className="text-leaf-600">{l.icon}</span> {t(l.labelKey)}
            </button>
          ))}
          <button onClick={() => go('owner')} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-950 bg-amber-50/90 border border-amber-100 hover:bg-amber-100">
            <StoreIcon className="w-4 h-4 text-amber-600" /> {t('nav.owner')}
          </button>
          {user ? (
            <button onClick={() => go('profile')} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-leaf-50/90">
              <User className="w-4 h-4 text-leaf-600" /> {t('nav.myProfileShort')}
            </button>
          ) : (
            <button onClick={() => go('login')} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-leaf-50/90">
              <User className="w-4 h-4 text-leaf-600" /> {t('nav.loginRegister')}
            </button>
          )}
          <div className="flex items-center gap-2 px-3 pt-2 pb-1 text-[11px] font-semibold text-leaf-700">
            <Leaf className="w-3.5 h-3.5" /> {t('nav.taglineShort')}
          </div>
        </nav>
      )}
    </header>
  );
};

export const BottomNav: React.FC<{ currentTab: string; onNavigate: NavigateFn }> = ({ currentTab, onNavigate }) => {
  const { t } = useLang();
  const items = [
    { tab: 'home', labelKey: 'bottom.home', icon: Home },
    { tab: 'foods', labelKey: 'bottom.foods', icon: Search },
    { tab: 'diary', labelKey: 'bottom.diary', icon: NotebookPen },
    { tab: 'market', labelKey: 'bottom.market', icon: ShoppingBasket },
    { tab: 'progress', labelKey: 'bottom.progress', icon: TrendingUp }
  ];
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur border-t border-leaf-100 pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5">
        {items.map(item => {
          const active = currentTab === item.tab;
          const Icon = item.icon;
          const isCenter = item.tab === 'diary';
          return (
            <button
              key={item.tab}
              onClick={() => onNavigate(item.tab)}
              className={`relative flex flex-col items-center justify-center py-2 gap-0.5 text-[10px] font-bold transition active:scale-95 ${
                active ? 'text-leaf-700' : 'text-slate-400 hover:text-leaf-600'
              }`}
            >
              {isCenter ? (
                <span className={`w-10 h-10 -mt-4 rounded-full flex items-center justify-center text-white shadow-lg ring-4 ring-leaf-50 ${active ? 'mabi-gradient-bg' : 'bg-leaf-600'}`}>
                  <Icon className="w-5 h-5" />
                </span>
              ) : (
                <Icon className="w-5 h-5" />
              )}
              <span>{t(item.labelKey)}</span>
              {active && !isCenter && <span className="absolute top-0 w-8 h-0.5 rounded-full bg-leaf-600" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export const Footer: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { t } = useLang();
  const links: [string, string][] = [
    ['diary', t('footer.diary')],
    ['foods', t('footer.database')],
    ['recipes', t('footer.recipes')],
    ['planner', t('footer.planner')],
    ['market', t('footer.market')],
    ['parcel', t('pkg.title')]
  ];
  const partners: { name: string; mark: React.ReactNode }[] = [
    {
      name: 'M-Pesa',
      mark: (
        <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true" focusable="false">
          <rect width="24" height="24" rx="6" fill="#111827" />
          <path d="M5.4 15.9c2.9 1.1 6.7.5 9.4-1.8 1.7-1.5 2.9-3.4 3.3-5.5.4 2.9-.6 5.7-2.6 7.5-1.6 1.4-3.7 2.1-5.8 2-1.7-.1-3.2-.9-4.3-2.2Z" fill="#ffffff" />
          <path d="M5.4 15.9c2 .3 4-.3 5.6-1.7-1.9 0-3.8.6-5.6 1.7Z" fill="#ffffff" opacity="0.85" />
        </svg>
      )
    },
    {
      name: 'Orange Money',
      mark: (
        <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true" focusable="false">
          <rect width="24" height="24" rx="4" fill="#111827" />
        </svg>
      )
    },
    {
      name: 'Airtel Money',
      mark: (
        <svg viewBox="0 0 32 24" className="h-6 w-9" aria-hidden="true" focusable="false">
          <path d="M2 18.2c8.2 3 18.2 1.1 25.2-6 1.5-1.6 2.6-3.5 3-5.6-1.3 5.6-6.1 10.5-12.6 12.3C11.8 20.5 5.9 19.9 2 18.2Z" fill="#111827" />
        </svg>
      )
    },
    {
      name: 'Visa',
      mark: (
        <svg viewBox="0 0 36 24" className="h-6 w-10" aria-hidden="true" focusable="false">
          <path d="M2 3h6.5L14 15.6 19.6 3H26l-8.4 18h-6L2 3Z" fill="#111827" />
        </svg>
      )
    },
    {
      name: 'Mastercard',
      mark: (
        <svg viewBox="0 0 36 22" className="h-6 w-9" aria-hidden="true" focusable="false">
          <circle cx="13" cy="11" r="9" fill="#111827" />
          <circle cx="23" cy="11" r="9" fill="#111827" fillOpacity="0.45" />
        </svg>
      )
    }
  ];
  return (
    <footer className="border-t border-leaf-100 bg-white/95 pb-[4.25rem] text-slate-500 lg:pb-0">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <p className="text-xs">{t('footer.rights', { year: new Date().getFullYear() })}</p>
        <nav aria-label={t('footer.track')} className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
          {links.map(([tab, label]) => (
            <button key={tab} onClick={() => onNavigate(tab)} className="transition hover:text-leaf-800">{label}</button>
          ))}
        </nav>
      </div>
      <div className="border-t border-leaf-50/90">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-slate-400">{t('footer.partners')}</p>
          <div className="flex flex-wrap items-start justify-center gap-x-4 gap-y-3">
            {partners.map(p => (
              <figure key={p.name} className="flex flex-col items-center gap-1.5">
                <span className="flex h-10 min-w-[84px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 shadow-sm" title={p.name}>{p.mark}</span>
                <figcaption className="text-[11px] font-bold text-slate-500">{p.name}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </div>
      <div className="border-t border-leaf-50/90">
        <p className="mx-auto max-w-7xl px-4 py-3 text-center text-[11px] leading-relaxed text-slate-400 sm:px-6 lg:px-8">{t('footer.disclaimer')}</p>
      </div>
    </footer>
  );
};
