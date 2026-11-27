'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight, Building2, GraduationCap, BedDouble, BadgeDollarSign, CalendarCheck2, UtensilsCrossed,
  Megaphone, Wrench, BarChart3, ShieldCheck, FileText, UsersRound, CheckCircle2, MapPin,
} from 'lucide-react';
import { api } from '@/lib/api';

const FEATURES = [
  { icon: Building2, title: 'মাল্টি-ব্রাঞ্চ', desc: 'একাধিক হোস্টেল শাখা — আলাদা ভবন, রুম, বেড, স্টাফ ও হিসাব; সেন্ট্রাল তদারকি সহ।' },
  { icon: GraduationCap, title: 'ভর্তি থেকে গ্র্যাজুয়েশন', desc: 'আবেদন → অনুমোদন → শিক্ষার্থী প্রোফাইল → রুম বরাদ্দ — সম্পূর্ণ ডিজিটাল ফ্লো।' },
  { icon: BedDouble, title: 'রুম ও বেড ম্যাট্রিক্স', desc: 'খালি/দখলকৃত বেড রিয়েল-টাইমে, ডবল-অ্যালোকেশন প্রতিরোধ, ক্যাটাগরি ও লিঙ্গ নীতি সহ।' },
  { icon: BadgeDollarSign, title: 'ফি ও হিসাব', desc: 'অটো মাসিক ইনভয়েস, বিকাশ/নগদ/ব্যাংক/নগদ, ডুপ্লিকেট-নিরাপদ পেমেন্ট এবং সম্পূর্ণ লেজার।' },
  { icon: CalendarCheck2, title: 'উপস্থিতি ও ছুটি', desc: 'দৈনিক উপস্থিতি, ছুটির আবেদন ও অনুমোদন, আউটপাস এবং অভিভাবক নোটিফিকেশন।' },
  { icon: UtensilsCrossed, title: 'মিল ম্যানেজমেন্ট', desc: 'মিল প্ল্যান, দৈনিক মেনু, গ্রহণ রেকর্ড ও মাসিক মিল রিপোর্ট।' },
  { icon: Megaphone, title: 'অভিযোগ ব্যবস্থাপনা', desc: 'অগ্রাধিকারভিত্তিক অভিযোগ ট্র্যাকিং ও SLA-ভিত্তিক সমাধান।' },
  { icon: Wrench, title: 'রক্ষণাবেক্ষণ', desc: 'মেরামত অনুরোধ → অ্যাসাইন → খরচ ট্র্যাকিং — সব নথিভুক্ত।' },
  { icon: BarChart3, title: '১৪ ধরনের রিপোর্ট', desc: 'দখল, বকেয়া, লাভ-ক্ষতি, শাখা তুলনা — প্রিন্ট/CSV এক্সপোর্ট সহ।' },
  { icon: ShieldCheck, title: 'এন্টারপ্রাইজ সিকিউরিটি', desc: '৯টি ভূমিকা, ডালাবদ্ধ অনুমতি (RBAC), শাখা-স্তরীয় অ্যাক্সেস নিয়ন্ত্রণ, অডিট লগ।' },
  { icon: FileText, title: 'সম্পূর্ণ অডিট ট্রেইল', desc: 'কে কখন কী পরিবর্তন করেছে — প্রতিটি সংবেদনশীল কাজের অপরিবর্তনীয় রেকর্ড।' },
  { icon: UsersRound, title: '৩টি পোর্টাল', desc: 'শিক্ষার্থী, অভিভাবক ও স্টাফ — নিজের তথ্য, ইনভয়েস, উপস্থিতি ও নোটিশ নিজেই দেখুন।' },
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
          <p className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-brand-300"><span className="h-1.5 w-1.5 rounded-full bg-brand-400" /> এন্টারপ্রাইজ · মাল্টি-ব্রাঞ্চ · বাংলা-ফার্স্ট</p>
          <h1 className="mt-6 max-w-3xl text-4xl font-black leading-[1.15] tracking-tight sm:text-5xl lg:text-6xl">
            সব হোস্টেল শাখা —<br /><span className="bg-gradient-to-r from-brand-300 via-teal-200 to-amber-300 bg-clip-text text-transparent">এক প্ল্যাটফর্মে</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">ভর্তি, রুম বরাদ্দ, ফি সংগ্রহ, হিসাব, উপস্থিতি, মিল, অভিযোগ, বেতন ও রিপোর্ট — আপনার পুরো হোস্টেল অপারেশন একটি আধুনিক, নিরাপদ সফটওয়্যারে।</p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link href="/login" className="group inline-flex h-13 items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-teal-500 px-7 py-4 text-base font-extrabold text-white shadow-lg shadow-brand-900/50 transition-transform hover:-translate-y-0.5">পোর্টালে লগইন করুন <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" /></Link>
            <Link href="/contact" className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-7 py-4 text-base font-bold text-slate-200 hover:border-slate-500 hover:text-white">পরামর্শের জন্য যোগাযোগ</Link>
          </div>
          <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 text-[12px] font-semibold text-slate-400">
            {['ডেমো ডেটা নেই — ১০০% রিয়েল', 'MongoDB Atlas', 'RBAC + অডিট লগ', 'Vercel + VPS/AWS'].map((x) => (
              <span key={x} className="flex items-center gap-2"><CheckCircle2 size={14} className="text-brand-400" />{x}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Branches */}
      {branches.length > 0 && (
        <section className="border-b border-slate-200/70 bg-white py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-600">আমাদের শাখাসমূহ</p>
            <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
              {branches.map((b: any) => (
                <div key={b._id} className="min-w-[210px] rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand-100 text-brand-700"><Building2 size={17} /></span>
                  <p className="mt-2.5 font-extrabold text-slate-800">{b.name}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500"><MapPin size={11} />{b.city ?? b.district ?? ''} · {b.type === 'boys' ? 'ছেলেদের' : b.type === 'girls' ? 'মেয়েদের' : 'যৌথ'}</p>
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
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-600">সব মডিউল</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-800 sm:text-4xl">যা যা পাচ্ছেন</h2>
            <p className="mt-2 text-slate-500">স্কুল-কলেজ থেকে শুরু করে পেশাদার ছাত্রাবাস — সব ধরনের হোস্টেল অপারেশনের জন্য প্রস্তুত।</p>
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

      {/* CTA */}
      <section className="bg-gradient-to-br from-brand-800 via-brand-700 to-teal-800 py-14 text-white">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-black sm:text-3xl">শুরু করতে প্রস্তুত?</h2>
          <p className="mt-2 text-brand-100">আপনার লগইন তথ্য নিয়ে এখনই ড্যাশবোর্ডে ঢুকে পড়ুন। অ্যাকাউন্ট না থাকলে আমাদের সাথে যোগাযোগ করুন।</p>
          <Link href="/login" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 font-extrabold text-brand-800 shadow hover:bg-brand-50">লগইন পেজে যান <ArrowRight size={17} /></Link>
        </div>
      </section>
    </div>
  );
}
