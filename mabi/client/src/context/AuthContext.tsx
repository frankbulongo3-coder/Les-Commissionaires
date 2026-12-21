import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, TOKEN_KEY, type UserProfile } from '../lib/api';

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: Record<string, unknown>) => Promise<void>;
  continueAsGuest: () => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
  setUser: (u: UserProfile | null) => void;
  isAdmin: boolean;
  isOwner: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) { setLoading(false); return; }
    try {
      const res = await api.auth.me();
      setUser(res.user);
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const storeSession = (res: { token: string; user: UserProfile }) => {
    localStorage.setItem(TOKEN_KEY, res.token);
    setUser(res.user);
  };

  const login = async (email: string, password: string) => {
    storeSession(await api.auth.login({ email, password }));
  };

  const register = async (data: Record<string, unknown>) => {
    storeSession(await api.auth.register(data));
  };

  const continueAsGuest = async () => {
    storeSession(await api.auth.guest({}));
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user, loading, login, register, continueAsGuest, logout, refresh, setUser,
        isAdmin: user?.role === 'admin',
        isOwner: user?.role === 'owner' || user?.role === 'admin'
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
