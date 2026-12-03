'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Bell, ChevronDown, ChevronsLeft, ChevronsRight, Globe, LogOut, Menu, Moon, Sun, UserRound, KeyRound, Building2, Check,
} from 'lucide-react';
import { useAuth, roleHome } from '@/lib/auth';
import { ADMIN_NAV } from './nav';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/core';
import { useLocale, useT } from '@/lib/locale';

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading, branches, branch, setBranch, signOut, isAdmin } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { locale, setLocale } = useLocale();
  const t = useT();
  const [dark, setDark] = useState(false);
  const [unread, setUnread] = useState(0);

  // auth guard + role routing
  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace('/login'); return; }
    if (!isAdmin) { router.replace(roleHome(user.roleSlug)); }
  }, [loading, user, isAdmin, router]);

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('hms_theme') : null;
    const isDark = saved ? saved === 'dark' : window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    setDark(!!isDark);
    document.documentElement.classList.toggle('dark', !!isDark);
    setCollapsed(typeof window !== 'undefined' && window.localStorage.getItem('hms_sidebar') === '1');
  }, []);

  useEffect(() => { setMobileOpen(false); setProfileOpen(false); }, [pathname]);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    const tick = async () => {
      try {
        const res = await api.get<{ count: number }>('/notifications/unread-count');
        if (alive) setUnread(Number(res?.count ?? 0));
      } catch { /* ignore */ }
    };
    tick();
    const iv = window.setInterval(tick, 60_000);
    return () => { alive = false; window.clearInterval(iv); };
  }, [user, pathname]);

  const visibleNav = useMemo(() => {
    const role = user?.roleSlug ?? '';
    return ADMIN_NAV
      .map((section) => ({ ...section, items: section.items.filter((i) => !i.roles || i.roles.includes(role)) }))
      .filter((section) => section.items.length > 0);
  }, [user?.roleSlug]);

  const toggleDark = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    window.localStorage.setItem('hms_theme', next ? 'dark' : 'light');
  };
  const toggleLocale = () => setLocale(locale === 'bn' ? 'en' : 'bn');
  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    window.localStorage.setItem('hms_sidebar', next ? '1' : '0');
  };

  if (loading || !user) {
    return <div className="flex h-screen items-center justify-center bg-[#f4f7f6] dark:bg-[#0c1414]"><Spinner className="h-8 w-8" /></div>;
  }

  const branchSelectorHidden = branches.length <= 1 && user.roleSlug !== 'owner' && user.roleSlug !== 'admin';

  const sidebar = (
    <div className="flex h-full flex-col bg-sidebar-950 text-slate-300">
      {/* Brand */}
      <div className="flex h-16 items-center gap-3 border-b border-white/5 px-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-lg shadow-brand-900/40">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v4"/><path d="M9 11h.01M15 11h.01M12 11h.01"/></svg>
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-[14px] font-extrabold leading-tight text-white">{t('brandLine')}</p>
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-brand-400">{t('brandTag')}</p>
          </div>
        )}
      </div>

      {/* Branch selector (mobile only — the header one hides below sm) */}
      {!branchSelectorHidden && (
        <div className="sm:hidden border-b border-white/5 px-3 py-2">
          <label htmlFor="drawer-branch" className="mb-1 block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{t('filterByBranch')}</label>
          <select
            id="drawer-branch"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className="h-9 w-full rounded-lg border border-white/10 bg-white/5 px-2 text-[12px] font-semibold text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
            aria-label="Select branch"
          >
            {(user.roleSlug === 'owner' || user.roleSlug === 'admin') && <option value="">{t('allBranches')}</option>}
            {branches.map((b) => <option key={b._id} value={b._id}>{b.name} ({b.code})</option>)}
          </select>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-4">
        {visibleNav.map((section) => (
          <div key={section.title}>
            {!collapsed && (
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{locale === 'en' ? section.titleEn : section.title}</p>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + '/')) || pathname === item.href;
                const Icon = item.icon;
                const itemLabel = locale === 'en' ? item.labelEn : item.label;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={collapsed ? itemLabel : undefined}
                      className={cn(
                        'group flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-150',
                        active
                          ? 'bg-gradient-to-r from-brand-600/25 to-brand-600/5 text-brand-300 ring-1 ring-inset ring-brand-500/25'
                          : 'text-slate-400 hover:bg-white/5 hover:text-slate-100',
                        collapsed && 'justify-center px-2',
                      )}
                    >
                      <Icon size={17} strokeWidth={1.8} className={cn('shrink-0', active ? 'text-brand-400' : 'text-slate-500 group-hover:text-slate-200')} />
                      {!collapsed && <span className="truncate">{itemLabel}</span>}
                      {!collapsed && active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-400" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Collapse toggle (desktop) */}
      <div className="hidden md:block border-t border-white/5 p-2">
        <button onClick={toggleCollapsed} className="flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs text-slate-500 hover:bg-white/5 hover:text-slate-200">
          {collapsed ? <ChevronsRight size={16} /> : <><ChevronsLeft size={16} /> {t('collapseSidebar')}</>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f7f6] dark:bg-[#0c1414]">
      {/* Desktop sidebar */}
      <aside className={cn('fixed inset-y-0 left-0 z-40 hidden md:block transition-[width] duration-200', collapsed ? 'w-[68px]' : 'w-[248px]')}>
        {sidebar}
      </aside>
      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[270px] shadow-2xl">{sidebar}</div>
        </div>
      )}

      {/* Main column */}
      <div className={cn('transition-[padding] duration-200', collapsed ? 'md:pl-[68px]' : 'md:pl-[248px]')}>
        {/* Top navbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-slate-200/80 dark:border-slate-700/60 bg-white/85 dark:bg-slate-900/85 backdrop-blur px-3 sm:px-5">
          <button onClick={() => setMobileOpen(true)} className="md:hidden p-2 text-slate-500 hover:text-slate-800 dark:hover:text-white" aria-label="Menu"><Menu size={22} /></button>

          {/* Branch selector */}
          {!branchSelectorHidden && (
            <div className="relative hidden sm:block">
              <Building2 size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-600 dark:text-brand-400" />
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="h-9 appearance-none rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-8 text-[13px] font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500 max-w-[220px]"
                aria-label="Select branch"
              >
                {(user.roleSlug === 'owner' || user.roleSlug === 'admin') && <option value="">{t('allBranches')}</option>}
                {branches.map((b) => <option key={b._id} value={b._id}>{b.name} ({b.code})</option>)}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          )}

          <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
            {/* Locale toggle */}
            <button onClick={toggleLocale} className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100" title={t('languageSwitch')}>
              <Globe size={16} />{locale === 'bn' ? 'EN' : 'বাং'}
            </button>
            {/* Theme toggle */}
            <button onClick={toggleDark} className="h-9 w-9 rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100" aria-label="Theme">
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            {/* Notifications */}
            <Link href="/notifications" className="relative h-9 w-9 rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100" aria-label="Notifications">
              <Bell size={18} />
              {unread > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>}
            </Link>
            {/* Profile */}
            <div className="relative">
              <button onClick={() => setProfileOpen((v) => !v)} className="flex h-9 items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-slate-100 dark:hover:bg-slate-800">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">{(user.name || 'U').trim().charAt(0).toUpperCase()}</span>
                <span className="hidden sm:block text-left">
                  <span className="block max-w-[140px] truncate text-[12px] font-bold leading-tight text-slate-700 dark:text-slate-200">{user.name}</span>
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-400">{user.roleSlug}</span>
                </span>
                <ChevronDown size={14} className="hidden sm:block text-slate-400" />
              </button>
              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-popover">
                    <div className="border-b border-slate-100 dark:border-slate-700 px-4 py-3">
                      <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{user.name}</p>
                      <p className="truncate text-xs text-slate-400">{user.email}</p>
                    </div>
                    <Link href="/settings/profile" className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60"><UserRound size={15} /> {t('profile')}</Link>
                    <Link href="/settings/security" className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60"><KeyRound size={15} /> {t('changePassword')}</Link>
                    <button onClick={() => signOut()} className="flex w-full items-center gap-2.5 border-t border-slate-100 dark:border-slate-700 px-4 py-2.5 text-[13px] font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"><LogOut size={15} /> {t('logout')}</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

/* re-export for convenience */
export { Check };
