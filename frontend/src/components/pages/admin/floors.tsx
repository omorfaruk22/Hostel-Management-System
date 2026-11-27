'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';

export function FloorsPage() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'শাখা', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'building', label: 'ভবন', type: 'select', required: true, optionsFrom: { endpoint: 'buildings', label: (b) => b.name } },
    { name: 'name', label: 'তলার নাম/নম্বর', required: true, placeholder: 'Ground / 1 / 2…' },
    { name: 'order', label: 'ক্রম (sort)', type: 'number', min: 0 },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'তলা', render: (r) => <span className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</span> },
    { key: 'building', header: 'ভবন', render: (r) => r.building?.name ?? '—' },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? '—' },
    { key: 'order', header: 'ক্রম', render: (r) => <span className="tabular-nums">{r.order ?? 0}</span> },
  ];
  return (
    <CrudPage
      title="তলাসমূহ"
      subtitle="ভবনভিত্তিক তলা পরিচালনা"
      endpoint="floors"
      columns={columns}
      fields={fields}
      searchPlaceholder="তলার নাম…"
      createLabel="নতুন তলা"
    />
  );
}
