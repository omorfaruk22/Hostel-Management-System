'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';

export function FloorsPage() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'Branch', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'building', label: 'Buildings', type: 'select', required: true, optionsFrom: { endpoint: 'buildings', label: (b) => b.name } },
    { name: 'name', label: 'Floor name/number', required: true, placeholder: 'Ground / 1 / 2…' },
    { name: 'order', label: 'Order (sort)', type: 'number', min: 0 },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Floor', render: (r) => <span className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</span> },
    { key: 'building', header: 'Buildings', render: (r) => r.building?.name ?? '—' },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? '—' },
    { key: 'order', header: 'Order', render: (r) => <span className="tabular-nums">{r.order ?? 0}</span> },
  ];
  return (
    <CrudPage
      title="Floors"
      subtitle="Manage floors per building"
      endpoint="floors"
      columns={columns}
      fields={fields}
      searchPlaceholder="Floor name…"
      createLabel="New floor"
    />
  );
}
