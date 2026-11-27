'use client';

import { useState } from 'react';
import { Send, CheckCircle2, Mail, Phone, MapPin } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { Button, Card, Field, Input, Textarea } from '@/components/ui/core';

export function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!form.name.trim() || !form.subject.trim() || !form.message.trim()) { setError('নাম, বিষয় ও বার্তা আবশ্যক'); return; }
    setBusy(true);
    setError('');
    try {
      await api.post('/settings/contact', { name: form.name.trim(), email: form.email || undefined, phone: form.phone || undefined, subject: form.subject.trim(), message: form.message.trim() });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'বার্তা পাঠাতে ব্যর্থ হয়েছে — আবার চেষ্টা করুন');
    } finally { setBusy(false); }
  };

  if (sent) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <CheckCircle2 size={56} className="mx-auto text-emerald-500" strokeWidth={1.4} />
        <h1 className="mt-5 text-2xl font-black text-slate-800">বার্তা পৌঁছেছে! 🎉</h1>
        <p className="mt-2 text-slate-500">ধন্যবাদ, {form.name}। আমরা শীঘ্রই আপনার সাথে যোগাযোগ করব।</p>
        <button onClick={() => { setSent(false); setForm({ name: '', email: '', phone: '', subject: '', message: '' }); }} className="mt-6 text-sm font-bold text-brand-600 hover:underline">আরেকটি বার্তা পাঠান</button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-600">যোগাযোগ</p>
      <h1 className="mt-2 text-4xl font-black tracking-tight text-slate-800">আমাদের সাথে কথা বলুন</h1>
      <div className="mt-10 grid gap-8 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-2">
          {[
            { icon: Mail, label: 'ইমেইল', value: 'info@hostel.example.com' },
            { icon: Phone, label: 'ফোন', value: '+৮৮০ ১৭০০-০০০০০০' },
            { icon: MapPin, label: 'অফিস', value: 'হোস্টেল সদর দপ্তর, চট্টগ্রাম, বাংলাদেশ' },
          ].map((c) => (
            <div key={c.label} className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5">
              <span className="rounded-xl bg-brand-50 p-3 text-brand-600"><c.icon size={20} /></span>
              <span><span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">{c.label}</span><span className="mt-1 font-semibold text-slate-700">{c.value}</span></span>
            </div>
          ))}
        </div>
        <Card className="p-6 lg:col-span-3">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="আপনার নাম" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="নাম" /></Field>
            <Field label="ইমেইল"><Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="you@example.com" /></Field>
            <Field label="ফোন"><Input type="tel" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="01XXXXXXXXX" /></Field>
            <Field label="বিষয়" required><Input value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} placeholder="কী নিয়ে কথা বলতে চান?" /></Field>
            <div className="sm:col-span-2"><Field label="বার্তা" required><Textarea value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} rows={5} placeholder="বিস্তারিত লিখুন…" /></Field></div>
          </div>
          {error && <p className="mt-3 text-[13px] font-semibold text-red-600">{error}</p>}
          <Button className="mt-4 w-full" size="lg" loading={busy} onClick={submit}><Send size={17} /> বার্তা পাঠান</Button>
        </Card>
      </div>
    </div>
  );
}
