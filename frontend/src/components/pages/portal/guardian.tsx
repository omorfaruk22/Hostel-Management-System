'use client';

import { useEffect, useState } from 'react';
import { GraduationCap, FileText, BadgeDollarSign, BellRing, Megaphone, Send, ChevronDown, ChevronUp } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Card, Badge, Button, Field, Input, Select, Textarea, LoadingBlock } from '@/components/ui/core';
import { formatBDT, formatDate, cn } from '@/lib/utils';
import { usePortalResource, Panel, InvoiceTable, PaymentList, NoticeList } from './shared';

export function GuardianOverviewPage() {
  const { data, loading } = usePortalResource<any>('/portal/guardian/overview');
  if (loading) return <LoadingBlock />;
  if (!data) return <Card className="p-8 text-center text-sm text-slate-400">তথ্য লোড করা যায়নি — আপনার অ্যাকাউন্টের সাথে কোনো শিক্ষার্থী লিংক করা নেই।</Card>;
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
            <p className="text-[11px] font-bold uppercase opacity-70">মোট বকেয়া</p>
            <p className="text-3xl font-black tabular-nums">{formatBDT(data.totalOutstanding)}</p>
          </div>
        </div>
      </Card>

      <Panel title="আমার সন্তান / Ward">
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
                <span className="text-slate-500">{c.branch?.name} · রুম {c.currentRoom?.roomNumber ?? '—'}</span>
                <span className={cn('tabular-nums font-bold', Number(c.outstandingDue) > 0 ? 'text-rose-600' : 'text-emerald-600')}>{Number(c.outstandingDue) > 0 ? `বকেয়া ${formatBDT(c.outstandingDue)}` : 'পরিশোধিত ✓'}</span>
              </div>
            </div>
          ))}
          {(data.children ?? []).length === 0 && <p className="col-span-full py-6 text-center text-sm text-slate-400">কোনো শিক্ষার্থী লিংক করা নেই — হোস্টেল অফিস থেকে লিংক করিয়ে নিন।</p>}
        </div>
      </Panel>
      <p className="text-center text-[11px] text-slate-400">বিস্তারিত দেখতে ইনভয়েস ও পেমেন্ট সেকশন ব্যবহার করুন।</p>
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
      {children.length === 0 && <Card className="p-8 text-center text-sm text-slate-400">কোনো শিক্ষার্থী লিংক করা নেই।</Card>}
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
          <span className="block text-[12px] text-slate-500">{child.branch?.name} · রুম {child.currentRoom?.roomNumber ?? '—'} · বকেয়া {formatBDT(child.outstandingDue)}</span>
        </span>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {open && (
        <div className="border-t border-slate-100 dark:border-slate-700/60 p-5">
          {loading ? <LoadingBlock /> : !data ? <p className="text-sm text-slate-400">লোড ব্যর্থ</p> : (
            <div className="grid gap-5 lg:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">সাম্প্রতিক ইনভয়েস</p>
                <InvoiceTable rows={data.invoices} />
              </div>
              <div className="space-y-4">
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">সাম্প্রতিক পেমেন্ট</p>
                  <PaymentList rows={data.payments} />
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-[12px]">
                  <p className="font-bold text-slate-500">এই মাসের উপস্থিতি</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {Object.entries(data.attendance ?? {}).map(([k, v]) => <Badge key={k} tone={k === 'present' ? 'green' : k === 'absent' ? 'red' : 'amber'}>{k}: {String(v)}</Badge>)}
                    {Object.keys(data.attendance ?? {}).length === 0 && <span className="text-slate-400">রেকর্ড নেই</span>}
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
    <Panel title={kind === 'invoices' ? 'সন্তানদের ইনভয়েস' : 'সন্তানদের পেমেন্ট'}>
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
    if (!form.title.trim() || !form.description.trim()) { toast('error', 'শিরোনাম ও বিবরণ দিন'); return; }
    setBusy(true);
    try {
      await api.post('/complaints', form);
      toast('success', 'অভিযোগ জমা হয়েছে');
      setForm({ category: 'room', title: '', description: '', priority: 'medium' });
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'জমা ব্যর্থ'); } finally { setBusy(false); }
  };
  return (
    <Panel title="অভিযোগ জানান">
      <div className="max-w-xl space-y-4">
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
  );
}

export function GuardianNoticesPage() {
  const { data, loading } = usePortalResource<any>('/portal/guardian/notices');
  if (loading) return <LoadingBlock />;
  const rows = Array.isArray(data) ? data : data?.items;
  return <Panel title="নোটিশ বোর্ড"><NoticeList rows={rows} /></Panel>;
}

export function GuardianProfilePage() {
  const { data, loading } = usePortalResource<any>('/portal/guardian/overview');
  if (loading) return <LoadingBlock />;
  const g = data?.guardian;
  return (
    <Panel title="আমার প্রোফাইল">
      <div className="flex items-center gap-4">
        <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-amber-400 text-3xl font-black text-sidebar-950">{(g?.name || '?').charAt(0)}</span>
        <div>
          <p className="text-xl font-black">{g?.name}</p>
          <p className="text-[13px] text-slate-500">{g?.relation}</p>
          <Badge tone="amber" className="mt-1.5">অভিভাবক</Badge>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 text-sm">
        <div><p className="text-[10px] font-bold uppercase text-slate-400">ফোন</p><p className="mt-0.5 font-medium">{g?.phone ?? '—'}</p></div>
        <div><p className="text-[10px] font-bold uppercase text-slate-400">ইমেইল</p><p className="mt-0.5 font-medium">{g?.email ?? '—'}</p></div>
      </div>
      <p className="mt-4 text-[11px] text-slate-400">তথ্য সংশোধনের জন্য হোস্টেল অফিসে যান।</p>
    </Panel>
  );
}
