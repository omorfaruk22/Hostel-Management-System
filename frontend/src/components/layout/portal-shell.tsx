'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { LayoutDashboard, FileText, BadgeDollarSign, CalendarCheck2, CalendarClock, Megaphone, BellRing, UserRound, GraduationCap, LogOut, Moon, Sun, Menu, X, type LucideIcon } from 'lucide-react';
import { useAuth, roleHome } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/core';

const ICONS: Record<string, LucideIcon> = { LayoutDashboard, FileText, BadgeDollarSign, CalendarCheck2, CalendarClock, Megaphone, BellRing, UserRound, GraduationCap };

const NAV: Record<'student' | 'guardian' | 'staff', { href: string; label: string; icon: string }[]> = {
  student: [
    { href: '/portal/student', label: 'ওভারভিউ', icon: 'LayoutDashboard' },
    { href: '/portal/student/invoices', label: 'আমার ইনভয়েস', icon: 'FileText' },
    { href: '/portal/student/payments', label: 'আমার পেমেন্ট', icon: 'BadgeDollarSign' },
    { href: '/portal/student/attendance', label: 'উপস্থিতি', icon: 'CalendarCheck2' },
    { href: '/portal/student/leave', label: 'ছুটির আবেদন', icon: 'CalendarClock' },
    { href: '/portal/student/complaints', label: 'অভিযোগ', icon: 'Megaphone' },
    { href: '/portal/student/notices', label: 'নোটিশ', icon: 'BellRing' },
    { href: '/portal/student/profile', label: 'প্রোফাইল', icon: 'UserRound' },
  ],
  guardian: [
    { href: '/portal/guardian', label: 'ওভারভিউ', icon: 'LayoutDashboard' },
    { href: '/portal/guardian/children', label: 'আমার সন্তান', icon: 'GraduationCap' },
    { href: '/portal/guardian/invoices', label: 'ইনভয়েস', icon: 'FileText' },
    { href: '/portal/guardian/payments', label: 'পেমেন্ট', icon: 'BadgeDollarSign' },
    { href: '/portal/guardian/complaints', label: 'অভিযোগ', icon: 'Megaphone' },
    { href: '/portal/guardian/notices', label: 'নোটিশ', icon: 'BellRing' },
    { href: '/portal/guardian/profile', label: 'প্রোফাইল', icon: 'UserRound' },
  ],
  staff: [
    { href: '/portal/staff', label: 'ওভারভিউ', icon: 'LayoutDashboard' },
    { href: '/portal/staff/attendance', label: 'উপস্থিতি', icon: 'CalendarCheck2' },
    { href: '/portal/staff/leave', label: 'ছুটির আবেদন', icon: 'CalendarClock' },
    { href: '/portal/staff/complaints', label: 'অভিযোগ', icon: 'Megaphone' },
    { href: '/portal/staff/notices', label: 'নোটিশ', icon: 'BellRing' },
    { href: '/portal/staff/profile', label: 'প্রোফাইল', icon: 'UserRound' },
  ],
};

const BRAND: Record<string, { title: string; subtitle: string }> = {
  student: { title: 'স্টুডেন্ট পোর্টাল', subtitle: 'শিক্ষার্থী ড্যাশবোর্ড' },
  guardian: { title: 'অভিভাবক পোর্টাল', subtitle: 'অভিভাবক ড্যাশবোর্ড' },
  staff: { title: 'স্টাফ পোর্টাল', subtitle: 'স্টাফ ড্যাশবোর্ড' },
};

export function PortalShell({ kind, children }: { kind: 'student' | 'guardian' | 'staff'; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading, signOut } = useAuth();
  const [dark, setDark] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace('/login'); return; }
    if (user.roleSlug !== kind) router.replace(roleHome(user.roleSlug));
  }, [loading, user, kind, router]);

  useEffect(() => {
    setOpen(false);
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('hms_theme') : null;
    const isDark = saved ? saved === 'dark' : window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    setDark(!!isDark);
    document.documentElement.classList.toggle('dark', !!isDark);
  }, [pathname]);

  if (loading || !user || user.roleSlug !== kind) {
    return <div className="flex h-screen items-center justify-center bg-[#f4f7f6] dark:bg-[#0c1414]"><Spinner className="h-8 w-8" /></div>;
  }

  const items = NAV[kind];
  const brand = BRAND[kind];

  const navContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-sidebar-950 to-[#0a2e2b] text-slate-300">
      <div className="flex h-16 items-center gap-3 border-b border-white/5 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/90 text-sidebar-950 font-black text-lg">হ</div>
        <div>
          <p className="text-[14px] font-extrabold text-white leading-tight">{brand.title}</p>
          <p className="text-[10px] uppercase tracking-[0.16em] text-amber-400/90">{brand.subtitle}</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {items.map((item) => {
          const Icon = ICONS[item.icon] ?? LayoutDashboard;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors',
                active ? 'bg-amber-400/15 text-amber-300 ring-1 ring-inset ring-amber-400/30' : 'text-slate-400 hover:bg-white/5 hover:text-white',
              )}
            >
              <Icon size={17} strokeWidth={1.8} />{item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/5 p-3">
        <div className="mb-2 flex items-center gap-2.5 px-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-sidebar-950">{(user.name || 'U').trim().charAt(0).toUpperCase()}</span>
          <div className="min-w-0"><p className="truncate text-[12px] font-bold text-white">{user.name}</p><p className="truncate text-[10px] text-slate-500">{user.email}</p></div>
        </div>
        <button onClick={() => signOut()} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[12px] font-medium text-red-300 hover:bg-red-500/10"><LogOut size={15} /> লগআউট</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f7f6] dark:bg-[#0c1414]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[250px] lg:block">{navContent}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[270px]">{navContent}</div>
        </div>
      )}
      <div className="lg:pl-[250px]">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/80 dark:border-slate-700/60 bg-white/85 dark:bg-slate-900/85 backdrop-blur px-4">
          <button className="lg:hidden p-2 text-slate-500" onClick={() => setOpen(true)} aria-label="মেনু">{open ? <X size={20} /> : <Menu size={20} />}</button>
          <p className="hidden lg:block text-[13px] font-semibold text-slate-500 dark:text-slate-400">স্বাগতম, <span className="text-slate-800 dark:text-slate-100">{user.name}</span></p>
          <button
            onClick={() => { const next = !dark; setDark(next); document.documentElement.classList.toggle('dark', next); window.localStorage.setItem('hms_theme', next ? 'dark' : 'light'); }}
            className="h-9 w-9 rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="থিম"
          >
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </header>
        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
