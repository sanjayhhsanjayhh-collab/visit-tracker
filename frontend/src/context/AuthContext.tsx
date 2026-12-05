import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, setCsrfToken } from '../lib/api';
import type { TrackingLink, User } from '../types/api';

interface RegisterResult {
  user: User;
  trackingLink: TrackingLink;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  login: (username: string, password: string) => Promise<User>;
  register: (
    username: string,
    password: string,
    confirmPassword: string
  ) => Promise<RegisterResult>;
  logout: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch<{
        user: User;
        csrfToken: string;
      }>('/api/auth/me', { method: 'GET' });
      setUser(res.user);
      setCsrfToken(res.csrfToken);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (username: string, password: string) => {
    const res = await apiFetch<{ user: User; csrfToken: string }>('/api/auth/login', {
      method: 'POST',
      body: { username, password },
    });
    setUser(res.user);
    setCsrfToken(res.csrfToken);
    return res.user;
  }, []);

  const register = useCallback(
    async (username: string, password: string, confirmPassword: string) => {
      const res = await apiFetch<RegisterResult & { csrfToken: string }>('/api/auth/register', {
        method: 'POST',
        body: { username, password, confirmPassword },
      });
      setUser(res.user);
      setCsrfToken(res.csrfToken);
      return {
        user: res.user,
        trackingLink: res.trackingLink,
      };
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        refreshUser,
        login,
        register,
        logout,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
