'use client';

import { useEffect, useState } from 'react';
import { GraduationCap, FileText, BadgeDollarSign, BellRing, Megaphone, Send, ChevronDown, ChevronUp } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Card, Badge, Button, Field, Input, Select, Textarea, LoadingBlock } from '@/components/ui/core';
import { formatBDT, formatDate, cn } from '@/lib/utils';
import { usePortalResource, Panel, InvoiceTable, PaymentList, NoticeList } from './shared';
import { CostGuidePanel } from '@/components/cost-guide';

export function GuardianOverviewPage() {
  const { data, loading } = usePortalResource<any>('/portal/guardian/overview');
  if (loading) return <LoadingBlock />;
  if (!data) return <Card className="p-8 text-center text-sm text-slate-400">Couldn’t load data — no student is linked to your account.</Card>;
  const g = data.guardian;
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-5 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 px-6 py-6 text-sidebar-950">
          <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-sidebar-950/10 text-3xl font-black">{(g?.name || '?').charAt(0)}</span>
          <div>
            <p className="text-2xl font-black">{g?.name}</p>
            <p className="text-[12px] font-semibold opacity-80">{g?.relation} · {g?.phone}</p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-[11px] font-bold uppercase opacity-70">Total dues</p>
            <p className="text-3xl font-black tabular-nums">{formatBDT(data.totalOutstanding)}</p>
          </div>
        </div>
      </Card>

      <Panel title="My Children / Wards">
        <div className="grid gap-3 md:grid-cols-2">
          {(data.children ?? []).map((c: any) => (
            <div key={c._id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-500/10 text-lg font-black text-amber-700 dark:text-amber-400">{(c.name || '?').charAt(0)}</span>
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-100">{c.name}</p>
                    <p className="font-mono text-[11px] text-slate-400">{c.studentId}</p>
                  </div>
                </div>
                <Badge tone={c.status === 'active' ? 'green' : 'slate'}>{c.status}</Badge>
              </div>
              <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-[12px]">
                <span className="text-slate-500">{c.branch?.name} · Rooms {c.currentRoom?.roomNumber ?? '—'}</span>
                <span className={cn('tabular-nums font-bold', Number(c.outstandingDue) > 0 ? 'text-rose-600' : 'text-emerald-600')}>{Number(c.outstandingDue) > 0 ? `Due ${formatBDT(c.outstandingDue)}` : 'Paid ✓'}</span>
              </div>
            </div>
          ))}
          {(data.children ?? []).length === 0 && <p className="col-span-full py-6 text-center text-sm text-slate-400">No student linked — ask the hostel office to link one.</p>}
        </div>
      </Panel>
      <Panel title="মাসিক খরচ গাইড — Bed + মিল + অন্যান্য (অফিসিয়াল রেট)"><CostGuidePanel /></Panel>
      <p className="text-center text-[11px] text-slate-400">Use the invoices and payments sections for details.</p>
    </div>
  );
}

export function GuardianChildrenPage() {
  const { data, loading } = usePortalResource<any>('/portal/guardian/overview');
  const [openId, setOpenId] = useState<string | null>(null);
  if (loading) return <LoadingBlock />;
  const children: any[] = data?.children ?? [];
  return (
    <div className="space-y-3">
      {children.map((c) => <ChildDetailCard key={c._id} child={c} open={openId === c._id} onToggle={() => setOpenId(openId === c._id ? null : c._id)} />)}
      {children.length === 0 && <Card className="p-8 text-center text-sm text-slate-400">No student linked.</Card>}
    </div>
  );
}

function ChildDetailCard({ child, open, onToggle }: { child: any; open: boolean; onToggle: () => void }) {
  const { data, loading } = usePortalResource<any>(open ? `/portal/guardian/child/${child._id}` : null);
  return (
    <Card>
      <button onClick={onToggle} className="flex w-full items-center gap-4 px-5 py-4 text-left">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-500/10 font-black text-amber-700 dark:text-amber-400">{(child.name || '?').charAt(0)}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-slate-800 dark:text-slate-100">{child.name} <span className="font-mono text-[11px] text-slate-400">({child.studentId})</span></span>
          <span className="block text-[12px] text-slate-500">{child.branch?.name} · Rooms {child.currentRoom?.roomNumber ?? '—'} · Due {formatBDT(child.outstandingDue)}</span>
        </span>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {open && (
        <div className="border-t border-slate-100 dark:border-slate-700/60 p-5">
          {loading ? <LoadingBlock /> : !data ? <p className="text-sm text-slate-400">Load failed</p> : (
            <div className="grid gap-5 lg:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">Recent invoices</p>
                <InvoiceTable rows={data.invoices} />
              </div>
              <div className="space-y-4">
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">Recent payments</p>
                  <PaymentList rows={data.payments} />
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-[12px]">
                  <p className="font-bold text-slate-500">This month’s attendance</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {Object.entries(data.attendance ?? {}).map(([k, v]) => <Badge key={k} tone={k === 'present' ? 'green' : k === 'absent' ? 'red' : 'amber'}>{k}: {String(v)}</Badge>)}
                    {Object.keys(data.attendance ?? {}).length === 0 && <span className="text-slate-400">No records</span>}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

export function GuardianInvoicesPage() {
  const { data, loading } = usePortalResource<any>('/portal/guardian/overview');
  if (loading) return <LoadingBlock />;
  return <GuardianAggregate children={data?.children ?? []} kind="invoices" />;
}

function GuardianAggregate({ children, kind }: { children: any[]; kind: 'invoices' | 'payments' }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const key = children.map((c) => c._id).join(',');
  useEffect(() => {
    let alive = true;
    (async () => {
      const collected: any[] = [];
      for (const c of children) {
        try {
          const d = await api.get<any>(`/portal/guardian/child/${c._id}`);
          const list = kind === 'invoices' ? d.invoices : d.payments;
          for (const item of list ?? []) collected.push({ ...item, _childName: c.name });
        } catch { /* skip */ }
      }
      if (alive) { setRows(collected); setLoading(false); }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, kind]);
  if (loading) return <LoadingBlock />;
  return (
    <Panel title={kind === 'invoices' ? 'Children’s invoices' : 'Children’s payments'}>
      {kind === 'invoices' ? <InvoiceTable rows={rows} /> : <PaymentList rows={rows} />}
    </Panel>
  );
}

export function GuardianPaymentsPage() {
  const { data, loading } = usePortalResource<any>('/portal/guardian/overview');
  if (loading) return <LoadingBlock />;
  return <GuardianAggregate children={data?.children ?? []} kind="payments" />;
}

export function GuardianComplaintsPage() {
  const toast = useToast();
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
    <Panel title="Submit complaint">
      <div className="max-w-xl space-y-4">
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
        <Field label="Title" required><Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></Field>
        <Field label="Details" required><Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={4} /></Field>
        <Button onClick={submit} loading={busy}><Send size={15} /> Submit</Button>
      </div>
    </Panel>
  );
}

export function GuardianNoticesPage() {
  const { data, loading } = usePortalResource<any>('/portal/guardian/notices');
  if (loading) return <LoadingBlock />;
  const rows = Array.isArray(data) ? data : data?.items;
  return <Panel title="Notice Board"><NoticeList rows={rows} /></Panel>;
}

export function GuardianProfilePage() {
  const { data, loading } = usePortalResource<any>('/portal/guardian/overview');
  if (loading) return <LoadingBlock />;
  const g = data?.guardian;
  return (
    <Panel title="My Profile">
      <div className="flex items-center gap-4">
        <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-amber-400 text-3xl font-black text-sidebar-950">{(g?.name || '?').charAt(0)}</span>
        <div>
          <p className="text-xl font-black">{g?.name}</p>
          <p className="text-[13px] text-slate-500">{g?.relation}</p>
          <Badge tone="amber" className="mt-1.5">Guardian</Badge>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 text-sm">
        <div><p className="text-[10px] font-bold uppercase text-slate-400">Phone</p><p className="mt-0.5 font-medium">{g?.phone ?? '—'}</p></div>
        <div><p className="text-[10px] font-bold uppercase text-slate-400">Email</p><p className="mt-0.5 font-medium">{g?.email ?? '—'}</p></div>
      </div>
      <p className="mt-4 text-[11px] text-slate-400">Visit the hostel office to correct your information.</p>
    </Panel>
  );
}
