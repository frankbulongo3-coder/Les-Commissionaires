import React, { useState, useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { BottomNav } from './components/BottomNav';
import { Footer } from './components/Footer';
import { CommissionCalculatorModal } from './components/CommissionCalculatorModal';

import { HomePage } from './pages/HomePage';
import { ImmobilierPage } from './pages/ImmobilierPage';
import { AutomobilePage } from './pages/AutomobilePage';
import { PropertyDetailPage } from './pages/PropertyDetailPage';
import { VehicleDetailPage } from './pages/VehicleDetailPage';
import { PublishListingPage } from './pages/PublishListingPage';
import { DashboardPage } from './pages/DashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminSetupPage } from './pages/AdminSetupPage';
import { GoogleCallbackPage } from './pages/GoogleCallbackPage';

export function AppContent() {
  const [currentTab, setCurrentTab] = useState<string>('home');
  const [selectedId, setSelectedId] = useState<string>('');
  const [dashboardSubTab, setDashboardSubTab] = useState<string>('bookings');
  const [calculatorOpen, setCalculatorOpen] = useState(false);

  // Sync hash routing
  useEffect(() => {
    const handleHash = () => {
      if (!window.location.hash && window.location.pathname.replace(/\/+$/, '') === '/admin-setup') {
        window.history.replaceState(null, '', '/#/admin-setup');
      }

      const hash = window.location.hash.replace(/^#\/?/, '');
      const routePart = hash.split('?')[0];
      const parts = routePart.split('/');
      const rawRoute = parts[0] || 'home';
      const route = ['payment', 'payments', 'pay', 'paiement', 'paiements'].includes(rawRoute)
        ? 'payments'
        : rawRoute;
      const param = parts[1] || '';

      setCurrentTab(route);
      if (route === 'property_detail' || route === 'vehicle_detail') {
        setSelectedId(param);
      } else if (route === 'dashboard') {
        setDashboardSubTab(param || 'bookings');
      }
    };

    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const navigateTo = (tab: string, param?: string) => {
    if (['payment', 'payments', 'pay', 'paiement', 'paiements'].includes(tab)) tab = 'payments';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setCurrentTab(tab);
    if (tab === 'property_detail' || tab === 'vehicle_detail') {
      setSelectedId(param || '');
      window.location.hash = `#/${tab}/${param || ''}`;
    } else if (tab === 'dashboard') {
      setDashboardSubTab(param || 'bookings');
      window.location.hash = `#/${tab}/${param || 'bookings'}`;
    } else {
      window.location.hash = `#/${tab}`;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-emerald-500 selection:text-white">
      
      {/* Top Navigation */}
      <Navbar currentTab={currentTab} onNavigate={navigateTo} />

      {/* Main Content View */}
      <main className="flex-1 pb-20 lg:pb-0">
        {currentTab === 'home' && (
          <HomePage
            onNavigate={navigateTo}
            onOpenCalculator={() => setCalculatorOpen(true)}
          />
        )}

        {currentTab === 'immobilier' && (
          <ImmobilierPage
            onNavigate={navigateTo}
            initialQuery={selectedId}
          />
        )}

        {currentTab === 'automobile' && (
          <AutomobilePage
            onNavigate={navigateTo}
            initialQuery={selectedId}
          />
        )}

        {currentTab === 'property_detail' && (
          <PropertyDetailPage
            propertyId={selectedId}
            onNavigate={navigateTo}
          />
        )}

        {currentTab === 'vehicle_detail' && (
          <VehicleDetailPage
            vehicleId={selectedId}
            onNavigate={navigateTo}
          />
        )}

        {currentTab === 'publish' && (
          <PublishListingPage onNavigate={navigateTo} />
        )}

        {currentTab === 'dashboard' && (
          <DashboardPage
            initialTab={dashboardSubTab}
            onNavigate={navigateTo}
          />
        )}

        {currentTab === 'payments' && (
          <DashboardPage
            initialTab="payments"
            onNavigate={navigateTo}
          />
        )}

        {currentTab === 'admin' && (
          <AdminDashboardPage onNavigate={navigateTo} />
        )}

        {currentTab === 'login' && (
          <LoginPage onNavigate={navigateTo} />
        )}

        {currentTab === 'admin-access' && (
          <LoginPage onNavigate={navigateTo} adminMode={true} />
        )}

        {currentTab === 'admin-setup' && (
          <AdminSetupPage onNavigate={navigateTo} />
        )}

        {currentTab === 'register' && (
          <RegisterPage onNavigate={navigateTo} />
        )}

        {currentTab === 'google-callback' && (
          <GoogleCallbackPage onNavigate={navigateTo} />
        )}

        {![
          'home',
          'immobilier',
          'automobile',
          'property_detail',
          'vehicle_detail',
          'publish',
          'dashboard',
          'payments',
          'admin',
          'login',
          'admin-access',
          'admin-setup',
          'register',
          'google-callback'
        ].includes(currentTab) && (
          <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
            <h2 className="text-xl font-black text-slate-900">Page introuvable</h2>
            <p className="text-xs text-slate-500">
              Cette page n’existe pas ou n’est plus disponible.
            </p>
            <button
              onClick={() => navigateTo('home')}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
            >
              Retour à l’accueil
            </button>
          </div>
        )}
      </main>

      {/* Footer (Home page only) */}
      {currentTab === 'home' && <Footer onNavigate={navigateTo} />}

      {/* Mobile Sticky Bottom Navigation (Phone / Tablet) */}
      <BottomNav currentTab={currentTab} onNavigate={navigateTo} />

      {/* Floating Commission Calculator Modal */}
      <CommissionCalculatorModal
        isOpen={calculatorOpen}
        onClose={() => setCalculatorOpen(false)}
      />

    </div>
  );
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-4 shadow-sm">
            <h1 className="text-xl font-black text-slate-900">Une erreur d’affichage est survenue</h1>
            <p className="text-xs text-slate-500">
              La page n’a pas pu s’afficher correctement. Rechargez l’application pour continuer.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
            >
              Recharger l’application
            </button>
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
      <AuthProvider>
        <AppProvider>
          <AppContent />
        </AppProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
