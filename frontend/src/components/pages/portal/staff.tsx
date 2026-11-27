'use client';

import { useEffect, useState } from 'react';
import { CalendarCheck2, CalendarClock, Megaphone, BellRing, Send, BadgeCheck } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/toast';
import { Card, Badge, Button, Field, Input, Select, Textarea, LoadingBlock } from '@/components/ui/core';
import { formatDate, formatDateTime } from '@/lib/utils';
import { usePortalResource, Panel, NoticeList } from './shared';

export function StaffOverviewPage() {
  const { data, loading } = usePortalResource<any>('/portal/staff/overview');
  if (loading) return <LoadingBlock />;
  if (!data) return <Card className="p-8 text-center text-sm text-slate-400">তথ্য লোড করা যায়নি — আপনার অ্যাকাউন্টের সাথে কোনো স্টাফ প্রোফাইল লিংক করা নেই।</Card>;
  const { staff, attendanceThisMonth, pendingLeaves } = data;
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-5 bg-gradient-to-r from-slate-800 to-slate-700 px-6 py-6 text-white">
          <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-amber-400 text-3xl font-black text-slate-900">{(staff?.name || '?').charAt(0)}</span>
          <div>
            <p className="text-2xl font-black">{staff?.name}</p>
            <p className="font-mono text-[12px] text-slate-300">{staff?.employeeId} · {staff?.designation}</p>
            <p className="mt-1 text-[12px] text-slate-400">{staff?.branch?.name} · যোগদান {staff?.joiningDate ? formatDate(staff.joiningDate) : '—'}</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4"><p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><CalendarCheck2 size={13} /> এই মাসে উপস্থিত</p><p className="mt-1.5 text-2xl font-black tabular-nums text-emerald-600">{attendanceThisMonth?.present ?? 0}</p><p className="text-[11px] text-slate-400">দেরি {attendanceThisMonth?.late ?? 0} · অনুপস্থিত {attendanceThisMonth?.absent ?? 0}</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><CalendarClock size={13} /> পেন্ডিং ছুটি</p><p className="mt-1.5 text-2xl font-black tabular-nums">{pendingLeaves ?? 0}</p><p className="text-[11px] text-slate-400">অনুমোদনের অপেক্ষায়</p></Card>
      </div>

      <Panel title="সাম্প্রতিক নোটিশ" action={<a href="/portal/staff/notices" className="text-[11px] font-bold text-brand-600 hover:underline">সব →</a>}><NoticeList rows={data.latestNotices} /></Panel>
    </div>
  );
}

export function StaffAttendancePage() {
  const { data, loading } = usePortalResource<any>('/portal/staff/attendance');
  const rows: any[] = Array.isArray(data) ? data : [];
  if (loading) return <LoadingBlock />;
  return (
    <Panel title="আমার উপস্থিতির ইতিহাস">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-[11px] uppercase tracking-wider text-slate-400"><th className="px-3 py-2">তারিখ</th><th className="px-3 py-2">স্ট্যাটাস</th><th className="px-3 py-2">নোট</th></tr></thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
            {rows.map((r) => <tr key={r._id}><td className="px-3 py-2.5">{formatDate(r.date)}</td><td className="px-3 py-2.5"><Badge tone={r.status === 'present' ? 'green' : r.status === 'absent' ? 'red' : 'amber'}>{r.status}</Badge></td><td className="px-3 py-2.5 text-slate-500">{r.note ?? '—'}</td></tr>)}
            {rows.length === 0 && <tr><td colSpan={3} className="px-3 py-8 text-center text-sm text-slate-400">কোনো রেকর্ড নেই।</td></tr>}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function StaffLeavePage() {
  const toast = useToast();
  const [form, setForm] = useState({ startDate: '', endDate: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!form.startDate || !form.endDate || !form.reason.trim()) { toast('error', 'সব ঘর পূরণ করুন'); return; }
    setBusy(true);
    try {
      await api.post('/leave-requests', { personType: 'staff', ...form });
      toast('success', 'ছুটির আবেদন জমা হয়েছে');
      setForm({ startDate: '', endDate: '', reason: '' });
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'জমা ব্যর্থ'); } finally { setBusy(false); }
  };
  return (
    <div className="max-w-lg">
      <Panel title="ছুটির আবেদন">
        <div className="space-y-4">
          <Field label="শুরুর তারিখ" required><Input type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} /></Field>
          <Field label="শেষের তারিখ" required><Input type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} /></Field>
          <Field label="কারণ" required><Textarea value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} rows={3} /></Field>
          <Button onClick={submit} loading={busy} className="w-full"><Send size={15} /> আবেদন জমা দিন</Button>
        </div>
      </Panel>
    </div>
  );
}

export function StaffComplaintsPage() {
  const toast = useToast();
  const [form, setForm] = useState({ category: 'other', title: '', description: '', priority: 'medium' });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!form.title.trim() || !form.description.trim()) { toast('error', 'শিরোনাম ও বিবরণ দিন'); return; }
    setBusy(true);
    try {
      await api.post('/complaints', form);
      toast('success', 'অভিযোগ জমা হয়েছে');
      setForm({ category: 'other', title: '', description: '', priority: 'medium' });
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'জমা ব্যর্থ'); } finally { setBusy(false); }
  };
  return (
    <div className="max-w-xl">
      <Panel title="অভিযোগ / সমস্যা জানান">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="ক্যাটাগরি">
              <Select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                {['room', 'electricity', 'water', 'internet', 'food', 'security', 'other'].map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="অগ্রাধিকার">
              <Select value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}>
                <option value="low">নিম্ন</option><option value="medium">মাঝারি</option><option value="high">উচ্চ</option><option value="urgent">জরুরি</option>
              </Select>
            </Field>
          </div>
          <Field label="শিরোনাম" required><Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></Field>
          <Field label="বিস্তারিত" required><Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={4} /></Field>
          <Button onClick={submit} loading={busy}><Send size={15} /> জমা দিন</Button>
        </div>
      </Panel>
    </div>
  );
}

export function StaffNoticesPage() {
  const { data, loading } = usePortalResource<any>('/portal/staff/notices');
  if (loading) return <LoadingBlock />;
  const rows = Array.isArray(data) ? data : data?.items;
  return <Panel title="নোটিশ বোর্ড"><NoticeList rows={rows} /></Panel>;
}

export function StaffProfilePage() {
  const { data, loading } = usePortalResource<any>('/portal/staff/overview');
  if (loading) return <LoadingBlock />;
  const s = data?.staff;
  return (
    <Panel title="আমার প্রোফাইল">
      <div className="flex items-center gap-4">
        <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-slate-800 text-3xl font-black text-amber-400">{(s?.name || '?').charAt(0)}</span>
        <div>
          <p className="text-xl font-black">{s?.name}</p>
          <p className="font-mono text-[12px] text-slate-400">{s?.employeeId}</p>
          <Badge tone="blue" className="mt-1.5"><BadgeCheck size={11} /> {s?.designation}</Badge>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 text-sm">
        <div><p className="text-[10px] font-bold uppercase text-slate-400">বিভাগ</p><p className="mt-0.5 font-medium">{s?.department ?? '—'}</p></div>
        <div><p className="text-[10px] font-bold uppercase text-slate-400">ফোন</p><p className="mt-0.5 font-medium">{s?.phone ?? '—'}</p></div>
        <div><p className="text-[10px] font-bold uppercase text-slate-400">ইমেইল</p><p className="mt-0.5 font-medium">{s?.email ?? '—'}</p></div>
        <div><p className="text-[10px] font-bold uppercase text-slate-400">যোগদান</p><p className="mt-0.5 font-medium">{s?.joiningDate ? formatDate(s.joiningDate) : '—'}</p></div>
      </div>
    </Panel>
  );
}
