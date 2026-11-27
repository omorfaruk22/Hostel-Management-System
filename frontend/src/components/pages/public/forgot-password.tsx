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
        <h1 className="mt-5 text-2xl font-black text-slate-800">Check your inbox</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">If <strong>{email}</strong> if an account exists, we have sent a password reset link. Check spam too.</p>
        <Link href="/login" className="mt-6 inline-block rounded-xl bg-brand-600 px-6 py-3 font-bold text-white hover:bg-brand-700">Back to login</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-20">
      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-brand-600">Account recovery</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-800">Forgot password?</h1>
      <p className="mt-1.5 text-sm text-slate-500">Enter your email — we’ll send a reset link.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label="Email" required>
          <Input type="email" autoFocus autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12" />
        </Field>
        <Button type="submit" size="lg" loading={busy} className="w-full"><Send size={17} /> Send reset link</Button>
      </form>
      <Link href="/login" className="mt-5 text-center text-[13px] font-semibold text-slate-400 hover:text-slate-600">← Back to login</Link>
    </div>
  );
}
