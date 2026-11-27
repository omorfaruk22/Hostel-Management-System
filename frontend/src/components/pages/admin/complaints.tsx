'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';

const fields: FieldDef[] = [
  { name: 'branch', label: 'Branch', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
  { name: 'category', label: 'Category', type: 'select', required: true, options: [
    { label: 'Rooms', value: 'room' }, { label: 'Electricity', value: 'electricity' }, { label: 'Water', value: 'water' }, { label: 'Internet', value: 'internet' },
    { label: 'Meals', value: 'food' }, { label: 'Safety', value: 'security' }, { label: 'Other', value: 'other' },
  ] },
  { name: 'priority', label: 'Priority', type: 'select', options: [
    { label: 'Low', value: 'low' }, { label: 'Medium', value: 'medium' }, { label: 'High', value: 'high' }, { label: 'Urgent', value: 'urgent' },
  ] },
  { name: 'title', label: 'Title', required: true, colSpan: 2, placeholder: 'Briefly describe the problem' },
  { name: 'description', label: 'Details', required: true, type: 'textarea', colSpan: 2 },
];

const priorityTone: Record<string, 'slate' | 'amber' | 'red' | 'violet'> = { low: 'slate', medium: 'amber', high: 'red', urgent: 'violet' };

export function ComplaintsPage() {
  const columns: ColumnDef<any>[] = [
    { key: 'title', header: 'Complaint', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.title}</p><p className="text-[11px] text-slate-400">{r.category}</p></div>) },
    { key: 'priority', header: 'Priority', render: (r) => <Badge tone={priorityTone[r.priority] ?? 'slate'}>{r.priority}</Badge> },
    { key: 'student', header: 'Complainant', render: (r) => r.student?.name ?? r.createdBy?.name ?? '—', className: 'hidden md:table-cell' },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];
  return (
    <CrudPage
      title="Complaint"
      subtitle="Student/staff complaints — priority-based tracking and resolution"
      endpoint="complaints"
      columns={columns}
      fields={fields}
      canDelete={false}
      searchPlaceholder="Title or description…"
      createLabel="New complaint"
    />
  );
}
