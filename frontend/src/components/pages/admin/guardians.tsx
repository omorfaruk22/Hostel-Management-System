'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';

export function GuardiansPage() {
  const fields: FieldDef[] = [
    { name: 'name', label: 'Guardian name', required: true },
    { name: 'relation', label: 'Relationship', required: true, placeholder: 'Father / Mother / Brother…' },
    { name: 'phone', label: 'Phone', required: true, type: 'tel' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'emergencyPhone', label: 'Emergency phone', type: 'tel' },
    { name: 'address', label: 'Address', colSpan: 2 },
    { name: 'notes', label: 'Notes', type: 'textarea', colSpan: 2 },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Name', render: (r) => <span className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</span> },
    { key: 'relation', header: 'Relationship' },
    { key: 'phone', header: 'Phone' },
    { key: 'students', header: 'Children', render: (r) => <span className="tabular-nums">{Array.isArray(r.students) ? r.students.length : 0}</span>, className: 'hidden md:table-cell' },
  ];
  return (
    <CrudPage
      title="Guardian"
      subtitle="Student guardian info and child links"
      endpoint="guardians"
      columns={columns}
      fields={fields}
      branchScoped={false}
      searchPlaceholder="Name, phone or email…"
      createLabel="New guardian"
    />
  );
}
