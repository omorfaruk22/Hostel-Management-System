'use client';

import { useCallback, useEffect, useState } from 'react';
import { Building2, Inbox, Save, Settings as SettingsIcon, Check, X } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Button, Card, Input, Select, Field, Textarea, LoadingBlock } from '@/components/ui/core';
import { cn, formatDateTime } from '@/lib/utils';

type Tab = 'org' | 'inbox';

export function SettingsPage() {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('org');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<any>({});
  const [messages, setMessages] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, m] = await Promise.all([
        api.get<any>('/settings'),
        api.get<any>('/settings/contact-messages?limit=50').catch(() => ({ items: [] })),
      ]);
      setForm(s ?? {});
      setMessages(m?.items ?? (Array.isArray(m) ? m : []));
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Could not load settings');
    } finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const { _id, key, createdAt, updatedAt, __v, ...payload } = form;
      await api.patch('/settings', payload);
      toast('success', 'Settings saved');
      load();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Failed to save');
    } finally { setSaving(false); }
  };

  const setMsgStatus = async (id: string, status: string) => {
    try { await api.patch(`/settings/contact-messages/${id}`, { status }); toast('success', 'Updated'); load(); }
    catch { toast('error', 'Failed'); }
  };

  const bind = (key: string) => ({
    value: form[key] ?? '',
    onChange: (e: any) => setForm((f: any) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'number' ? Number(e.target.value) : e.target.value })),
  });

  if (loading) return <LoadingBlock label="Loading settings…" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><SettingsIcon size={20} className="text-brand-600" /> Settings</h1>
          <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">Organization info, invoice defaults, language and notification preferences</p>
        </div>
        {tab === 'org' && <Button onClick={save} loading={saving}><Save size={16} /> Save</Button>}
      </div>

      <div className="flex gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-1 w-fit">
        {[{ id: 'org' as Tab, label: 'Organization', icon: Building2 }, { id: 'inbox' as Tab, label: `Message inbox (${messages.length})`, icon: Inbox }].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={cn('flex h-8 items-center gap-1.5 rounded-lg px-4 text-[12px] font-bold', tab === t.id ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-100')}><t.icon size={14} />{t.label}</button>
        ))}
      </div>

      {tab === 'org' && (
        <Card className="p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="Organization name"><Input {...bind('orgName')} /></Field>
            <Field label="Logo URL"><Input {...bind('logo')} placeholder="https://…" /></Field>
            <Field label="Website"><Input {...bind('website')} placeholder="https://…" /></Field>
            <Field label="Email"><Input type="email" {...bind('contactEmail')} /></Field>
            <Field label="Phone"><Input {...bind('contactPhone')} /></Field>
            <Field label="Address"><Input {...bind('address')} /></Field>
            <Field label="Currency"><Select {...bind('currency')}><option value="BDT">BDT (৳)</option><option value="INR">INR (₹)</option><option value="USD">USD ($)</option></Select></Field>
            <Field label="Timezone"><Select {...bind('timezone')}><option value="Asia/Dhaka">Asia/Dhaka (GMT+6)</option><option value="Asia/Kolkata">Asia/Kolkata (GMT+5:30)</option><option value="UTC">UTC</option></Select></Field>
            <Field label="Default language"><Select {...bind('language')}><option value="bn">Bangla</option><option value="en">English</option></Select></Field>
            <Field label="Invoice prefix"><Input {...bind('invoicePrefix')} placeholder="INV-" /></Field>
            <Field label="Invoice payment terms (days)"><Input type="number" min={1} max={28} {...bind('invoiceDueDays')} /></Field>
            <Field label="Late fee (flat ৳)"><Input type="number" min={0} {...bind('lateFeeFlat')} /></Field>
            <Field label="Late fee (%)"><Input type="number" min={0} max={100} {...bind('lateFeePercent')} /></Field>
            <Field label="Grace days"><Input type="number" min={0} {...bind('graceDays')} /></Field>
            <Field label="Minimum password length"><Input type="number" min={6} {...bind('passwordMinLength')} /></Field>
            <Field label="Session timeout (minutes)"><Input type="number" min={5} {...bind('sessionTimeoutMinutes')} /></Field>
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-sm"><input type="checkbox" checked={!!form.notifyEmail} onChange={(e) => setForm((f: any) => ({ ...f, notifyEmail: e.target.checked }))} /> Email notifications</label>
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-sm"><input type="checkbox" checked={!!form.notifySms} onChange={(e) => setForm((f: any) => ({ ...f, notifySms: e.target.checked }))} /> SMS notifications</label>
            <div className="sm:col-span-2 lg:col-span-3"><Field label="Backup notes"><Textarea {...bind('backupNotes')} rows={2} placeholder="e.g. weekly Atlas backup + pg_dump schedule…" /></Field></div>
          </div>
        </Card>
      )}

      {tab === 'inbox' && (
        <Card>
          <div className="border-b border-slate-100 dark:border-slate-700/60 px-5 py-3.5"><h2 className="text-[14px] font-bold text-slate-800 dark:text-slate-100">Contact message (Contact form)</h2></div>
          <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
            {messages.length === 0 && <p className="px-5 py-10 text-center text-sm text-slate-400">No messages.</p>}
            {messages.map((m) => (
              <div key={m._id} className="flex items-start gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100">{m.subject}</p>
                  <p className="mt-0.5 text-[12px] text-slate-500">{m.name} · {m.email ?? m.phone ?? ''} · {formatDateTime(m.createdAt)}</p>
                  <p className="mt-1.5 text-[13px] text-slate-600 dark:text-slate-300">{m.message}</p>
                </div>
                <div className="flex flex-col gap-1">
                  <button onClick={() => setMsgStatus(m._id, 'read')} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-brand-600" title="Read"><Check size={15} /></button>
                  <button onClick={() => setMsgStatus(m._id, 'resolved')} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-emerald-600" title="Resolved"><X size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
