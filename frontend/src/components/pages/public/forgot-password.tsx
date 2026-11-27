'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { MailCheck, Send } from 'lucide-react';
import { api } from '@/lib/api';
import { Button, Card, Field, Input } from '@/components/ui/core';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    // Always show success — never reveal whether an email exists.
    await api.forgotPassword(email.trim().toLowerCase()).catch(() => undefined);
    setSent(true);
    setBusy(false);
  };

  if (sent) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <MailCheck size={52} className="mx-auto text-brand-600" strokeWidth={1.4} />
        <h1 className="mt-5 text-2xl font-black text-slate-800">চেক করুন আপনার ইনবক্স</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">যদি <strong>{email}</strong> দিয়ে কোনো অ্যাকাউন্ট থাকে, আমরা পাসওয়ার্ড রিসেট লিংক পাঠিয়েছি। স্প্যাম ফোল্ডারও দেখুন।</p>
        <Link href="/login" className="mt-6 inline-block rounded-xl bg-brand-600 px-6 py-3 font-bold text-white hover:bg-brand-700">লগইনে ফিরুন</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-20">
      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-brand-600">অ্যাকাউন্ট পুনরুদ্ধার</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-800">পাসওয়ার্ড ভুলে গেছেন?</h1>
      <p className="mt-1.5 text-sm text-slate-500">আপনার ইমেইল দিন — রিসেট লিংক পাঠিয়ে দেব।</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label="ইমেইল" required>
          <Input type="email" autoFocus autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12" />
        </Field>
        <Button type="submit" size="lg" loading={busy} className="w-full"><Send size={17} /> রিসেট লিংক পাঠান</Button>
      </form>
      <Link href="/login" className="mt-5 text-center text-[13px] font-semibold text-slate-400 hover:text-slate-600">← লগইনে ফিরুন</Link>
    </div>
  );
}
