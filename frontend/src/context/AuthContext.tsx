import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, UserRole } from '../types';
import { api } from '../lib/api';

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  register: (data: any) => Promise<{ success: boolean; error?: string }>;
  googleExchange: (code: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  updateUser: (updates: Partial<UserProfile>) => void;
  hasRole: (role: UserRole) => boolean;
  isAdmin: boolean;
  isAgent: boolean;
  isOwnerOrSeller: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('lc_auth_token');
    if (token) {
      api.auth.me()
        .then(res => {
          if (res.success && res.user) {
            setUser(res.user);
          } else {
            localStorage.removeItem('lc_auth_token');
          }
        })
        .catch(() => {
          localStorage.removeItem('lc_auth_token');
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email: string, pass: string) => {
    try {
      const res = await api.auth.login({ email, password: pass });
      if (res.success && res.token) {
        localStorage.setItem('lc_auth_token', res.token);
        setUser(res.user);
        return { success: true };
      }
      return { success: false, error: res.error || 'Identifiants invalides' };
    } catch {
      return { success: false, error: 'Impossible de contacter le serveur' };
    }
  };

  const register = async (data: any) => {
    try {
      const res = await api.auth.register(data);
      if (res.success && res.token) {
        localStorage.setItem('lc_auth_token', res.token);
        setUser(res.user);
        return { success: true };
      }
      return { success: false, error: res.error || 'Erreur d’inscription' };
    } catch {
      return { success: false, error: 'Erreur réseau' };
    }
  };

  const googleExchange = async (code: string) => {
    try {
      const res = await api.auth.googleExchange(code);
      if (res.success && res.token && res.user) {
        localStorage.setItem('lc_auth_token', res.token);
        setUser(res.user);
        return { success: true };
      }
      return { success: false, error: res.error || 'Connexion Google impossible' };
    } catch {
      return { success: false, error: 'Impossible de contacter le serveur' };
    }
  };

  const logout = () => {
    localStorage.removeItem('lc_auth_token');
    setUser(null);
  };

  const updateUser = (updates: Partial<UserProfile>) => {
    setUser(prev => (prev ? { ...prev, ...updates } : prev));
  };

  const hasRole = (role: UserRole) => {
    if (!user) return false;
    if (user.roles.includes('super_admin') || user.roles.includes('admin')) return true;
    return user.roles.includes(role);
  };

  const isAdmin = user ? user.roles.some(r => ['admin', 'super_admin'].includes(r)) : false;
  const isAgent = user ? user.roles.some(r => ['commissionaire', 'real_estate_agent', 'automotive_agent'].includes(r)) : false;
  const isOwnerOrSeller = user ? user.roles.some(r => ['property_owner', 'vehicle_seller'].includes(r)) : false;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        googleExchange,
        logout,
        updateUser,
        hasRole,
        isAdmin,
        isAgent,
        isOwnerOrSeller
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
