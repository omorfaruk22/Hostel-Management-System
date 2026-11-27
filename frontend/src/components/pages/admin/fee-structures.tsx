'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';
import { formatBDT } from '@/lib/utils';

const fields: FieldDef[] = [
  { name: 'branch', label: 'Branch (blank = applies to all branches)', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
  { name: 'name', label: 'Fee name', required: true, placeholder: 'Monthly rent' },
  { name: 'category', label: 'Category', type: 'select', required: true, options: [
    { label: 'Admission fee', value: 'admission' }, { label: 'Monthly rent', value: 'monthly_rent' }, { label: 'Meals', value: 'meal' },
    { label: 'Utility', value: 'utility' }, { label: 'Security deposit', value: 'security_deposit' }, { label: 'Late fee', value: 'late_fee' }, { label: 'Other', value: 'other' },
  ] },
  { name: 'amount', label: 'Amount (৳)', type: 'number', required: true, min: 0 },
  { name: 'frequency', label: 'Frequency', type: 'select', required: true, options: [{ label: 'Monthly', value: 'monthly' }, { label: 'One-time', value: 'one_time' }] },
  { name: 'dueDay', label: 'Payment due day (day of month)', type: 'number', min: 1, hint: '1–28' },
  { name: 'graceDays', label: 'Grace days', type: 'number', min: 0 },
  { name: 'lateFeeFlat', label: 'Late fee (flat ৳)', type: 'number', min: 0 },
  { name: 'lateFeePercent', label: 'Late fee (%)', type: 'number', min: 0 },
  { name: 'recurring', label: 'Automatically included in monthly invoices', type: 'select', options: [{ label: 'Yes (recurring)', value: 'true' }, { label: 'No', value: 'false' }], hint: 'monthly_rent/meal recurring fees are invoiced every month' },
  { name: 'description', label: 'Description', type: 'textarea', colSpan: 2 },
];

export function FeeStructuresPage() {
  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Fee', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] uppercase text-slate-400">{r.category}</p></div>) },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? <Badge tone="slate">All branches</Badge>, className: 'hidden md:table-cell' },
    { key: 'amount', header: 'Amount', render: (r) => <span className="tabular-nums font-semibold">{formatBDT(r.amount)}</span> },
    { key: 'frequency', header: 'Frequency', render: (r) => r.frequency === 'monthly' ? 'Monthly' : 'One-time', className: 'hidden sm:table-cell' },
    { key: 'recurring', header: 'Recurring', render: (r) => r.recurring ? <Badge tone="teal">Yes</Badge> : <Badge tone="slate">No</Badge>, className: 'hidden lg:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status ?? 'active'}</Badge> },
  ];
  return (
    <CrudPage
      title="Fee Structures"
      subtitle="Admission fee, monthly rent, meal and utility rates — monthly invoices are generated from recurring fees"
      endpoint="fee-structures"
      columns={columns}
      fields={fields}
      searchPlaceholder="Fee name or category…"
      createLabel="New fee structure"
      transformPayload={(v) => ({ ...v, amount: Number(v.amount), recurring: v.recurring === 'true' || v.recurring === true, dueDay: v.dueDay ? Number(v.dueDay) : undefined, graceDays: v.graceDays ? Number(v.graceDays) : undefined, lateFeeFlat: v.lateFeeFlat ? Number(v.lateFeeFlat) : undefined, lateFeePercent: v.lateFeePercent ? Number(v.lateFeePercent) : undefined })}
    />
  );
}
