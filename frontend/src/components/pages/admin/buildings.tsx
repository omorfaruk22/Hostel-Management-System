'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';

const fields: FieldDef[] = [
  { name: 'branch', label: 'শাখা', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
  { name: 'name', label: 'ভবনের নাম', required: true, placeholder: 'A ভবন' },
  { name: 'code', label: 'কোড', placeholder: 'BLK-A' },
  { name: 'floorsCount', label: 'তলার সংখ্যা', type: 'number', min: 0 },
  { name: 'status', label: 'স্ট্যাটাস', type: 'select', options: [{ label: 'সক্রিয়', value: 'active' }, { label: 'নিষ্ক্রিয়', value: 'inactive' }] },
  { name: 'notes', label: 'নোট', type: 'textarea', colSpan: 2 },
];

export function BuildingsPage() {
  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'ভবন', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p>{r.code && <p className="text-[11px] font-mono text-slate-400">{r.code}</p>}</div>) },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? '—' },
    { key: 'floorsCount', header: 'তলা', render: (r) => <span className="tabular-nums">{r.floorsCount ?? 0}</span> },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status === 'active' ? 'সক্রিয়' : 'নিষ্ক্রিয়'}</Badge> },
  ];
  return (
    <CrudPage
      title="ভবনসমূহ"
      subtitle="শাখা অনুযায়ী ভবন পরিচালনা"
      endpoint="buildings"
      columns={columns}
      fields={fields}
      searchPlaceholder="ভবনের নাম বা কোড…"
      createLabel="নতুন ভবন"
    />
  );
}
