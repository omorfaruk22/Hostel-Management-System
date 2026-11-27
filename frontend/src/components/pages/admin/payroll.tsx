'use client';

import { useMemo, useState } from 'react';
import { BadgeDollarSign, CheckCheck, Wand2 } from 'lucide-react';
import { CrudPage, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, Button, Select, Field, Input, statusTone } from '@/components/ui/core';
import { Modal } from '@/components/ui/modal';
import { api, ApiRequestError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/toast';
import { formatBDT } from '@/lib/utils';

export function PayrollPage() {
  const toast = useToast();
  const { branch } = useAuth();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [generateOpen, setGenerateOpen] = useState(false);
  const [genMonth, setGenMonth] = useState(month);
  const [busy, setBusy] = useState(false);

  const queryParams = useMemo(() => (month ? { month } : undefined), [month]);

  const generate = async () => {
    setBusy(true);
    try {
      const res = await api.post<{ created: number; skipped: number }>('/payroll/generate', { month: genMonth, ...(branch ? { branch } : {}) });
      toast('success', `Payroll generated — ${res.created ?? 0} new, ${res.skipped ?? 0} already existed`);
      setGenerateOpen(false);
      window.location.reload();
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'Generation failed'); } finally { setBusy(false); }
  };

  const markPaid = async (row: any, reload: () => void) => {
    try {
      await api.post(`/payroll/${row._id}/pay`, {});
      toast('success', 'Salary marked paid — expense entry created in the ledger');
      reload();
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'Failed'); }
  };

  const columns: ColumnDef<any>[] = [
    { key: 'staff', header: 'Staff', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.staff?.name ?? '—'}</p><p className="text-[11px] font-mono text-slate-400">{r.staff?.employeeId}</p></div>) },
    { key: 'month', header: 'Month', render: (r) => <span className="font-mono text-[12px]">{r.month}</span> },
    { key: 'gross', header: 'Total', render: (r) => <span className="tabular-nums">{formatBDT(r.gross)}</span>, className: 'hidden md:table-cell' },
    { key: 'net', header: 'Net salary', render: (r) => <span className="tabular-nums font-bold">{formatBDT(r.net)}</span> },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status === 'paid' ? 'Paid' : 'Unpaid'}</Badge> },
  ];

  return (
    <>
      <CrudPage
        title="Payroll"
        subtitle="Generate monthly payroll, mark paid and post ledger entries"
        endpoint="payroll"
        readOnly
        columns={columns}
        fields={[]}
        searchPlaceholder="Staff name or ID…"
        queryParams={queryParams}
        headerActions={
          <>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 w-40" />
            <Button size="sm" onClick={() => { setGenMonth(month); setGenerateOpen(true); }}><Wand2 size={15} /> Generate sheet</Button>
          </>
        }
        rowActions={(row, reload) => row.status !== 'paid' ? (
          <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-emerald-600" onClick={() => markPaid(row, reload)}><CheckCheck size={14} /> Payment</Button>
        ) : null}
      />

      <Modal open={generateOpen} onClose={() => setGenerateOpen(false)} title="Monthly payroll generation"
        footer={<><Button variant="outline" onClick={() => setGenerateOpen(false)}>Cancel</Button><Button loading={busy} onClick={generate}><BadgeDollarSign size={15} /> Generate</Button></>}>
        <Field label="Month (YYYY-MM)" hint="Payroll will be generated for all active staff; no duplicates.">
          <Input type="month" value={genMonth} onChange={(e) => setGenMonth(e.target.value)} />
        </Field>
      </Modal>
    </>
  );
}
