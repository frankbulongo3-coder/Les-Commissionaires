import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LangProvider, useLang, getLangFromStorage } from './i18n';
import { Navbar, BottomNav, Footer, type NavigateFn } from './components/Navbar';
import { ToastProvider, Spinner, useToast, primaryBtn, ghostBtn } from './components/ui';
import { Leaf, LogIn, UserPlus, Eye } from 'lucide-react';
import { HomePage } from './pages/HomePage';
import { FoodsPage } from './pages/FoodsPage';
import { FoodDetailPage } from './pages/FoodDetailPage';
import { DiaryPage } from './pages/DiaryPage';
import { RecipesPage, RecipeDetailPage } from './pages/RecipesPage';
import { PlannerPage } from './pages/PlannerPage';
import { ProgressPage } from './pages/ProgressPage';
import { GoalsPage } from './pages/GoalsPage';
import { LoginPage, RegisterPage, AdminSetupPage } from './pages/AuthPages';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';
import { MarketPage } from './pages/MarketPage';
import { StorePage } from './pages/StorePage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { MyOrdersPage } from './pages/MyOrdersPage';
import { CourierPage } from './pages/CourierPage';
import { SendParcelPage } from './pages/SendParcelPage';
import { TrackParcelPage } from './pages/TrackParcelPage';
import { OwnerPage } from './pages/OwnerPage';
import { CartProvider } from './context/CartContext';

const KNOWN_ROUTES = [
  'home', 'foods', 'food_detail', 'diary', 'recipes', 'recipe_detail',
  'planner', 'progress', 'goals', 'profile', 'login', 'register', 'admin-setup', 'admin',
  'market', 'store_detail', 'cart', 'checkout', 'track_order', 'my_orders', 'courier',
  'parcel', 'track_parcel', 'owner'
];

const PROTECTED = ['diary', 'planner', 'progress', 'profile', 'my_orders'];

function parseHash(): { route: string; param: string; query: URLSearchParams } {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  const route = parts[0] || 'home';
  const param = parts[1] ? decodeURIComponent(parts[1]) : '';
  return { route, param, query: new URLSearchParams(queryPart || '') };
}

const LoginGuard: React.FC<{ route: string; onNavigate: NavigateFn }> = ({ route, onNavigate }) => {
  const { continueAsGuest } = useAuth();
  const { t } = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const label = t(`guard.${route}`);

  const guest = async () => {
    setBusy(true);
    try {
      await continueAsGuest();
      toast(t('guard.guestReady'));
    } catch {
      toast(t('guard.loginBtn') + ' — ' + (t('common.tryAgain')), 'error');
    } finally { setBusy(false); }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-16 animate-fade-up">
      <div className="bg-white border border-leaf-100 rounded-[28px] shadow-lg p-8 text-center">
        <span className="mx-auto w-16 h-16 rounded-3xl mabi-gradient-bg text-white flex items-center justify-center shadow">
          <Leaf className="w-8 h-8" />
        </span>
        <h1 className="mt-5 text-2xl font-black text-leaf-950">{t('guard.title', { label })}</h1>
        <p className="mt-2 text-sm text-slate-500 leading-relaxed">
          {t('guard.text')}
        </p>
        <div className="mt-6 space-y-2.5">
          <button onClick={() => onNavigate('login')} className={`${primaryBtn} w-full py-3`}><LogIn className="w-4 h-4" /> {t('guard.loginBtn')}</button>
          <button onClick={() => onNavigate('register')} className={`${ghostBtn} w-full py-3`}><UserPlus className="w-4 h-4" /> {t('guard.createBtn')}</button>
          <button onClick={() => void guest()} disabled={busy} className="w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-leaf-300 text-leaf-800 font-bold text-sm py-3 hover:bg-leaf-50/90 transition disabled:bg-slate-100 disabled:text-slate-500 disabled:border-slate-300 disabled:opacity-90 disabled:cursor-not-allowed">
            <Eye className="w-4 h-4" /> {busy ? t('guard.preparing') : t('guard.guestBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};

const AppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const { t } = useLang();
  const [route, setRoute] = useState(() => parseHash().route);
  const [param, setParam] = useState(() => parseHash().param);
  const [query, setQuery] = useState<URLSearchParams>(() => parseHash().query);

  useEffect(() => {
    const onHash = () => {
      const parsed = parseHash();
      setRoute(parsed.route);
      setParam(parsed.param);
      setQuery(parsed.query);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate: NavigateFn = useCallback((tab, p, q) => {
    const target = p ? `#/${tab}/${encodeURIComponent(p)}${q ? `?${q}` : ''}` : `#/${tab}${q ? `?${q}` : ''}`;
    if (window.location.hash === target) {
      // Same hash: force a re-render via the same handler
      const parsed = parseHash();
      setRoute(parsed.route);
      setParam(parsed.param);
      setQuery(parsed.query);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.location.hash = target;
  }, []);

  const needsLogin = PROTECTED.includes(route) && !user && !loading;
  const unknown = !KNOWN_ROUTES.includes(route);

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8f3] text-leaf-950">
      <Navbar currentTab={route} onNavigate={navigate} />

      <main className="flex-1 pb-24 lg:pb-0">
        {loading && PROTECTED.includes(route) ? (
          <Spinner label={t('guard.checkingSession')} />
        ) : needsLogin ? (
          <LoginGuard route={route} onNavigate={navigate} />
        ) : unknown ? (
          <div className="max-w-xl mx-auto px-4 py-20 text-center animate-fade-up">
            <span className="mx-auto w-16 h-16 rounded-3xl bg-leaf-50/90 border border-leaf-100 text-leaf-600 flex items-center justify-center">
              <Leaf className="w-8 h-8" />
            </span>
            <h1 className="mt-5 text-2xl font-black text-leaf-950">{t('notfound.title')}</h1>
            <p className="mt-2 text-sm text-slate-500">{t('notfound.text')}</p>
            <button onClick={() => navigate('home')} className={`${primaryBtn} mt-6 px-6 py-3`}>{t('notfound.home')}</button>
          </div>
        ) : (
          <>
            {route === 'home' && <HomePage onNavigate={navigate} />}
            {route === 'foods' && <FoodsPage onNavigate={navigate} />}
            {route === 'food_detail' && <FoodDetailPage foodId={param} onNavigate={navigate} />}
            {route === 'diary' && <DiaryPage onNavigate={navigate} initialDate={query.get('date') || undefined} />}
            {route === 'recipes' && <RecipesPage onNavigate={navigate} />}
            {route === 'recipe_detail' && <RecipeDetailPage recipeId={param} onNavigate={navigate} />}
            {route === 'planner' && <PlannerPage onNavigate={navigate} initialRecipe={query.get('recipe') || undefined} />}
            {route === 'progress' && <ProgressPage onNavigate={navigate} />}
            {route === 'goals' && <GoalsPage onNavigate={navigate} />}
            {route === 'profile' && <ProfilePage onNavigate={navigate} />}
            {route === 'login' && <LoginPage onNavigate={navigate} />}
            {route === 'register' && <RegisterPage onNavigate={navigate} />}
            {route === 'admin-setup' && <AdminSetupPage onNavigate={navigate} />}
            {route === 'admin' && <AdminPage onNavigate={navigate} />}
            {route === 'market' && <MarketPage onNavigate={navigate} />}
            {route === 'store_detail' && <StorePage storeId={param} onNavigate={navigate} />}
            {route === 'cart' && <CartPage onNavigate={navigate} />}
            {route === 'checkout' && <CheckoutPage storeId={param} onNavigate={navigate} />}
            {route === 'track_order' && <TrackOrderPage code={param} phone={query.get('phone') || undefined} onNavigate={navigate} />}
            {route === 'my_orders' && <MyOrdersPage onNavigate={navigate} />}
            {route === 'courier' && <CourierPage onNavigate={navigate} />}
            {route === 'parcel' && <SendParcelPage onNavigate={navigate} />}
            {route === 'track_parcel' && <TrackParcelPage code={param} phone={query.get('phone') || undefined} onNavigate={navigate} />}
            {route === 'owner' && <OwnerPage onNavigate={navigate} />}
          </>
        )}
      </main>

      <Footer onNavigate={navigate} />
      <BottomNav currentTab={route} onNavigate={navigate} />
    </div>
  );
};

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Mabi render error:', error, info);
  }
  render() {
    const fr = getLangFromStorage() === 'fr';
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f6f8f3] px-4">
          <div className="max-w-md w-full bg-white border border-leaf-100 rounded-3xl p-8 text-center shadow-lg">
            <img src="logo.png" alt="Mabi" className="h-12 w-auto mx-auto object-contain" />
            <h1 className="mt-4 text-xl font-black text-leaf-950">{fr ? 'Quelque chose a fané un instant' : 'Something wilted for a moment'}</h1>
            <p className="mt-2 text-sm text-slate-500">{fr ? 'La page a rencontré un souci d’affichage. Vos données du journal sont en sécurité sur le serveur — rechargez simplement pour continuer.' : 'The page hit a snag displaying. Your saved diary data is safe on the server — just reload to continue.'}</p>
            <button onClick={() => window.location.reload()} className="mt-5 mabi-gradient-bg text-white font-extrabold px-5 py-3 rounded-xl">{fr ? 'Recharger Mabi' : 'Reload Mabi'}</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <ToastProvider>
        <LangProvider>
          <AuthProvider>
            <CartProvider>
              <AppContent />
            </CartProvider>
          </AuthProvider>
        </LangProvider>
      </ToastProvider>
    </AppErrorBoundary>
  );
}
