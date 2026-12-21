import React, { useEffect, useRef, useState } from 'react';
import {
  Home, Search, NotebookPen, UtensilsCrossed, CalendarDays, TrendingUp,
  Target, User, LogOut, Menu, X, ShieldCheck, ChevronDown, Leaf
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type NavigateFn = (tab: string, param?: string, query?: string) => void;

const LINKS: { tab: string; label: string; icon: React.ReactNode }[] = [
  { tab: 'foods', label: 'Food Database', icon: <Search className="w-4 h-4" /> },
  { tab: 'diary', label: 'Food Diary', icon: <NotebookPen className="w-4 h-4" /> },
  { tab: 'recipes', label: 'Recipes', icon: <UtensilsCrossed className="w-4 h-4" /> },
  { tab: 'planner', label: 'Meal Planner', icon: <CalendarDays className="w-4 h-4" /> },
  { tab: 'progress', label: 'Progress', icon: <TrendingUp className="w-4 h-4" /> },
  { tab: 'goals', label: 'Goals', icon: <Target className="w-4 h-4" /> }
];

export const Logo: React.FC<{ onClick: () => void; light?: boolean }> = ({ onClick }) => (
  <button onClick={onClick} className="flex items-center shrink-0" aria-label="Mabi home">
    <img src="/logo.png" alt="Mabi — eat healthy, eat organic" className="h-10 sm:h-11 w-auto object-contain" />
  </button>
);

export const Navbar: React.FC<{ currentTab: string; onNavigate: NavigateFn }> = ({ currentTab, onNavigate }) => {
  const { user, logout, isAdmin } = useAuth();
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
                  currentTab === l.tab ? 'bg-leaf-50 text-leaf-800' : 'text-slate-600 hover:text-leaf-800 hover:bg-leaf-50/70'
                }`}
              >
                {l.icon}<span>{l.label}</span>
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                onClick={() => go('admin')}
                className={`hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition ${
                  currentTab === 'admin' ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <ShieldCheck className="w-4 h-4" /> Admin
              </button>
            )}

            {user ? (
              <div className="relative" ref={userRef}>
                <button
                  onClick={() => setUserOpen(v => !v)}
                  className="flex items-center gap-2 rounded-xl pl-1.5 pr-2.5 py-1.5 hover:bg-leaf-50 transition"
                >
                  <span className="w-8 h-8 rounded-full mabi-gradient-bg text-white text-xs font-extrabold flex items-center justify-center">{initials}</span>
                  <span className="hidden md:block text-left leading-tight">
                    <span className="block text-xs font-bold text-leaf-950 max-w-[110px] truncate">{user.name}</span>
                    <span className="block text-[10px] font-semibold text-leaf-600 capitalize">{user.plan === 'plus' ? 'Mabi Plus' : user.role === 'guest' ? 'Guest account' : 'Free plan'}</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition ${userOpen ? 'rotate-180' : ''}`} />
                </button>
                {userOpen && (
                  <div className="animate-pop absolute right-0 top-full mt-2 w-56 bg-white border border-leaf-100 rounded-2xl shadow-xl py-2 z-50">
                    <div className="px-4 py-2 border-b border-leaf-50">
                      <p className="text-sm font-bold text-leaf-950 truncate">{user.name}</p>
                      <p className="text-xs text-slate-400 truncate">{user.email}</p>
                    </div>
                    <button onClick={() => go('profile')} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-leaf-50 hover:text-leaf-800">
                      <User className="w-4 h-4" /> My profile & goals
                    </button>
                    <button onClick={() => go('diary')} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-leaf-50 hover:text-leaf-800">
                      <NotebookPen className="w-4 h-4" /> Today's diary
                    </button>
                    {isAdmin && (
                      <button onClick={() => go('admin')} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-amber-700 hover:bg-amber-50">
                        <ShieldCheck className="w-4 h-4" /> Admin dashboard
                      </button>
                    )}
                    <button
                      onClick={() => { setUserOpen(false); logout(); go('home'); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 border-t border-leaf-50"
                    >
                      <LogOut className="w-4 h-4" /> Log out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <button onClick={() => go('login')} className="hidden sm:block text-sm font-bold text-leaf-800 hover:text-leaf-600 px-3 py-2">
                  Log in
                </button>
                <button onClick={() => go('register')} className="mabi-gradient-bg text-white text-sm font-bold px-4 py-2.5 rounded-xl shadow-sm hover:opacity-90 active:scale-[0.98] transition">
                  Get started — free
                </button>
              </>
            )}

            <button
              onClick={() => setMenuOpen(v => !v)}
              className="lg:hidden p-2.5 rounded-xl hover:bg-leaf-50 text-slate-600"
              aria-label="Menu"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {menuOpen && (
        <nav className="lg:hidden border-t border-leaf-100 bg-white px-4 py-3 space-y-1">
          <button onClick={() => go('home')} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-leaf-50">
            <Home className="w-4 h-4 text-leaf-600" /> Home
          </button>
          {LINKS.map(l => (
            <button key={l.tab} onClick={() => go(l.tab)} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-leaf-50">
              <span className="text-leaf-600">{l.icon}</span> {l.label}
            </button>
          ))}
          {user ? (
            <button onClick={() => go('profile')} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-leaf-50">
              <User className="w-4 h-4 text-leaf-600" /> My profile
            </button>
          ) : (
            <button onClick={() => go('login')} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-leaf-50">
              <User className="w-4 h-4 text-leaf-600" /> Log in / Register
            </button>
          )}
          <div className="flex items-center gap-2 px-3 pt-2 pb-1 text-[11px] font-semibold text-leaf-700">
            <Leaf className="w-3.5 h-3.5" /> Eat healthy, eat organic — with Mabi
          </div>
        </nav>
      )}
    </header>
  );
};

export const BottomNav: React.FC<{ currentTab: string; onNavigate: NavigateFn }> = ({ currentTab, onNavigate }) => {
  const items = [
    { tab: 'home', label: 'Home', icon: Home },
    { tab: 'foods', label: 'Foods', icon: Search },
    { tab: 'diary', label: 'Diary', icon: NotebookPen },
    { tab: 'recipes', label: 'Recipes', icon: UtensilsCrossed },
    { tab: 'progress', label: 'Progress', icon: TrendingUp }
  ];
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white/97 backdrop-blur border-t border-leaf-100 pb-[env(safe-area-inset-bottom)]">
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
              <span>{item.label}</span>
              {active && !isCenter && <span className="absolute top-0 w-8 h-0.5 rounded-full bg-leaf-600" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export const Footer: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => (
  <footer className="bg-leaf-950 text-leaf-100">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid gap-10 md:grid-cols-4">
      <div className="md:col-span-2">
        <div className="bg-white rounded-2xl inline-flex px-3 py-2">
          <img src="/logo.png" alt="Mabi" className="h-11 w-auto object-contain" />
        </div>
        <p className="mt-4 text-sm text-leaf-200/80 max-w-sm leading-relaxed">
          Eat healthy, eat organic. Mabi helps you track calories, macros and micronutrients
          with a verified food database built for real, wholesome food.
        </p>
      </div>
      <div>
        <h4 className="text-sm font-extrabold uppercase tracking-wide text-white">Track</h4>
        <ul className="mt-3 space-y-2 text-sm text-leaf-200/80">
          <li><button className="hover:text-white" onClick={() => onNavigate('diary')}>Food diary</button></li>
          <li><button className="hover:text-white" onClick={() => onNavigate('foods')}>Food database</button></li>
          <li><button className="hover:text-white" onClick={() => onNavigate('goals')}>Calorie & macro goals</button></li>
          <li><button className="hover:text-white" onClick={() => onNavigate('progress')}>Weight & trends</button></li>
        </ul>
      </div>
      <div>
        <h4 className="text-sm font-extrabold uppercase tracking-wide text-white">Plan & cook</h4>
        <ul className="mt-3 space-y-2 text-sm text-leaf-200/80">
          <li><button className="hover:text-white" onClick={() => onNavigate('recipes')}>Organic recipes</button></li>
          <li><button className="hover:text-white" onClick={() => onNavigate('planner')}>Weekly meal planner</button></li>
          <li><button className="hover:text-white" onClick={() => onNavigate('foods')}>Barcode lookup</button></li>
          <li><button className="hover:text-white" onClick={() => onNavigate('profile')}>My account</button></li>
        </ul>
      </div>
    </div>
    <div className="border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-leaf-200/60">
        <span>© {new Date().getFullYear()} Mabi. Eat healthy, eat organic.</span>
        <span>Nutrition values are guides — always check labels and your clinician's advice.</span>
      </div>
    </div>
  </footer>
);
