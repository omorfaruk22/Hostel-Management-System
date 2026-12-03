'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight, Building2, GraduationCap, BedDouble, BadgeDollarSign, CalendarCheck2, UtensilsCrossed,
  Megaphone, Wrench, BarChart3, ShieldCheck, FileText, UsersRound, CheckCircle2, MapPin,
} from 'lucide-react';
import { api } from '@/lib/api';
import { CostGuideAdStrip, CostGuideSection } from '@/components/cost-guide';

const FEATURES = [
  { icon: Building2, title: 'Multi-branch', desc: 'Multiple hostel branches — separate buildings, rooms, beds, staff and accounts; with central oversight.' },
  { icon: GraduationCap, title: 'From admission to graduation', desc: 'Application → Approval → Student profile → Room allocation — a fully digital flow.' },
  { icon: BedDouble, title: 'Room & Bed Matrix', desc: 'Real-time vacant/occupied beds, double-allocation prevention, with category and gender policy.' },
  { icon: BadgeDollarSign, title: 'Fees & Accounts', desc: 'Automatic monthly invoices, bKash/Nagad/bank payments, duplicate-safe processing and a complete ledger.' },
  { icon: CalendarCheck2, title: 'Attendance & Leave', desc: 'Daily attendance, leave applications and approvals, outpasses and guardian notifications.' },
  { icon: UtensilsCrossed, title: 'Meal Management', desc: 'Meal plans, daily menu, consumption records and monthly meal reports.' },
  { icon: Megaphone, title: 'Complaint Management', desc: 'Priority-based complaint tracking and SLA-driven resolution.' },
  { icon: Wrench, title: 'Maintenance', desc: 'Repair request → assign → cost tracking — all documented.' },
  { icon: BarChart3, title: '14 report types', desc: 'Occupancy, dues, profit/loss, branch comparison — with print/CSV export.' },
  { icon: ShieldCheck, title: 'Enterprise Security', desc: '9 roles, granular permissions (RBAC), branch-level access control, audit logs.' },
  { icon: FileText, title: 'Complete audit trail', desc: 'Who changed what and when — an immutable record of every sensitive action.' },
  { icon: UsersRound, title: '3 portals', desc: 'Students, guardians and staff — check your own info, invoices, attendance and notices yourself.' },
];

export function HomePage() {
  const [branches, setBranches] = useState<any[]>([]);
  useEffect(() => {
    api.get<any[]>('/branches/public').then((d) => setBranches(Array.isArray(d) ? d : [])).catch(() => setBranches([]));
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-sidebar-950 text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -left-32 top-16 h-96 w-96 rounded-full bg-brand-600/20 blur-3xl" />
          <div className="absolute right-0 bottom-0 h-80 w-80 rounded-full bg-amber-400/10 blur-3xl" />
          <svg className="absolute inset-0 h-full w-full opacity-[0.05]" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M 48 0 L 0 0 0 48" fill="none" stroke="white" strokeWidth="1"/></pattern></defs><rect width="100%" height="100%" fill="url(#grid)" /></svg>
        </div>
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24 lg:py-28">
          <p className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-brand-300"><span className="h-1.5 w-1.5 rounded-full bg-brand-400" /> Enterprise · Multi-branch · Bangla-first</p>
          <h1 className="mt-6 max-w-3xl text-4xl font-black leading-[1.15] tracking-tight sm:text-5xl lg:text-6xl">
            All hostel branches —<br /><span className="bg-gradient-to-r from-brand-300 via-teal-200 to-amber-300 bg-clip-text text-transparent">One platform</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">Admission, allocation, fee collection, accounts, attendance, meals, complaints, payroll and reports — your entire hostel operation in one modern, secure system.</p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link href="/login" className="group inline-flex h-13 items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-teal-500 px-7 py-4 text-base font-extrabold text-white shadow-lg shadow-brand-900/50 transition-transform hover:-translate-y-0.5">Log in to the portal <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" /></Link>
            <Link href="/contact" className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-7 py-4 text-base font-bold text-slate-200 hover:border-slate-500 hover:text-white">Contact us for advice</Link>
          </div>
          <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 text-[12px] font-semibold text-slate-400">
            {['No demo data — 100% real', 'MongoDB Atlas', 'RBAC + Audit Log', 'Vercel + VPS/AWS'].map((x) => (
              <span key={x} className="flex items-center gap-2"><CheckCircle2 size={14} className="text-brand-400" />{x}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Cost ad strip */}
      <CostGuideAdStrip />

      {/* Branches */}
      {branches.length > 0 && (
        <section className="border-b border-slate-200/70 bg-white py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-600">Our branches</p>
            <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
              {branches.map((b: any) => (
                <div key={b._id} className="min-w-[210px] rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand-100 text-brand-700"><Building2 size={17} /></span>
                  <p className="mt-2.5 font-extrabold text-slate-800">{b.name}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500"><MapPin size={11} />{b.city ?? b.district ?? ''} · {b.type === 'boys' ? 'Boys' : b.type === 'girls' ? 'Girls' : 'Mixed'}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Features */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-600">All modules</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-800 sm:text-4xl">What you get</h2>
            <p className="mt-2 text-slate-500">From schools and colleges to professional halls of residence — ready for every kind of hostel operation.</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="group rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-popover">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white"><f.icon size={20} strokeWidth={1.8} /></span>
                <h3 className="mt-3.5 font-extrabold text-slate-800">{f.title}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Monthly cost transparency */}
      <CostGuideSection />

      {/* CTA */}
      <section className="bg-gradient-to-br from-brand-800 via-brand-700 to-teal-800 py-14 text-white">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-black sm:text-3xl">Ready to get started?</h2>
          <p className="mt-2 text-brand-100">Grab your login details and jump straight into the dashboard. No account? Contact us.</p>
          <Link href="/login" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 font-extrabold text-brand-800 shadow hover:bg-brand-50">Go to login page <ArrowRight size={17} /></Link>
        </div>
      </section>
    </div>
  );
}
