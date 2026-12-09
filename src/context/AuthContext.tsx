import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { CapabilitiesConfig, User } from '@shared/types';
import { api } from '@/lib/api';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  capabilities: CapabilitiesConfig | null;
  unreadCount: number;
  refreshUser: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<User>;
  register: (fullName: string, email: string, password: string, location?: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [capabilities, setCapabilities] = useState<CapabilitiesConfig | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await api.getNotifications();
      setUnreadCount(res.unreadCount);
    } catch {
      setUnreadCount(0);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.me();
      setUser(res.user);
      if (res.user) {
        const notif = await api.getNotifications().catch(() => ({ unreadCount: 0 }));
        setUnreadCount(notif.unreadCount);
      } else {
        setUnreadCount(0);
      }
    } catch {
      setUser(null);
      setUnreadCount(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
    void api.getCapabilities().then(setCapabilities).catch(() => null);
  }, [refreshUser]);

  const login = useCallback(
    async (email: string, password: string, rememberMe = true) => {
      const res = await api.login({ email, password, rememberMe });
      setUser(res.user);
      await refreshNotifications();
      return res.user;
    },
    [refreshNotifications],
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string, location?: string) => {
      const res = await api.register({ fullName, email, password, location });
      setUser(res.user);
      await refreshNotifications();
      return res.user;
    },
    [refreshNotifications],
  );

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
    setUnreadCount(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        capabilities,
        unreadCount,
        refreshUser,
        refreshNotifications,
        login,
        register,
        logout,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
