import React, { useState, useEffect } from 'react';
import { Home, Building2, Car, MessageSquare, User, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

interface BottomNavProps {
  currentTab: string;
  onNavigate: (tab: string, param?: string) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onNavigate }) => {
  const { user, isAdmin } = useAuth();
  const { t, tr } = useApp();
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    if (!user) return;
    const checkUnread = () => {
      api.messaging.getUnreadCount()
        .then(res => {
          if (res.success) setUnreadCount(res.unread_count || 0);
        })
        .catch(() => {});
    };

    checkUnread();
    const interval = setInterval(checkUnread, 10000);
    return () => clearInterval(interval);
  }, [user]);

  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-2xl safe-bottom">
      <div className={`grid ${isAdmin ? 'grid-cols-6' : 'grid-cols-5'} h-16 max-w-lg mx-auto px-2`}>
        <button
          onClick={() => onNavigate('home')}
          className={`flex flex-col items-center justify-center transition relative ${
            currentTab === 'home' ? 'text-emerald-700 font-bold' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Home className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">{t('nav.home')}</span>
          {currentTab === 'home' && <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-emerald-600" />}
        </button>

        <button
          onClick={() => onNavigate('immobilier')}
          className={`flex flex-col items-center justify-center transition relative ${
            currentTab === 'immobilier' ? 'text-emerald-700 font-bold' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building2 className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">{tr('Immo', 'Estates', 'Nyumba')}</span>
          {currentTab === 'immobilier' && <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-emerald-600" />}
        </button>

        <button
          onClick={() => onNavigate('automobile')}
          className={`flex flex-col items-center justify-center transition relative ${
            currentTab === 'automobile' ? 'text-emerald-700 font-bold' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Car className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">{tr('Auto', 'Cars', 'Magari')}</span>
          {currentTab === 'automobile' && <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-emerald-600" />}
        </button>

        <button
          onClick={() => onNavigate('dashboard', 'messages')}
          className={`flex flex-col items-center justify-center transition relative ${
            currentTab === 'dashboard' ? 'text-emerald-700 font-bold' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <div className="relative">
            <MessageSquare className="w-5 h-5 mb-0.5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-2 px-1.5 py-0.2 rounded-full bg-emerald-600 text-white font-black text-[9px] animate-pulse">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </div>
          <span className="text-[10px]">{t('nav.messages')}</span>
          {currentTab === 'dashboard' && <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-emerald-600" />}
        </button>

        {isAdmin && (
          <button
            onClick={() => onNavigate('admin')}
            className={`flex flex-col items-center justify-center transition relative ${
              currentTab === 'admin' ? 'text-indigo-700 font-bold' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <ShieldCheck className="w-5 h-5 mb-0.5 text-indigo-600" />
            <span className="text-[10px]">Admin</span>
            {currentTab === 'admin' && <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-indigo-600" />}
          </button>
        )}

        <button
          onClick={() => onNavigate(user ? 'dashboard' : 'login')}
          className={`flex flex-col items-center justify-center transition relative ${
            currentTab === 'login' ? 'text-emerald-700 font-bold' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <User className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">{user ? tr('Espace', 'Account', 'Akaunti') : t('nav.login')}</span>
          {currentTab === 'login' && <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-emerald-600" />}
        </button>
      </div>
    </div>
  );
};
