'use client';

import { FormEvent, Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { Button, Field, Input } from '@/components/ui/core';

function ResetForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { setError('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে'); return; }
    if (password !== confirm) { setError('নিশ্চিতকরণ পাসওয়ার্ড মেলেনি'); return; }
    setBusy(true);
    setError('');
    try {
      await api.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'রিসেট ব্যর্থ হয়েছে — লিংকটি মেয়াদোত্তীর্ণ হতে পারে');
    } finally { setBusy(false); }
  };

  if (!token) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-2xl font-black text-slate-800">অবৈধ লিংক</h1>
        <p className="mt-2 text-sm text-slate-500">পাসওয়ার্ড রিসেট লিংকটি সঠিক নয়। ইমেইল থেকে আবার চেষ্টা করুন।</p>
        <Link href="/forgot-password" className="mt-6 inline-block rounded-xl bg-brand-600 px-6 py-3 font-bold text-white">নতুন লিংক নিন</Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <ShieldCheck size={52} className="mx-auto text-emerald-500" strokeWidth={1.4} />
        <h1 className="mt-5 text-2xl font-black text-slate-800">পাসওয়ার্ড পরিবর্তিত!</h1>
        <p className="mt-2 text-sm text-slate-500">এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।</p>
        <Link href="/login" className="mt-6 inline-block rounded-xl bg-brand-600 px-6 py-3 font-bold text-white hover:bg-brand-700">লগইন করুন</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-20">
      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-brand-600">নতুন পাসওয়ার্ড</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-800">পাসওয়ার্ড রিসেট</h1>
      <p className="mt-1.5 text-sm text-slate-500">কমপক্ষে ৮ অক্ষর, একটি বড় হাতের অক্ষর ও একটি সংখ্যা।</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label="নতুন পাসওয়ার্ড" required>
          <Input type="password" autoFocus autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12" />
        </Field>
        <Field label="নিশ্চিত করুন" required>
          <Input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="h-12" />
        </Field>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-semibold text-red-700">{error}</p>}
        <Button type="submit" size="lg" loading={busy} className="w-full"><KeyRound size={17} /> পাসওয়ার্ড পরিবর্তন করুন</Button>
      </form>
    </div>
  );
}

export function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-md animate-pulse rounded-2xl bg-slate-100 mt-20" />}>
      <ResetForm />
    </Suspense>
  );
}
