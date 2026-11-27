'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';

const fields: FieldDef[] = [
  { name: 'branch', label: 'Branch', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
  { name: 'name', label: 'Building name', required: true, placeholder: 'A Building' },
  { name: 'code', label: 'Code', placeholder: 'BLK-A' },
  { name: 'floorsCount', label: 'Number of floors', type: 'number', min: 0 },
  { name: 'status', label: 'Status', type: 'select', options: [{ label: 'Active', value: 'active' }, { label: 'Inactive', value: 'inactive' }] },
  { name: 'notes', label: 'Notes', type: 'textarea', colSpan: 2 },
];

export function BuildingsPage() {
  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Buildings', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p>{r.code && <p className="text-[11px] font-mono text-slate-400">{r.code}</p>}</div>) },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? '—' },
    { key: 'floorsCount', header: 'Floor', render: (r) => <span className="tabular-nums">{r.floorsCount ?? 0}</span> },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status === 'active' ? 'Active' : 'Inactive'}</Badge> },
  ];
  return (
    <CrudPage
      title="Buildings"
      subtitle="Manage buildings per branch"
      endpoint="buildings"
      columns={columns}
      fields={fields}
      searchPlaceholder="Building name or code…"
      createLabel="New building"
    />
  );
}
