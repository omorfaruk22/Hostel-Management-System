'use client';

import { useEffect, useMemo, useState } from 'react';
import { Ban, CalendarClock, FileText, Plus, Trash2, Wand2 } from 'lucide-react';
import { CrudPage, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, Button, Select, Field, Input, statusTone } from '@/components/ui/core';
import { Modal } from '@/components/ui/modal';
import { api, ApiRequestError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/toast';
import { formatBDT, formatDate } from '@/lib/utils';

export function InvoicesPage() {
  const toast = useToast();
  const { branch } = useAuth();
  const [status, setStatus] = useState('');
  const [genOpen, setGenOpen] = useState(false);
  const [period, setPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [generating, setGenerating] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [studentId, setStudentId] = useState('');
  const [items, setItems] = useState<{ description: string; unitAmount: string }[]>([{ description: '', unitAmount: '' }]);
  const [saving, setSaving] = useState(false);

  const queryParams = useMemo(() => (status ? { status } : undefined), [status]);

  const generate = async () => {
    setGenerating(true);
    try {
      const res = await api.post<{ created: number; skipped: number }>('/invoices/generate-monthly', { period, ...(branch ? { branch } : {}) });
      toast('success', `মাসিক ইনভয়েস তৈরি শেষ — নতুন ${res.created ?? 0} টি, আগে থেকে ছিল ${res.skipped ?? 0} টি`);
      setGenOpen(false);
      window.location.reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'ইনভয়েস তৈরি ব্যর্থ');
    } finally { setGenerating(false); }
  };

  const openManual = async () => {
    setManualOpen(true);
    try {
      const s = await api.get<{ items: any[] }>('/students?status=active&limit=200');
      setStudents(s.items ?? []);
    } catch { setStudents([]); }
  };

  const saveManual = async () => {
    const cleanItems = items.filter((i) => i.description.trim() && Number(i.unitAmount) >= 0).map((i) => ({ description: i.description.trim(), unitAmount: Number(i.unitAmount), quantity: 1 }));
    if (!studentId || cleanItems.length === 0) { toast('error', 'শিক্ষার্থী ও অন্তত একটি আইটেম দিন'); return; }
    setSaving(true);
    try {
      await api.post('/invoices', { student: studentId, items: cleanItems });
      toast('success', 'ম্যানুয়াল ইনভয়েস তৈরি হয়েছে');
      setManualOpen(false);
      setStudentId('');
      setItems([{ description: '', unitAmount: '' }]);
      window.location.reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'তৈরি ব্যর্থ');
    } finally { setSaving(false); }
  };

  const voidInvoice = async (row: any, reload: () => void) => {
    try {
      await api.post(`/invoices/${row._id}/void`, {});
      toast('success', 'ইনভয়েস বাতিল হয়েছে');
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'বাতিল ব্যর্থ');
    }
  };

  const columns: ColumnDef<any>[] = [
    { key: 'invoiceNo', header: 'ইনভয়েস', render: (r) => <span className="font-mono text-[12px] font-bold text-brand-700 dark:text-brand-400">{r.invoiceNo}</span> },
    { key: 'student', header: 'শিক্ষার্থী', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.student?.name ?? '—'}</p><p className="text-[11px] text-slate-400">{r.student?.studentId}</p></div>) },
    { key: 'period', header: 'মাস', render: (r) => r.period ?? '—', className: 'hidden md:table-cell' },
    { key: 'total', header: 'মোট', render: (r) => <span className="tabular-nums font-semibold">{formatBDT(r.total)}</span> },
    { key: 'dueAmount', header: 'বকেয়া', render: (r) => <span className="tabular-nums text-rose-600 dark:text-rose-400 font-semibold">{formatBDT(r.dueAmount)}</span> },
    { key: 'dueDate', header: 'শেষ তারিখ', render: (r) => <span className="text-[12px]">{formatDate(r.dueDate)}</span>, className: 'hidden lg:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <>
      <CrudPage
        title="ইনভয়েস"
        subtitle="ম্যানুয়াল ও স্বয়ংক্রিয় মাসিক ইনভয়েস, বাতিল ও বকেয়া ট্র্যাকিং"
        endpoint="invoices"
        readOnly
        columns={columns}
        fields={[]}
        searchPlaceholder="ইনভয়েস নম্বর বা শিক্ষার্থী…"
        queryParams={queryParams}
        headerActions={
          <>
            <Button variant="outline" size="sm" onClick={() => setGenOpen(true)}><Wand2 size={15} /> মাসিক ইনভয়েস</Button>
            <Button size="sm" onClick={openManual}><Plus size={15} /> ম্যানুয়াল</Button>
          </>
        }
        extraFilters={
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-40 text-xs">
            <option value="">সব স্ট্যাটাস</option>
            {['unpaid', 'partial', 'paid', 'overdue', 'cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        }
        rowActions={(row, reload) => ['unpaid', 'partial', 'overdue'].includes(row.status) ? (
          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-600" title="বাতিল করুন" onClick={() => voidInvoice(row, reload)}><Ban size={15} /></Button>
        ) : null}
      />

      {/* Generate monthly */}
      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="মাসিক ইনভয়েস তৈরি"
        footer={<><Button variant="outline" onClick={() => setGenOpen(false)}>বাতিল</Button><Button loading={generating} onClick={generate}><CalendarClock size={15} /> তৈরি করুন</Button></>}>
        <Field label="মাস (YYYY-MM)" hint="recurring ফি কাঠামো অনুযায়ী সক্রিয় শিক্ষার্থীদের ইনভয়েস তৈরি হবে। আগে তৈরি হলে ডুপ্লিকেট হবে না।">
          <Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} />
        </Field>
      </Modal>

      {/* Manual invoice */}
      <Modal open={manualOpen} onClose={() => setManualOpen(false)} title="ম্যানুয়াল ইনভয়েস" wide
        footer={<><Button variant="outline" onClick={() => setManualOpen(false)}>বাতিল</Button><Button loading={saving} onClick={saveManual}><FileText size={15} /> ইনভয়েস তৈরি</Button></>}>
        <div className="space-y-4">
          <Field label="শিক্ষার্থী" required>
            <Select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="">— নির্বাচন করুন —</option>
              {students.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.studentId})</option>)}
            </Select>
          </Field>
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-slate-600 dark:text-slate-300">আইটেমসমূহ</p>
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input placeholder="বিবরণ (যেমন: ভর্তি ফি)" value={item.description} onChange={(e) => setItems((list) => list.map((it, i) => i === idx ? { ...it, description: e.target.value } : it))} className="flex-1" />
                  <Input type="number" min={0} placeholder="৳ পরিমাণ" value={item.unitAmount} onChange={(e) => setItems((list) => list.map((it, i) => i === idx ? { ...it, unitAmount: e.target.value } : it))} className="w-32" />
                  <Button variant="ghost" size="icon" className="h-9 w-9 text-slate-400 hover:text-red-500" onClick={() => setItems((list) => list.length > 1 ? list.filter((_, i) => i !== idx) : list)}><Trash2 size={15} /></Button>
                </div>
              ))}
            </div>
            <button className="mt-2 text-[12px] font-bold text-brand-600 hover:underline" onClick={() => setItems((l) => [...l, { description: '', unitAmount: '' }])}>+ আরেকটি আইটেম</button>
          </div>
        </div>
      </Modal>
    </>
  );
}
