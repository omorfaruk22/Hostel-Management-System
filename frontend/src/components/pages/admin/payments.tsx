'use client';

import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, HandCoins, Plus } from 'lucide-react';
import { CrudPage, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, Button, Select, Field, Input, Textarea, statusTone } from '@/components/ui/core';
import { Modal } from '@/components/ui/modal';
import { api, ApiRequestError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/toast';
import { formatBDT, formatDateTime } from '@/lib/utils';

export function PaymentsPage() {
  const toast = useToast();
  const { branch } = useAuth();
  const [status, setStatus] = useState('');
  const [method, setMethod] = useState('');
  const [recordOpen, setRecordOpen] = useState(false);
  const [idemKey, setIdemKey] = useState(() => `ui-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
  const [refundTarget, setRefundTarget] = useState<any | null>(null);
  const [dueInvoices, setDueInvoices] = useState<any[]>([]);
  const [form, setForm] = useState({ invoice: '', amount: '', method: 'cash', transactionId: '', notes: '' });
  const [refund, setRefund] = useState({ amount: '', reason: '' });
  const [busy, setBusy] = useState(false);

  const queryParams = useMemo(() => ({ ...(status ? { status } : {}), ...(method ? { method } : {}) }), [status, method]);

  const openRecord = async () => {
    setIdemKey(`ui-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
    setRecordOpen(true);
    setForm({ invoice: '', amount: '', method: 'cash', transactionId: '', notes: '' });
    try {
      const [u, p] = await Promise.all([
        api.get<{ items: any[] }>('/invoices?status=unpaid&limit=100'),
        api.get<{ items: any[] }>('/invoices?status=partial&limit=100'),
      ]);
      setDueInvoices([...(u.items ?? []), ...(p.items ?? [])]);
    } catch { setDueInvoices([]); }
  };

  const pickInvoice = (invoiceId: string) => {
    const inv = dueInvoices.find((i) => i._id === invoiceId);
    setForm((f) => ({ ...f, invoice: invoiceId, amount: inv ? String(inv.dueAmount ?? inv.total ?? '') : f.amount }));
  };

  const submitRecord = async () => {
    if (!form.invoice || !form.amount) { toast('error', 'ইনভয়েস ও পরিমাণ দিন'); return; }
    setBusy(true);
    try {
      await api.post('/payments', {
        invoice: form.invoice,
        amount: Number(form.amount),
        method: form.method,
        transactionId: form.transactionId || undefined,
        notes: form.notes || undefined,
        idempotencyKey: idemKey,
      });
      toast('success', 'পেমেন্ট রেকর্ড হয়েছে — ইনভয়েস হালনাগাদ হয়েছে');
      setRecordOpen(false);
      window.location.reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'পেমেন্ট ব্যর্থ');
    } finally { setBusy(false); }
  };

  const submitRefund = async () => {
    if (!refundTarget || !refund.amount || refund.reason.trim().length < 3) { toast('error', 'রিফান্ড পরিমাণ ও কারণ (কমপক্ষে ৩ অক্ষর) দিন'); return; }
    setBusy(true);
    try {
      await api.post('/payments/refunds', { payment: refundTarget._id, amount: Number(refund.amount), reason: refund.reason.trim() });
      toast('success', 'রিফান্ড রেকর্ড হয়েছে — হিসাবের লেজারে উল্টো এন্ট্রি হয়েছে');
      setRefundTarget(null);
      setRefund({ amount: '', reason: '' });
      window.location.reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'রিফান্ড ব্যর্থ');
    } finally { setBusy(false); }
  };

  const verify = async (row: any, reload: () => void) => {
    try {
      await api.post(`/payments/${row._id}/verify`, {});
      toast('success', 'পেমেন্ট যাচাই সম্পন্ন');
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'যাচাই ব্যর্থ');
    }
  };

  const columns: ColumnDef<any>[] = [
    { key: 'paymentNo', header: 'পেমেন্ট নং', render: (r) => <span className="font-mono text-[12px] font-bold text-brand-700 dark:text-brand-400">{r.paymentNo ?? r._id.slice(-6)}</span> },
    { key: 'invoice', header: 'ইনভয়েস', render: (r) => <span className="font-mono text-[12px]">{r.invoice?.invoiceNo ?? '—'}</span>, className: 'hidden md:table-cell' },
    { key: 'student', header: 'শিক্ষার্থী', render: (r) => r.invoice?.student?.name ?? r.student?.name ?? '—' },
    { key: 'amount', header: 'পরিমাণ', render: (r) => <span className="tabular-nums font-semibold">{formatBDT(r.amount)}</span> },
    { key: 'method', header: 'মাধ্যম', render: (r) => <Badge tone="blue">{r.method}</Badge>, className: 'hidden sm:table-cell' },
    { key: 'paidAt', header: 'তারিখ', render: (r) => <span className="text-[12px]">{formatDateTime(r.paidAt ?? r.createdAt)}</span>, className: 'hidden lg:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <>
      <CrudPage
        title="পেমেন্ট"
        subtitle="নগদ/বিকাশ/নগদ/রকেট/ব্যাংক — রেকর্ড, যাচাই ও রিফান্ড। আয় কেবল পেমেন্ট প্রাপ্তির পরেই লেজারে বসে"
        endpoint="payments"
        readOnly
        columns={columns}
        fields={[]}
        searchPlaceholder="পেমেন্ট নং / ইনভয়েস…"
        queryParams={queryParams}
        headerActions={<Button size="sm" onClick={openRecord}><Plus size={15} /> পেমেন্ট রেকর্ড</Button>}
        extraFilters={
          <>
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-36 text-xs">
              <option value="">সব স্ট্যাটাস</option>
              {['pending', 'verified', 'failed', 'refunded'].map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            <Select value={method} onChange={(e) => setMethod(e.target.value)} className="h-9 w-32 text-xs">
              <option value="">সব মাধ্যম</option>
              {['cash', 'bank', 'bkash', 'nagad', 'rocket', 'card', 'online'].map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
          </>
        }
        rowActions={(row, reload) => (
          <>
            {row.status === 'pending' && (
              <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-emerald-600" title="যাচাই করুন" onClick={() => verify(row, reload)}><BadgeCheck size={15} /></Button>
            )}
            {row.status === 'verified' && (
              <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-amber-600" title="রিফান্ড" onClick={() => setRefundTarget(row)}><HandCoins size={15} /></Button>
            )}
          </>
        )}
      />

      {/* Record payment */}
      <Modal open={recordOpen} onClose={() => setRecordOpen(false)} title="পেমেন্ট রেকর্ড করুন"
        footer={<><Button variant="outline" onClick={() => setRecordOpen(false)}>বাতিল</Button><Button loading={busy} onClick={submitRecord}>সংরক্ষণ করুন</Button></>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="ইনভয়েস (বকেয়া)" required>
            <Select value={form.invoice} onChange={(e) => pickInvoice(e.target.value)}>
              <option value="">— নির্বাচন করুন —</option>
              {dueInvoices.map((inv) => <option key={inv._id} value={inv._id}>{inv.invoiceNo} · {inv.student?.name} · বকেয়া {formatBDT(inv.dueAmount)}</option>)}
            </Select>
          </Field>
          <Field label="পরিমাণ (৳)" required><Input type="number" min={0.01} step="any" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} /></Field>
          <Field label="মাধ্যম" required>
            <Select value={form.method} onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))}>
              {[['cash', 'নগদ'], ['bank', 'ব্যাংক ট্রান্সফার'], ['bkash', 'বিকাশ'], ['nagad', 'নগদ'], ['other', 'অন্যান্য']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field label="ট্রানজেকশন আইডি" hint="MFS/ব্যাংক পেমেন্টের ক্ষেত্রে"><Input value={form.transactionId} onChange={(e) => setForm((f) => ({ ...f, transactionId: e.target.value }))} placeholder="যেমন: 9N7AXXXXXX" /></Field>
          <Field label="নোট" ><Textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} /></Field>
        </div>
      </Modal>

      {/* Refund */}
      <Modal open={!!refundTarget} onClose={() => setRefundTarget(null)} title="পেমেন্ট রিফান্ড"
        footer={<><Button variant="outline" onClick={() => setRefundTarget(null)}>বাতিল</Button><Button variant="danger" loading={busy} onClick={submitRefund}>রিফান্ড করুন</Button></>}>
        {refundTarget && (
          <div className="space-y-4">
            <p className="text-[13px] text-slate-500">মূল পেমেন্ট: <strong>{formatBDT(refundTarget.amount)}</strong> ({refundTarget.method})</p>
            <Field label="রিফান্ড পরিমাণ (৳)" required><Input type="number" min={0.01} step="any" value={refund.amount} onChange={(e) => setRefund((r) => ({ ...r, amount: e.target.value }))} /></Field>
            <Field label="কারণ" required><Textarea value={refund.reason} onChange={(e) => setRefund((r) => ({ ...r, reason: e.target.value }))} rows={2} placeholder="কেন রিফান্ড?" /></Field>
          </div>
        )}
      </Modal>
    </>
  );
}
