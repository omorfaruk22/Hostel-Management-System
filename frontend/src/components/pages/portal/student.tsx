'use client';

import { useEffect, useState } from 'react';
import { BedDouble, FileText, BadgeDollarSign, CalendarCheck2, CalendarClock, Megaphone, BellRing, UserRound, Send } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/toast';
import { Card, Badge, Button, Field, Input, Select, Textarea, LoadingBlock } from '@/components/ui/core';
import { formatBDT, formatDate, cn } from '@/lib/utils';
import { usePortalResource, Panel, InvoiceTable, PaymentList, NoticeList } from './shared';

export function StudentOverviewPage() {
  const { data, loading } = usePortalResource<any>('/portal/student/overview');
  if (loading) return <LoadingBlock />;
  if (!data) return <Card className="p-8 text-center text-sm text-slate-400">তথ্য লোড করা যায়নি।</Card>;
  const { student, dues, attendanceThisMonth, pendingLeaves, openComplaints } = data;
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-5 bg-gradient-to-r from-brand-800 via-brand-700 to-teal-700 px-6 py-6 text-white">
          <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/15 text-3xl font-black backdrop-blur">{(student?.name || '?').charAt(0)}</span>
          <div className="min-w-0">
            <p className="text-2xl font-black">{student?.name}</p>
            <p className="font-mono text-[12px] text-brand-200">{student?.studentId} · {student?.branch?.name}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] text-teal-100"><BedDouble size={14} /> রুম {student?.currentRoom?.roomNumber ?? '—'} · বেড {student?.currentBed?.bedNumber ?? '—'}</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4"><p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><FileText size={13} /> বকেয়া</p><p className="mt-1.5 text-2xl font-black tabular-nums text-rose-600 dark:text-rose-400">{formatBDT(dues?.total)}</p><p className="text-[11px] text-slate-400">{dues?.invoiceCount ?? 0} টি ইনভয়েস</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><CalendarCheck2 size={13} /> এই মাসে উপস্থিত</p><p className="mt-1.5 text-2xl font-black tabular-nums text-emerald-600">{attendanceThisMonth?.present ?? 0}</p><p className="text-[11px] text-slate-400">অনুপস্থিত {attendanceThisMonth?.absent ?? 0} · দেরি {attendanceThisMonth?.late ?? 0}</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><CalendarClock size={13} /> পেন্ডিং ছুটি</p><p className="mt-1.5 text-2xl font-black tabular-nums">{pendingLeaves ?? 0}</p><p className="text-[11px] text-slate-400">অনুমোদনের অপেক্ষায়</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><Megaphone size={13} /> খোলা অভিযোগ</p><p className="mt-1.5 text-2xl font-black tabular-nums">{openComplaints ?? 0}</p><p className="text-[11px] text-slate-400">সমাধানের অপেক্ষায়</p></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="সাম্প্রতিক ইনভয়েস" action={<a href="/portal/student/invoices" className="text-[11px] font-bold text-brand-600 hover:underline">সব →</a>}><InvoiceTable rows={data.recentInvoices} /></Panel>
        <Panel title="সাম্প্রতিক পেমেন্ট" action={<a href="/portal/student/payments" className="text-[11px] font-bold text-brand-600 hover:underline">সব →</a>}><PaymentList rows={data.recentPayments} /></Panel>
      </div>
      <Panel title="সাম্প্রতিক নোটিশ" action={<a href="/portal/student/notices" className="text-[11px] font-bold text-brand-600 hover:underline">সব →</a>}><NoticeList rows={data.latestNotices} /></Panel>
    </div>
  );
}

export function StudentInvoicesPage() {
  const { data, loading } = usePortalResource<any>('/portal/student/invoices');
  if (loading) return <LoadingBlock />;
  return <Panel title="আমার ইনভয়েস"><InvoiceTable rows={Array.isArray(data) ? data : data?.items} /></Panel>;
}

export function StudentPaymentsPage() {
  const { data, loading } = usePortalResource<any>('/portal/student/payments');
  if (loading) return <LoadingBlock />;
  return <Panel title="আমার পেমেন্ট"><PaymentList rows={Array.isArray(data) ? data : data?.items} /></Panel>;
}

export function StudentAttendancePage() {
  const { data, loading } = usePortalResource<any>('/portal/student/attendance');
  const rows: any[] = Array.isArray(data) ? data : data?.items ?? [];
  const counts = rows.reduce<Record<string, number>>((acc, r) => { acc[r.status] = (acc[r.status] ?? 0) + 1; return acc; }, {});
  if (loading) return <LoadingBlock />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {Object.entries(counts).map(([k, v]) => <Badge key={k} tone={k === 'present' ? 'green' : k === 'absent' ? 'red' : k === 'late' ? 'amber' : 'violet'}>{k}: {v}</Badge>)}
      </div>
      <Panel title="উপস্থিতির ইতিহাস">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-[11px] uppercase tracking-wider text-slate-400"><th className="px-3 py-2">তারিখ</th><th className="px-3 py-2">স্ট্যাটাস</th><th className="px-3 py-2">নোট</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {rows.map((r) => <tr key={r._id}><td className="px-3 py-2.5">{formatDate(r.date)}</td><td className="px-3 py-2.5"><Badge tone={r.status === 'present' ? 'green' : r.status === 'absent' ? 'red' : 'amber'}>{r.status}</Badge></td><td className="px-3 py-2.5 text-slate-500">{r.note ?? '—'}</td></tr>)}
              {rows.length === 0 && <tr><td colSpan={3} className="px-3 py-8 text-center text-sm text-slate-400">এখনো কোনো রেকর্ড নেই।</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

export function StudentLeavePage() {
  const toast = useToast();
  const { user } = useAuth();
  const [form, setForm] = useState({ startDate: '', endDate: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!form.startDate || !form.endDate || !form.reason.trim()) { toast('error', 'সব ঘর পূরণ করুন'); return; }
    setBusy(true);
    try {
      await api.post('/leave-requests', { personType: 'student', ...form });
      toast('success', 'ছুটির আবেদন জমা হয়েছে');
      setForm({ startDate: '', endDate: '', reason: '' });
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'জমা ব্যর্থ'); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="নতুন ছুটির আবেদন">
        <div className="space-y-4">
          <Field label="শুরুর তারিখ" required><Input type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} /></Field>
          <Field label="শেষের তারিখ" required><Input type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} /></Field>
          <Field label="কারণ" required><Textarea value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} rows={3} placeholder="যেমন: পারিবারিক প্রয়োজনে বাড়ি যাব…" /></Field>
          <Button onClick={submit} loading={busy} className="w-full"><Send size={15} /> আবেদন জমা দিন</Button>
        </div>
      </Panel>
      <Panel title="পেন্ডিং আবেদন">
        <MyLeaveList />
      </Panel>
    </div>
  );
}

function MyLeaveList() {
  const toast = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get<any>('/leave-requests?limit=50').then((d) => setRows(d?.items ?? [])).catch(() => {}).finally(() => setLoading(false));
  }, []);
  if (loading) return <LoadingBlock />;
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-slate-400">কোনো আবেদন নেই।</p>;
  return (
    <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
      {rows.map((r) => (
        <div key={r._id} className="flex items-center justify-between gap-3 px-2 py-3">
          <div><p className="text-[13px] font-semibold">{formatDate(r.startDate)} → {formatDate(r.endDate)}</p><p className="text-[11px] text-slate-400 line-clamp-1">{r.reason}</p></div>
          <Badge tone={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'red' : 'amber'}>{r.status}</Badge>
        </div>
      ))}
    </div>
  );
}

export function StudentComplaintsPage() {
  const toast = useToast();
  const { branches } = useAuth();
  const [form, setForm] = useState({ category: 'room', title: '', description: '', priority: 'medium' });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!form.title.trim() || !form.description.trim()) { toast('error', 'শিরোনাম ও বিবরণ দিন'); return; }
    setBusy(true);
    try {
      await api.post('/complaints', form);
      toast('success', 'অভিযোগ জমা হয়েছে');
      setForm({ category: 'room', title: '', description: '', priority: 'medium' });
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'জমা ব্যর্থ'); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="নতুন অভিযোগ">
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
          <Field label="শিরোনাম" required><Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="সংক্ষেপে…" /></Field>
          <Field label="বিস্তারিত" required><Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={4} /></Field>
          <Button onClick={submit} loading={busy} className="w-full"><Send size={15} /> জমা দিন</Button>
        </div>
      </Panel>
      <Panel title="আমার অভিযোগসমূহ"><MyComplaintList /></Panel>
    </div>
  );
}

function MyComplaintList() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get<any>('/complaints?limit=50').then((d) => setRows(d?.items ?? [])).catch(() => {}).finally(() => setLoading(false));
  }, []);
  if (loading) return <LoadingBlock />;
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-slate-400">কোনো অভিযোগ নেই।</p>;
  return (
    <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
      {rows.map((r) => (
        <div key={r._id} className="flex items-center justify-between gap-3 px-2 py-3">
          <div className="min-w-0"><p className="truncate text-[13px] font-semibold">{r.title}</p><p className="text-[11px] text-slate-400">{r.category} · {formatDate(r.createdAt)}</p></div>
          <Badge tone={r.status === 'resolved' || r.status === 'closed' ? 'green' : r.status === 'in-progress' ? 'amber' : 'blue'}>{r.status}</Badge>
        </div>
      ))}
    </div>
  );
}

export function StudentNoticesPage() {
  const { data, loading } = usePortalResource<any>('/portal/student/overview');
  if (loading) return <LoadingBlock />;
  return <Panel title="নোটিশ বোর্ড"><NoticeList rows={data?.latestNotices} /></Panel>;
}

export function StudentProfilePage() {
  const { data, loading } = usePortalResource<any>('/portal/student/overview');
  if (loading) return <LoadingBlock />;
  const s = data?.student;
  return (
    <Panel title="আমার প্রোফাইল">
      <div className="flex items-center gap-4">
        {s?.photo ? <img src={s.photo} alt="" className="h-20 w-20 rounded-2xl object-cover" /> : <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-brand-100 text-2xl font-black text-brand-700">{(s?.name || '?').charAt(0)}</span>}
        <div>
          <p className="text-xl font-black">{s?.name}</p>
          <p className="font-mono text-[12px] text-slate-400">{s?.studentId}</p>
          <Badge tone="green" className="mt-1.5">{s?.status}</Badge>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 text-sm">
        <InfoRow label="শাখা" value={s?.branch?.name} />
        <InfoRow label="রুম / বেড" value={`${s?.currentRoom?.roomNumber ?? '—'} / ${s?.currentBed?.bedNumber ?? '—'}`} />
        <InfoRow label="ফোন" value={s?.phone} />
        <InfoRow label="ইমেইল" value={s?.email ?? '—'} />
        <InfoRow label="বর্তমান ঠিকানা" value={s?.presentAddress} wide />
        <InfoRow label="ভর্তির তারিখ" value={s?.admissionDate ? formatDate(s.admissionDate) : '—'} />
      </div>
      <p className="mt-4 text-[11px] text-slate-400">তথ্য ভুল থাকলে হোস্টেল অফিসে যোগাযোগ করুন।</p>
    </Panel>
  );
}

function InfoRow({ label, value, wide }: { label: string; value?: string; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-0.5 font-medium text-slate-700 dark:text-slate-200">{value ?? '—'}</p>
    </div>
  );
}
