'use client';

import { FormEvent, Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, LogIn, Mail, Lock, ShieldCheck, BedDouble } from 'lucide-react';
import { useAuth, roleHome } from '@/lib/auth';
import { ApiRequestError } from '@/lib/api';
import { Button, Input, Field } from '@/components/ui/core';
import { useToast } from '@/components/ui/toast';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next');
  const { signIn } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) { setError('ইমেইল ও পাসওয়ার্ড দিন'); return; }
    setBusy(true);
    setError('');
    try {
      const user = await signIn(email.trim().toLowerCase(), password);
      toast('success', `স্বাগতম, ${user.name}!`);
      const dest = next && next.startsWith('/') ? next : roleHome(user.roleSlug);
      router.replace(dest);
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : 'লগইন ব্যর্থ হয়েছে';
      setError(msg);
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="w-full max-w-md">
      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-brand-600">স্বাগতম</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-800">লগইন করুন</h1>
      <p className="mt-1.5 text-sm text-slate-500">আপনার দেওয়া অ্যাকাউন্ট দিয়ে সাইন ইন করুন — শিক্ষার্থী, অভিভাবক, স্টাফ বা এডমিন।</p>

      <div className="mt-7 space-y-4">
        <Field label="ইমেইল" required>
          <div className="relative">
            <Mail size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input type="email" autoComplete="email" autoFocus placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 pl-11 text-[15px]" />
          </div>
        </Field>
        <Field label="পাসওয়ার্ড" required>
          <div className="relative">
            <Lock size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 pl-11 pr-12 text-[15px]" />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label={show ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}>
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </Field>
      </div>

      {error && <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-semibold text-red-700">{error}</div>}

      <Button type="submit" size="lg" loading={busy} className="mt-6 w-full"><LogIn size={18} /> {busy ? 'সাইন ইন হচ্ছে…' : 'সাইন ইন'}</Button>

      <div className="mt-5 flex items-center justify-between text-[13px]">
        <Link href="/forgot-password" className="font-semibold text-brand-700 hover:underline">পাসওয়ার্ড ভুলে গেছেন?</Link>
        <Link href="/" className="text-slate-400 hover:text-slate-600">← হোমে ফিরুন</Link>
      </div>

      <p className="mt-8 rounded-xl bg-slate-50 px-4 py-3 text-[11px] leading-relaxed text-slate-400"><ShieldCheck size={12} className="mr-1 inline text-brand-600" /> আপনার পাসওয়ার্ড এনক্রিপ্টেডভাবে সংরক্ষিত। ৫ বার ভুল করলে অ্যাকাউন্ট সাময়িকভাবে লক হবে।</p>
    </form>
  );
}

export function LoginPage() {
  return (
    <div className="grid min-h-[calc(100vh-64px)] lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-sidebar-950 p-10 text-white lg:flex">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 bottom-24 h-80 w-80 rounded-full bg-brand-600/25 blur-3xl" />
          <div className="absolute right-10 top-16 h-56 w-56 rounded-full bg-amber-400/10 blur-3xl" />
        </div>
        <div className="relative flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 font-black text-sidebar-950">হ</span>
          <span className="text-sm font-extrabold uppercase tracking-[0.18em] text-brand-300">হোস্টেল ম্যানেজমেন্ট</span>
        </div>
        <div className="relative">
          <BedDouble size={44} className="text-amber-400" strokeWidth={1.4} />
          <h2 className="mt-5 text-4xl font-black leading-tight tracking-tight">এক লগইনে —<br />পুরো হোস্টেলের<br />নিয়ন্ত্রণ</h2>
          <p className="mt-4 max-w-sm leading-relaxed text-slate-400">ভর্তি, বেড, ফি, হিসাব, উপস্থিতি, মিল, অভিযোগ ও রিপোর্ট — সব কিছু এক জায়গায়, রিয়েল-টাইমে।</p>
          <ul className="mt-8 space-y-2.5 text-[13px] font-semibold text-slate-300">
            <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand-400" /> ৯টি ভূমিকার পৃথক ড্যাশবোর্ড</li>
            <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand-400" /> সব শাখার একত্রিত তদারকি</li>
            <li className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand-400" /> প্রতিটি কাজের অডিট লগ</li>
          </ul>
        </div>
        <p className="relative text-[11px] text-slate-600">© {new Date().getFullYear()} হোস্টেল ম্যানেজমেন্ট সিস্টেম</p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center bg-white px-6 py-14 sm:px-12">
        <Suspense fallback={<div className="h-96 w-full max-w-md animate-pulse rounded-2xl bg-slate-100" />}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
