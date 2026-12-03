'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About us' },
  { href: '/contact', label: 'Contact' },
];

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);

  // Close the menu on navigation
  useEffect(() => { setOpen(false); }, [pathname]);
  // Close on outside tap / Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onDown = (e: MouseEvent | TouchEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); document.removeEventListener('touchstart', onDown); };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur">
      <div ref={ref} className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-800 text-lg font-black text-white">H</span>
          <span className="hidden leading-tight min-[400px]:block">
            <span className="block text-[15px] font-extrabold text-slate-800">Hostel Management</span>
            <span className="block text-[9px] font-bold uppercase tracking-[0.2em] text-brand-600">Enterprise Multi-Branch</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 text-[13px] font-semibold text-slate-600 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={cn('rounded-lg px-3 py-2 hover:bg-slate-100', pathname === n.href && 'bg-slate-100 text-brand-700')}>{n.label}</Link>
          ))}
          <Link href="/login" className="ml-1 rounded-lg bg-brand-600 px-4 py-2 font-bold text-white shadow-sm hover:bg-brand-700">Login</Link>
        </nav>

        {/* Mobile: Login + hamburger */}
        <div className="flex items-center gap-1.5 md:hidden">
          <Link href="/login" className="rounded-lg bg-brand-600 px-4 py-2 text-[13px] font-bold text-white shadow-sm hover:bg-brand-700">Login</Link>
          <button type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Mobile dropdown */}
        {open && (
          <div className="absolute inset-x-4 top-full mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-popover md:hidden">
            <nav className="grid p-2 text-[15px] font-semibold text-slate-700">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className={cn('rounded-xl px-4 py-3.5 hover:bg-slate-50', pathname === n.href && 'bg-brand-50 text-brand-800')}>{n.label}</Link>
              ))}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
