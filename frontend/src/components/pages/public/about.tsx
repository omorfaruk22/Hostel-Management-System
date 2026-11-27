'use client';

import Link from 'next/link';
import { Target, Heart, ShieldCheck, Building2 } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-600">About us</p>
      <h1 className="mt-2 text-4xl font-black tracking-tight text-slate-800">Hostel Management System</h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">An enterprise platform taking Bangladesh’s multi-branch hostel operations from paper to fully digital. One owner, many branches — everything in one place.</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {[
          { icon: Target, title: 'Our mission', desc: 'Every step of hostel operations — from admission to income accounting — accurate, fast and transparent.' },
          { icon: Heart, title: 'Trust & Security', desc: 'Student personal data is encrypted, access-controlled, with every action audited.' },
          { icon: Building2, title: 'Multi-branch first', desc: 'Branch-scoped data with central reporting and oversight — just like a large institution wants.' },
          { icon: ShieldCheck, title: 'Integrity', desc: 'No demo data. Everything you see is your own real data.' },
        ].map((v) => (
          <div key={v.title} className="rounded-2xl border border-slate-200 bg-white p-6">
            <v.icon size={22} className="text-brand-600" strokeWidth={1.8} />
            <h2 className="mt-3 font-extrabold text-slate-800">{v.title}</h2>
            <p className="mt-1 text-[14px] leading-relaxed text-slate-500">{v.desc}</p>
          </div>
        ))}
      </div>
      <div className="mt-10 rounded-2xl bg-sidebar-950 p-8 text-center text-white">
        <p className="text-xl font-extrabold">Want to discuss your hostel?</p>
        <p className="mt-1.5 text-sm text-slate-400">Message us on the contact page — we usually reply within 24 hours.</p>
        <Link href="/contact" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-500 px-6 py-3 font-bold text-white hover:bg-brand-400">Contact us</Link>
      </div>
    </div>
  );
}
