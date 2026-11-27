'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';

const fields: FieldDef[] = [
  { name: 'branch', label: 'শাখা', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
  { name: 'category', label: 'ক্যাটাগরি', type: 'select', required: true, options: [
    { label: 'রুম', value: 'room' }, { label: 'বিদ্যুৎ', value: 'electricity' }, { label: 'পানি', value: 'water' }, { label: 'ইন্টারনেট', value: 'internet' },
    { label: 'খাবার', value: 'food' }, { label: 'নিরাপত্তা', value: 'security' }, { label: 'অন্যান্য', value: 'other' },
  ] },
  { name: 'priority', label: 'অগ্রাধিকার', type: 'select', options: [
    { label: 'নিম্ন', value: 'low' }, { label: 'মাঝারি', value: 'medium' }, { label: 'উচ্চ', value: 'high' }, { label: 'জরুরি', value: 'urgent' },
  ] },
  { name: 'title', label: 'শিরোনাম', required: true, colSpan: 2, placeholder: 'সংক্ষেপে সমস্যা লিখুন' },
  { name: 'description', label: 'বিস্তারিত', required: true, type: 'textarea', colSpan: 2 },
];

const priorityTone: Record<string, 'slate' | 'amber' | 'red' | 'violet'> = { low: 'slate', medium: 'amber', high: 'red', urgent: 'violet' };

export function ComplaintsPage() {
  const columns: ColumnDef<any>[] = [
    { key: 'title', header: 'অভিযোগ', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.title}</p><p className="text-[11px] text-slate-400">{r.category}</p></div>) },
    { key: 'priority', header: 'অগ্রাধিকার', render: (r) => <Badge tone={priorityTone[r.priority] ?? 'slate'}>{r.priority}</Badge> },
    { key: 'student', header: 'অভিযোগকারী', render: (r) => r.student?.name ?? r.createdBy?.name ?? '—', className: 'hidden md:table-cell' },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];
  return (
    <CrudPage
      title="অভিযোগ"
      subtitle="শিক্ষার্থী/স্টাফের অভিযোগ — অগ্রাধিকার ভিত্তিক ট্র্যাকিং ও সমাধান"
      endpoint="complaints"
      columns={columns}
      fields={fields}
      canDelete={false}
      searchPlaceholder="শিরোনাম বা বিবরণ…"
      createLabel="নতুন অভিযোগ"
    />
  );
}
