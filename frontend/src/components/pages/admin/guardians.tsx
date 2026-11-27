'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';

export function GuardiansPage() {
  const fields: FieldDef[] = [
    { name: 'name', label: 'অভিভাবকের নাম', required: true },
    { name: 'relation', label: 'সম্পর্ক', required: true, placeholder: 'বাবা / মা / ভাই…' },
    { name: 'phone', label: 'ফোন', required: true, type: 'tel' },
    { name: 'email', label: 'ইমেইল', type: 'email' },
    { name: 'emergencyPhone', label: 'জরুরি ফোন', type: 'tel' },
    { name: 'address', label: 'ঠিকানা', colSpan: 2 },
    { name: 'notes', label: 'নোট', type: 'textarea', colSpan: 2 },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'নাম', render: (r) => <span className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</span> },
    { key: 'relation', header: 'সম্পর্ক' },
    { key: 'phone', header: 'ফোন' },
    { key: 'students', header: 'সন্তান (জন)', render: (r) => <span className="tabular-nums">{Array.isArray(r.students) ? r.students.length : 0}</span>, className: 'hidden md:table-cell' },
  ];
  return (
    <CrudPage
      title="অভিভাবক"
      subtitle="শিক্ষার্থীদের অভিভাবক তথ্য ও সন্তানের লিংক"
      endpoint="guardians"
      columns={columns}
      fields={fields}
      branchScoped={false}
      searchPlaceholder="নাম, ফোন বা ইমেইল…"
      createLabel="নতুন অভিভাবক"
    />
  );
}
