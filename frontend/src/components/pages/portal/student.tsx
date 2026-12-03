'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { BedDouble, FileText, BadgeDollarSign, CalendarCheck2, CalendarClock, Megaphone, BellRing, UserRound, Send, Wallet } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/toast';
import { Card, Badge, Button, Field, Input, Select, Textarea, LoadingBlock, statusTone } from '@/components/ui/core';
import { formatBDT, formatDate, cn } from '@/lib/utils';
import { usePortalResource, Panel, InvoiceTable, PaymentList, NoticeList } from './shared';
import { Modal } from '@/components/ui/modal';
import { CostGuidePanel } from '@/components/cost-guide';

export function StudentOverviewPage() {
  const { data, loading } = usePortalResource<any>('/portal/student/overview');
  if (loading) return <LoadingBlock />;
  if (!data) return <Card className="p-8 text-center text-sm text-slate-400">Couldn’t load data.</Card>;
  const { student, dues, attendanceThisMonth, pendingLeaves, openComplaints } = data;
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-5 bg-gradient-to-r from-brand-800 via-brand-700 to-teal-700 px-6 py-6 text-white">
          <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/15 text-3xl font-black backdrop-blur">{(student?.name || '?').charAt(0)}</span>
          <div className="min-w-0">
            <p className="text-2xl font-black">{student?.name}</p>
            <p className="font-mono text-[12px] text-brand-200">{student?.studentId} · {student?.branch?.name}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] text-teal-100"><BedDouble size={14} /> Rooms {student?.currentRoom?.roomNumber ?? '—'} · Bed {student?.currentBed?.bedNumber ?? '—'}</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4"><p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><FileText size={13} /> Dues</p><p className="mt-1.5 text-2xl font-black tabular-nums text-rose-600 dark:text-rose-400">{formatBDT(dues?.total)}</p><p className="text-[11px] text-slate-400">{dues?.invoiceCount ?? 0} items Invoice</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><CalendarCheck2 size={13} /> Present this month</p><p className="mt-1.5 text-2xl font-black tabular-nums text-emerald-600">{attendanceThisMonth?.present ?? 0}</p><p className="text-[11px] text-slate-400">Absent {attendanceThisMonth?.absent ?? 0} · Late {attendanceThisMonth?.late ?? 0}</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><CalendarClock size={13} /> Pending leave</p><p className="mt-1.5 text-2xl font-black tabular-nums">{pendingLeaves ?? 0}</p><p className="text-[11px] text-slate-400">Awaiting approval</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><Megaphone size={13} /> Open complaints</p><p className="mt-1.5 text-2xl font-black tabular-nums">{openComplaints ?? 0}</p><p className="text-[11px] text-slate-400">Pending resolution</p></Card>
      </div>

      <Panel title="মাসিক খরচ গাইড — Bed + মিল + অন্যান্য (অফিসিয়াল রেট)"><CostGuidePanel /></Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Recent invoices" action={<a href="/portal/student/invoices" className="text-[11px] font-bold text-brand-600 hover:underline">View all →</a>}><InvoiceTable rows={data.recentInvoices} /></Panel>
        <Panel title="Recent payments" action={<a href="/portal/student/payments" className="text-[11px] font-bold text-brand-600 hover:underline">View all →</a>}><PaymentList rows={data.recentPayments} /></Panel>
      </div>
      <Panel title="Recent notices" action={<a href="/portal/student/notices" className="text-[11px] font-bold text-brand-600 hover:underline">View all →</a>}><NoticeList rows={data.latestNotices} /></Panel>
    </div>
  );
}

export function StudentInvoicesPage() {
  const toast = useToast();
  const { data, loading, reload } = usePortalResource<any>('/portal/student/invoices');
  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [idemKey, setIdemKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [form, setForm] = useState({ amount: '', method: 'bkash', transactionId: '' });
  const rows: any[] = Array.isArray(data) ? data : data?.items ?? [];
  const payable = rows.filter((r: any) => ['unpaid', 'partial'].includes(r.status));

  const openPay = (inv: any) => {
    setPayTarget(inv);
    setForm({ amount: String(inv.dueAmount ?? inv.total ?? ''), method: 'bkash', transactionId: '' });
    setIdemKey(`portal-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  };
  const submitPay = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!payTarget) return;
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) { toast('error', 'Enter a valid amount'); return; }
    setBusy(true);
    try {
      await api.post('/portal/student/pay', { invoiceId: payTarget._id, amount, method: form.method, transactionId: form.transactionId || undefined, idempotencyKey: idemKey });
      toast('success', 'Payment submitted — the hostel office will verify it shortly');
      setPayTarget(null);
      reload();
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'Payment failed'); } finally { setBusy(false); }
  };
  const demoPay = async () => {
    if (!payTarget) return;
    setDemoBusy(true);
    try {
      const res = await api.post<any>('/portal/student/demo-pay/initiate', { invoiceId: payTarget._id });
      if (res?.redirectTo) { window.location.assign(res.redirectTo); return; }
      toast('error', 'Could not start the demo checkout');
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'Demo checkout failed'); } finally { setDemoBusy(false); }
  };

  if (loading) return <LoadingBlock />;
  return (
    <>
      <Panel title="My Invoices" action={<span className="text-[11px] font-semibold text-slate-400">{payable.length} due</span>}>
        {rows.length === 0 ? (
          <div className="py-8 text-center">
            <FileText size={36} className="mx-auto text-slate-300" strokeWidth={1.4} />
            <p className="mt-2 text-sm font-semibold text-slate-500">No invoices yet</p>
            <p className="mt-1 text-[12px] text-slate-400">Monthly invoices are generated on the 1st of each month. Check back then or contact the hostel office.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="px-3 py-2 whitespace-nowrap">Invoice</th><th className="hidden md:table-cell px-3 py-2 whitespace-nowrap">Month</th><th className="px-3 py-2 whitespace-nowrap">Total</th><th className="px-3 py-2 whitespace-nowrap">Due</th><th className="hidden sm:table-cell px-3 py-2 whitespace-nowrap">Status</th><th className="px-3 py-2 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {rows.map((inv: any) => ['unpaid', 'partial'].includes(inv.status) ? (
                  <tr key={inv._id}>
                    <td className="px-3 py-2.5 font-mono text-[11px] sm:text-[12px] font-bold text-brand-700 dark:text-brand-400 whitespace-nowrap">{inv.invoiceNo}</td>
                    <td className="hidden md:table-cell px-3 py-2.5">{inv.period ?? '—'}</td>
                    <td className="px-3 py-2.5 tabular-nums">{formatBDT(inv.total)}</td>
                    <td className="px-3 py-2.5 tabular-nums text-rose-600 dark:text-rose-400 font-semibold">{formatBDT(inv.dueAmount)}</td>
                    <td className="hidden sm:table-cell px-3 py-2.5"><Badge tone={statusTone(inv.status)}>{inv.status}</Badge></td>
                    <td className="px-3 py-2.5 text-right"><Button size="sm" className="h-8 gap-1.5" onClick={() => openPay(inv)}><Wallet size={14} /> Pay</Button></td>
                  </tr>
                ) : (
                  <tr key={inv._id}>
                    <td className="px-3 py-2.5 font-mono text-[11px] sm:text-[12px] font-bold text-brand-700 dark:text-brand-400 whitespace-nowrap">{inv.invoiceNo}</td>
                    <td className="hidden md:table-cell px-3 py-2.5">{inv.period ?? '—'}</td>
                    <td className="px-3 py-2.5 tabular-nums">{formatBDT(inv.total)}</td>
                    <td className="px-3 py-2.5 tabular-nums text-rose-600 dark:text-rose-400 font-semibold">{formatBDT(inv.dueAmount)}</td>
                    <td className="hidden sm:table-cell px-3 py-2.5"><Badge tone={statusTone(inv.status)}>{inv.status}</Badge></td>
                    <td className="px-3 py-2.5 text-right text-[11px] text-slate-400">—</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal open={!!payTarget} onClose={() => setPayTarget(null)} title={payTarget ? `Pay ${payTarget.invoiceNo}` : 'Pay invoice'}
        footer={<><Button variant="outline" onClick={() => setPayTarget(null)}>Cancel</Button><Button variant="subtle" loading={demoBusy} onClick={demoPay} title="Opens the built-in demo payment gateway — test mode, auto-verifies via webhook">Demo gateway</Button><Button loading={busy} onClick={() => submitPay()}>Submit payment</Button></>}>
        {payTarget && (
          <div className="grid grid-cols-1 gap-4">
            <p className="text-[13px] text-slate-500">Outstanding due: <strong>{formatBDT(payTarget.dueAmount)}</strong> — manual submissions go to the office for verification (not auto-confirmed). <strong>Demo gateway</strong> opens the built-in test checkout and auto-verifies instantly.</p>
            <Field label="Amount (৳)" required><Input type="number" min={1} step="any" max={Number(payTarget.dueAmount)} value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} /></Field>
            <Field label="Method" required>
              <Select value={form.method} onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))}>
                {[['bkash', 'bKash'], ['nagad', 'Nagad'], ['rocket', 'Rocket'], ['bank', 'Bank transfer'], ['card', 'Card'], ['online', 'Online'], ['cash', 'Cash (at office)'], ['other', 'Other']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </Field>
            <Field label="Transaction ID" hint="Required for bKash/Nagad/Rocket"><Input value={form.transactionId} onChange={(e) => setForm((f) => ({ ...f, transactionId: e.target.value }))} placeholder="e.g. 9N7AXXXXXX" /></Field>
          </div>
        )}
      </Modal>
    </>
  );
}

export function StudentPaymentsPage() {
  const { data, loading } = usePortalResource<any>('/portal/student/payments');
  if (loading) return <LoadingBlock />;
  const rows: any[] = Array.isArray(data) ? data : data?.items ?? [];
  return (
    <Panel title="My Payments" action={<a href="/portal/student/invoices" className="text-[11px] font-bold text-brand-600 hover:underline">Pay dues →</a>}>
      {rows.length === 0 ? (
        <div className="py-8 text-center">
          <BadgeDollarSign size={36} className="mx-auto text-slate-300" strokeWidth={1.4} />
          <p className="mt-2 text-sm font-semibold text-slate-500">No payments yet</p>
          <p className="mt-1 text-[12px] text-slate-400">Once you pay an invoice from the <a className="font-semibold text-brand-600 hover:underline" href="/portal/student/invoices">Invoices page</a>, it will appear here after office verification.</p>
        </div>
      ) : <PaymentList rows={rows} />}
    </Panel>
  );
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
      <Panel title="Attendance History">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-[11px] uppercase tracking-wider text-slate-400"><th className="px-3 py-2">Date</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Notes</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {rows.map((r) => <tr key={r._id}><td className="px-3 py-2.5">{formatDate(r.date)}</td><td className="px-3 py-2.5"><Badge tone={r.status === 'present' ? 'green' : r.status === 'absent' ? 'red' : 'amber'}>{r.status}</Badge></td><td className="px-3 py-2.5 text-slate-500">{r.note ?? '—'}</td></tr>)}
              {rows.length === 0 && <tr><td colSpan={3} className="px-3 py-8 text-center text-sm text-slate-400">No records yet.</td></tr>}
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
    if (!form.startDate || !form.endDate || !form.reason.trim()) { toast('error', 'Please fill in all fields'); return; }
    setBusy(true);
    try {
      await api.post('/leave-requests', { personType: 'student', ...form });
      toast('success', 'Leave application submitted');
      setForm({ startDate: '', endDate: '', reason: '' });
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'Submission failed'); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="New leave application">
        <div className="space-y-4">
          <Field label="Start date" required><Input type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} /></Field>
          <Field label="End date" required><Input type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} /></Field>
          <Field label="Reason" required><Textarea value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} rows={3} placeholder="e.g. family need, going home…" /></Field>
          <Button onClick={submit} loading={busy} className="w-full"><Send size={15} /> Submit application</Button>
        </div>
      </Panel>
      <Panel title="Pending applications">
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
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-slate-400">No applications.</p>;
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
    if (!form.title.trim() || !form.description.trim()) { toast('error', 'Enter title and description'); return; }
    setBusy(true);
    try {
      await api.post('/complaints', form);
      toast('success', 'Complaint submitted');
      setForm({ category: 'room', title: '', description: '', priority: 'medium' });
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'Submission failed'); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="New complaint">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                {['room', 'electricity', 'water', 'internet', 'food', 'security', 'other'].map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
              </Select>
            </Field>
          </div>
          <Field label="Title" required><Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Briefly…" /></Field>
          <Field label="Details" required><Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={4} /></Field>
          <Button onClick={submit} loading={busy} className="w-full"><Send size={15} /> Submit</Button>
        </div>
      </Panel>
      <Panel title="My Complaints"><MyComplaintList /></Panel>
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
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-slate-400">No complaints.</p>;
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
  return <Panel title="Notice Board"><NoticeList rows={data?.latestNotices} /></Panel>;
}

export function StudentProfilePage() {
  const { data, loading } = usePortalResource<any>('/portal/student/overview');
  if (loading) return <LoadingBlock />;
  const s = data?.student;
  return (
    <Panel title="My Profile">
      <div className="flex items-center gap-4">
        {s?.photo ? <img src={s.photo} alt="" className="h-20 w-20 rounded-2xl object-cover" /> : <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-brand-100 text-2xl font-black text-brand-700">{(s?.name || '?').charAt(0)}</span>}
        <div>
          <p className="text-xl font-black">{s?.name}</p>
          <p className="font-mono text-[12px] text-slate-400">{s?.studentId}</p>
          <Badge tone="green" className="mt-1.5">{s?.status}</Badge>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 text-sm">
        <InfoRow label="Branch" value={s?.branch?.name} />
        <InfoRow label="Room / Bed" value={`${s?.currentRoom?.roomNumber ?? '—'} / ${s?.currentBed?.bedNumber ?? '—'}`} />
        <InfoRow label="Phone" value={s?.phone} />
        <InfoRow label="Email" value={s?.email ?? '—'} />
        <InfoRow label="Present address" value={s?.presentAddress} wide />
        <InfoRow label="Admission date" value={s?.admissionDate ? formatDate(s.admissionDate) : '—'} />
      </div>
      <p className="mt-4 text-[11px] text-slate-400">If anything is wrong, contact the hostel office.</p>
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
