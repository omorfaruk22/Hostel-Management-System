'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';
import { formatBDT } from '@/lib/utils';

const fields: FieldDef[] = [
  { name: 'branch', label: 'Branch', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
  { name: 'title', label: 'Work title', required: true, placeholder: 'e.g. room fan repair' },
  { name: 'category', label: 'Category', type: 'select', options: [
    { label: 'Electricity', value: 'electrical' }, { label: 'Plumbing', value: 'plumbing' }, { label: 'Furniture', value: 'furniture' }, { label: 'Internet', value: 'internet' },
    { label: 'Cleaning', value: 'cleaning' }, { label: 'Structural', value: 'structural' }, { label: 'Equipment', value: 'appliance' }, { label: 'Other', value: 'other' },
  ] },
  { name: 'priority', label: 'Priority', type: 'select', options: [
    { label: 'Low', value: 'low' }, { label: 'Medium', value: 'medium' }, { label: 'High', value: 'high' }, { label: 'Urgent', value: 'urgent' },
  ] },
  { name: 'room', label: 'Room (ID, optional)' },
  { name: 'location', label: 'Location', placeholder: 'e.g. 2nd floor, corridor' },
  { name: 'description', label: 'Description', type: 'textarea', colSpan: 2 },
];

export function MaintenancePage() {
  const columns: ColumnDef<any>[] = [
    { key: 'title', header: 'Task', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.title}</p><p className="text-[11px] text-slate-400">{r.category ?? ''}{r.location ? ` · ${r.location}` : ''}</p></div>) },
    { key: 'priority', header: 'Priority', render: (r) => <Badge tone={r.priority === 'urgent' ? 'violet' : r.priority === 'high' ? 'red' : r.priority === 'medium' ? 'amber' : 'slate'}>{r.priority}</Badge> },
    { key: 'cost', header: 'Expense', render: (r) => <span className="tabular-nums">{r.cost ? formatBDT(r.cost) : '—'}</span>, className: 'hidden md:table-cell' },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];
  return (
    <CrudPage
      title="Maintenance"
      subtitle="Repair and maintenance requests — assignment, progress and cost tracking"
      endpoint="maintenance"
      columns={columns}
      fields={fields}
      canDelete={false}
      searchPlaceholder="Title or location…"
      createLabel="New request"
    />
  );
}
