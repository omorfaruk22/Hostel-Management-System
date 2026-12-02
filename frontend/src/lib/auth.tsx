'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { api, tokenStore, refreshStore } from './api';
import type { AuthUser } from './types';

export interface BranchOption {
  _id: string;
  name: string;
  code: string;
  type: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  branches: BranchOption[];
  /** currently selected branch id ('' = all branches) — only meaningful for owner/admin */
  branch: string;
  setBranch: (id: string) => void;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<AuthUser>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const ADMIN_ROLES = ['owner', 'admin', 'branch-manager', 'accountant', 'warden', 'receptionist', 'staff'];
export const isAdminRole = (role?: string) => !!role && ADMIN_ROLES.includes(role);
// Portal roles lack 'branches.read' — never call /branches/active for them (avoids console 403s).
const PORTAL_ROLES = new Set(['student', 'guardian', 'staff']);

export function roleHome(role?: string): string {
  if (role === 'student') return '/portal/student';
  if (role === 'guardian') return '/portal/guardian';
  if (role === 'staff') return '/portal/staff';
  return '/dashboard';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [branch, setBranchState] = useState<string>('');

  const setBranch = useCallback((id: string) => {
    setBranchState(id);
    if (typeof window !== 'undefined') window.localStorage.setItem('hms_branch', id);
  }, []);

  const loadBranches = useCallback(async () => {
    try {
      const list = await api.get<BranchOption[]>('/branches/active');
      setBranches(Array.isArray(list) ? list : []);
    } catch {
      setBranches([]);
    }
  }, []);

  const refreshMe = useCallback(async () => {
    const me = await api.me();
    setUser(me);
    return me;
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('hms_branch') ?? '';
      const role = me.roleSlug;
      const forced = role !== 'owner' && role !== 'admin' ? me.assignedBranches?.[0] ?? '' : saved;
      setBranchState(forced);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        if (tokenStore.get()) {
          const me = await refreshMe().catch(() => null);
          if (!me || !PORTAL_ROLES.has(me.roleSlug)) await loadBranches();
        }
      } catch {
        tokenStore.set(null);
        refreshStore.set(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshMe, loadBranches]);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    tokenStore.set(res.accessToken);
    refreshStore.set(res.refreshToken ?? null);
    setUser(res.user);
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('hms_branch') ?? '';
      const role = res.user.roleSlug;
      const forced = role !== 'owner' && role !== 'admin' ? res.user.assignedBranches?.[0] ?? '' : saved;
      setBranchState(forced);
    }
    if (!PORTAL_ROLES.has(res.user.roleSlug)) await loadBranches();
    return res.user;
  }, [loadBranches]);

  const signOut = useCallback(async () => {
    await api.logout();
    tokenStore.set(null);
    refreshStore.set(null);
    setUser(null);
    setBranchState('');
    setBranches([]);
    router.replace('/login');
  }, [router]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    branches,
    branch,
    setBranch,
    isAdmin: isAdminRole(user?.roleSlug),
    signIn,
    signOut,
    refreshMe,
  }), [user, loading, branches, branch, setBranch, signIn, signOut, refreshMe]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
