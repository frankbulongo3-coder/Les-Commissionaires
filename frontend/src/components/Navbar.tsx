import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { NotificationItem } from '../types';
import { UserAvatar } from './UserAvatar';
import {
  Building2,
  Car,
  PlusCircle,
  ShieldCheck,
  Menu,
  X,
  Globe,
  Bell,
  MessageSquare,
  Calendar,
  DollarSign,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';

interface NavbarProps {
  currentTab: string;
  onNavigate: (tab: string, param?: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentTab, onNavigate }) => {
  const { user, isAdmin } = useAuth();
  const { language, setLanguage, currency, setCurrency, t, tr } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);

  // Poll notifications when user is logged in
  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    const fetchNotifications = () => {
      api.notifications.getAll()
        .then(res => {
          if (res.success) {
            setNotifications(res.notifications || []);
            setUnreadCount(res.unread_count || 0);
          }
        })
        .catch(() => {});
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 10000);
    return () => clearInterval(interval);
  }, [user]);

  const handleMarkAllRead = async () => {
    try {
      await api.notifications.markAllAsRead();
      setNotifications(notifications.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  const handleNotificationClick = async (notif: NotificationItem) => {
    try {
      if (!notif.is_read) {
        await api.notifications.markAsRead(notif.id);
        setNotifications(notifications.map(n => n.id === notif.id ? { ...n, is_read: true } : n));
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
      setNotifDropdownOpen(false);

      if (notif.link?.includes('messages')) {
        onNavigate('dashboard', 'messages');
      } else if (notif.link?.includes('payments')) {
        onNavigate('dashboard', 'payments');
      } else if (notif.link?.includes('bookings')) {
        onNavigate('dashboard', 'bookings');
      } else if (notif.link?.includes('commissions')) {
        onNavigate('dashboard', 'commissions');
      } else if (notif.link?.startsWith('/admin')) {
        onNavigate('admin');
      } else {
        onNavigate('dashboard');
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md text-slate-800 shadow-xs border-b border-slate-200/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Logo & Brand */}
          <div 
            onClick={() => onNavigate('home')} 
            className="flex items-center cursor-pointer select-none group shrink-0"
          >
            <div className="w-36 lg:w-40 h-11 flex items-center justify-center overflow-hidden shrink-0 group-hover:scale-105 transition">
              <img src="/assets/logo-horizontal.png" alt="Les Commissionaires" className="w-full h-full object-contain" />
            </div>
          </div>

          {/* Desktop Navigation Links (Single-line organized) */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-2 shrink-0">
            <button
              onClick={() => onNavigate('immobilier')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs lg:text-sm font-semibold whitespace-nowrap transition ${
                currentTab === 'immobilier'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-100'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{t('nav.immobilier')}</span>
            </button>
            <button
              onClick={() => onNavigate('automobile')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs lg:text-sm font-semibold whitespace-nowrap transition ${
                currentTab === 'automobile'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-100'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Car className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{t('nav.automobile')}</span>
            </button>
            <button
              onClick={() => onNavigate('publish')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs lg:text-sm font-bold whitespace-nowrap bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition ml-1"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>{t('nav.publish')}</span>
            </button>
          </nav>

          {/* Quick Controls: Currency, Lang, User / Admin */}
          <div className="hidden md:flex items-center gap-2 lg:gap-3 shrink-0">
            
            {/* Currency Pill */}
            <div className="flex bg-slate-100 rounded-xl p-0.5 border border-slate-200 text-xs">
              <button
                onClick={() => setCurrency('USD')}
                className={`px-2.5 py-1 rounded-lg font-bold transition ${
                  currency === 'USD' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                USD
              </button>
              <button
                onClick={() => setCurrency('CDF')}
                className={`px-2.5 py-1 rounded-lg font-bold transition ${
                  currency === 'CDF' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                CDF
              </button>
            </div>

            {/* Language Selector */}
            <div className="flex items-center gap-1 bg-slate-100 rounded-xl px-2.5 py-1 border border-slate-200 text-xs text-slate-700 font-semibold">
              <Globe className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={language}
                onChange={e => setLanguage(e.target.value as any)}
                className="bg-transparent text-slate-800 focus:outline-none cursor-pointer text-xs font-bold"
              >
                <option value="fr">FR</option>
                <option value="en">EN</option>
                <option value="sw">SW</option>
              </select>
            </div>

            {/* Admin Portal Button */}
            {isAdmin && (
              <button
                onClick={() => onNavigate('admin')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                  currentTab === 'admin'
                    ? 'bg-amber-100 text-amber-900 border-amber-300 shadow-xs'
                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                Admin
              </button>
            )}

            {/* User Account / Login & Notifications */}
            {user ? (
              <div className="flex items-center gap-2">
                {/* Notification Bell with Badge & Dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
                    className="relative p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
                    title="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] font-black flex items-center justify-center animate-pulse shadow-xs">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  {/* Dropdown Drawer */}
                  {notifDropdownOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-200 py-3 z-50 space-y-2">
                      <div className="flex items-center justify-between px-4 pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-slate-900 text-xs sm:text-sm">{tr('Notifications', 'Notifications', 'Arifa')}</span>
                          {unreadCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              {unreadCount} {tr(unreadCount > 1 ? 'non lues' : 'non lue', 'unread', 'hazijasomwa')}
                            </span>
                          )}
                        </div>
                        {unreadCount > 0 && (
                          <button
                            onClick={handleMarkAllRead}
                            className="text-[10px] text-emerald-700 hover:underline font-bold"
                          >
                            {tr('Tout marquer lu', 'Mark all read', 'Soma zote')}
                          </button>
                        )}
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 px-2 text-xs">
                        {notifications.length === 0 ? (
                          <div className="py-6 text-center text-slate-400 text-xs">
                            {tr('Aucune notification pour le moment.', 'No notifications yet.', 'Hakuna arifa kwa sasa.')}
                          </div>
                        ) : (
                          notifications.slice(0, 10).map(n => (
                            <div
                              key={n.id}
                              onClick={() => handleNotificationClick(n)}
                              className={`p-3 rounded-xl cursor-pointer transition flex items-start gap-2.5 ${
                                !n.is_read ? 'bg-emerald-50/70 hover:bg-emerald-100/70 font-semibold' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="mt-0.5 shrink-0">
                                {n.type === 'chat' && (
                                  <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                                    <MessageSquare className="w-3.5 h-3.5" />
                                  </div>
                                )}
                                {n.type === 'booking' && (
                                  <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                                    <Calendar className="w-3.5 h-3.5" />
                                  </div>
                                )}
                                {n.type === 'payment' && (
                                  <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                                    <DollarSign className="w-3.5 h-3.5" />
                                  </div>
                                )}
                                {n.type === 'commission' && (
                                  <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                  </div>
                                )}
                                {!['chat', 'booking', 'payment', 'commission'].includes(n.type) && (
                                  <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                                    <Bell className="w-3.5 h-3.5" />
                                  </div>
                                )}
                              </div>
                              <div className="flex-1 space-y-0.5">
                                <div className="flex justify-between items-center">
                                  <span className="font-bold text-slate-900 text-xs line-clamp-1">{n.title}</span>
                                  {!n.is_read && <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />}
                                </div>
                                <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">{n.message}</p>
                                <span className="text-[9px] text-slate-400 block pt-0.5">
                                  {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="pt-2 px-4 border-t border-slate-100 text-center">
                        <button
                          onClick={() => {
                            setNotifDropdownOpen(false);
                            onNavigate('dashboard', 'notifications');
                          }}
                          className="text-[11px] font-bold text-slate-700 hover:text-emerald-700"
                        >
                          {tr('Voir toutes les notifications', 'View all notifications', 'Angalia arifa zote')} &rarr;
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => onNavigate('dashboard')}
                  className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-sm font-semibold transition text-slate-800"
                >
                  <UserAvatar
                    name={user.full_name}
                    avatarUrl={user.avatar_url}
                    className="w-6 h-6 rounded-full"
                    textClassName="text-xs"
                  />
                  <span className="max-w-[100px] truncate">{user.full_name.split(' ')[0]}</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => onNavigate('login')}
                className="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition shadow-xs"
              >
                {t('nav.login')}
              </button>
            )}
          </div>

          {/* Mobile Menu Hamburger */}
          <div className="flex md:hidden items-center gap-2">
            <div className="flex bg-slate-100 rounded-lg p-0.5 border border-slate-200 text-xs">
              <button
                onClick={() => setCurrency(currency === 'USD' ? 'CDF' : 'USD')}
                className="px-2 py-0.5 rounded font-bold bg-emerald-600 text-white"
              >
                {currency}
              </button>
            </div>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-slate-700 hover:bg-slate-100 focus:outline-none"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Drawer Menu (Bright Theme) */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-slate-200 px-4 pt-3 pb-6 space-y-3 shadow-xl">
          <div className="grid grid-cols-2 gap-2 pb-2">
            <button
              onClick={() => { onNavigate('publish'); setMobileMenuOpen(false); }}
              className="p-2.5 rounded-xl text-sm font-bold bg-emerald-600 text-white text-center flex items-center justify-center gap-1 shadow-xs"
            >
              <PlusCircle className="w-4 h-4" />
              {t('nav.publish')}
            </button>
            <button
              onClick={() => { onNavigate('immobilier'); setMobileMenuOpen(false); }}
              className={`p-2.5 rounded-xl text-sm font-bold text-left flex items-center gap-2 ${currentTab === 'immobilier' ? 'bg-emerald-50 text-emerald-800' : 'text-slate-700'}`}
            >
              <Building2 className="w-4 h-4 text-emerald-600" />
              {t('nav.immobilier')}
            </button>
            <button
              onClick={() => { onNavigate('automobile'); setMobileMenuOpen(false); }}
              className={`p-2.5 rounded-xl text-sm font-bold text-left flex items-center gap-2 ${currentTab === 'automobile' ? 'bg-emerald-50 text-emerald-800' : 'text-slate-700'}`}
            >
              <Car className="w-4 h-4 text-emerald-600" />
              {t('nav.automobile')}
            </button>
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-slate-400" />
              <button onClick={() => setLanguage('fr')} className={`px-2 py-1 rounded font-bold ${language === 'fr' ? 'bg-emerald-50 text-emerald-700' : ''}`}>FR</button>
              <button onClick={() => setLanguage('en')} className={`px-2 py-1 rounded font-bold ${language === 'en' ? 'bg-emerald-50 text-emerald-700' : ''}`}>EN</button>
              <button onClick={() => setLanguage('sw')} className={`px-2 py-1 rounded font-bold ${language === 'sw' ? 'bg-emerald-50 text-emerald-700' : ''}`}>SW</button>
            </div>

            {isAdmin && (
              <button
                onClick={() => { onNavigate('admin'); setMobileMenuOpen(false); }}
                className="px-3 py-1 rounded-xl bg-amber-100 text-amber-900 font-bold border border-amber-300"
              >
                Administration
              </button>
            )}
          </div>

          <div className="pt-2 border-t border-slate-200">
            {user ? (
              <div className="flex items-center justify-between">
                <button
                  onClick={() => { onNavigate('dashboard'); setMobileMenuOpen(false); }}
                  className="text-left font-bold text-slate-900 flex items-center gap-2"
                >
                  <UserAvatar
                    name={user.full_name}
                    avatarUrl={user.avatar_url}
                    className="w-6 h-6 rounded-full"
                    textClassName="text-[10px]"
                  />
                  {user.full_name}
                </button>
                <button
                  onClick={() => { onNavigate('dashboard'); setMobileMenuOpen(false); }}
                  className="text-xs text-emerald-700 font-bold"
                >
                  {t('nav.dashboard')} &rarr;
                </button>
              </div>
            ) : (
              <button
                onClick={() => { onNavigate('login'); setMobileMenuOpen(false); }}
                className="w-full py-2.5 rounded-xl bg-emerald-600 font-bold text-white text-center shadow-xs"
              >
                {t('nav.login')}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
