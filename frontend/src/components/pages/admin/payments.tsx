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
    if (!form.invoice || !form.amount) { toast('error', 'Enter invoice and amount'); return; }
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
      toast('success', 'Payment recorded — invoice updated');
      setRecordOpen(false);
      window.location.reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Payment failed');
    } finally { setBusy(false); }
  };

  const submitRefund = async () => {
    if (!refundTarget || !refund.amount || refund.reason.trim().length < 3) { toast('error', 'Enter refund amount and reason (at least 3 characters)'); return; }
    setBusy(true);
    try {
      await api.post('/payments/refunds', { payment: refundTarget._id, amount: Number(refund.amount), reason: refund.reason.trim() });
      toast('success', 'Refund recorded — reverse entry posted to the ledger');
      setRefundTarget(null);
      setRefund({ amount: '', reason: '' });
      window.location.reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Refund failed');
    } finally { setBusy(false); }
  };

  const verify = async (row: any, reload: () => void) => {
    try {
      await api.post(`/payments/${row._id}/verify`, {});
      toast('success', 'Payment verified');
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Verification failed');
    }
  };

  const columns: ColumnDef<any>[] = [
    { key: 'paymentNo', header: 'Payment no', render: (r) => <span className="font-mono text-[11px] sm:text-[12px] font-bold text-brand-700 dark:text-brand-400 whitespace-nowrap">{r.paymentNo ?? r._id.slice(-6)}</span> },
    { key: 'invoice', header: 'Invoice', render: (r) => <span className="font-mono text-[12px] whitespace-nowrap">{r.invoice?.invoiceNo ?? '—'}</span>, className: 'hidden md:table-cell' },
    { key: 'student', header: 'Students', render: (r) => r.invoice?.student?.name ?? r.student?.name ?? '—' },
    { key: 'amount', header: 'Amount', render: (r) => <span className="tabular-nums font-semibold">{formatBDT(r.amount)}</span> },
    { key: 'method', header: 'Method', render: (r) => <Badge tone="blue">{r.method}</Badge>, className: 'hidden sm:table-cell' },
    { key: 'paidAt', header: 'Date', render: (r) => <span className="text-[12px]">{formatDateTime(r.paidAt ?? r.createdAt)}</span>, className: 'hidden lg:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <>
      <CrudPage
        title="Payments"
        subtitle="Cash/bKash/Nagad/Rocket/bank — record, verify and refund. Income reaches the ledger only after payment is received"
        endpoint="payments"
        readOnly
        columns={columns}
        fields={[]}
        searchPlaceholder="Payment no / invoice…"
        queryParams={queryParams}
        headerActions={<Button size="sm" onClick={openRecord}><Plus size={15} /> Record payment</Button>}
        extraFilters={
          <>
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-36 text-xs">
              <option value="">All statuses</option>
              {['pending', 'verified', 'failed', 'refunded'].map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            <Select value={method} onChange={(e) => setMethod(e.target.value)} className="h-9 w-32 text-xs">
              <option value="">All methods</option>
              {['cash', 'bank', 'bkash', 'nagad', 'rocket', 'card', 'online'].map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
          </>
        }
        rowActions={(row, reload) => (
          <>
            {row.status === 'pending' && (
              <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-emerald-600" title="Verify" onClick={() => verify(row, reload)}><BadgeCheck size={15} /></Button>
            )}
            {row.status === 'verified' && (
              <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-amber-600" title="Refund" onClick={() => setRefundTarget(row)}><HandCoins size={15} /></Button>
            )}
          </>
        )}
      />

      {/* Record payment */}
      <Modal open={recordOpen} onClose={() => setRecordOpen(false)} title="Record payment"
        footer={<><Button variant="outline" onClick={() => setRecordOpen(false)}>Cancel</Button><Button loading={busy} onClick={submitRecord}>Save</Button></>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Invoices (dues)" required>
            <Select value={form.invoice} onChange={(e) => pickInvoice(e.target.value)}>
              <option value="">— Select —</option>
              {dueInvoices.map((inv) => <option key={inv._id} value={inv._id}>{inv.invoiceNo} · {inv.student?.name} · Due {formatBDT(inv.dueAmount)}</option>)}
            </Select>
          </Field>
          <Field label="Amount (৳)" required><Input type="number" min={0.01} step="any" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} /></Field>
          <Field label="Method" required>
            <Select value={form.method} onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))}>
              {[['cash', 'Cash'], ['bank', 'Bank transfer'], ['bkash', 'bKash'], ['nagad', 'Nagad'], ['rocket', 'Rocket'], ['card', 'Card'], ['online', 'Online'], ['other', 'Other']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Transaction ID" hint="For MFS/bank payments"><Input value={form.transactionId} onChange={(e) => setForm((f) => ({ ...f, transactionId: e.target.value }))} placeholder="e.g. 9N7AXXXXXX" /></Field>
          <Field label="Notes" ><Textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} /></Field>
        </div>
      </Modal>

      {/* Refund */}
      <Modal open={!!refundTarget} onClose={() => setRefundTarget(null)} title="Payment refund"
        footer={<><Button variant="outline" onClick={() => setRefundTarget(null)}>Cancel</Button><Button variant="danger" loading={busy} onClick={submitRefund}>Refund</Button></>}>
        {refundTarget && (
          <div className="space-y-4">
            <p className="text-[13px] text-slate-500">Core payment: <strong>{formatBDT(refundTarget.amount)}</strong> ({refundTarget.method})</p>
            <Field label="Refund amount (৳)" required><Input type="number" min={0.01} step="any" value={refund.amount} onChange={(e) => setRefund((r) => ({ ...r, amount: e.target.value }))} /></Field>
            <Field label="Reason" required><Textarea value={refund.reason} onChange={(e) => setRefund((r) => ({ ...r, reason: e.target.value }))} rows={2} placeholder="Why refund?" /></Field>
          </div>
        )}
      </Modal>
    </>
  );
}
