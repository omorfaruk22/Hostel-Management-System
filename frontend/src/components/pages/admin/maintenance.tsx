'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';
import { formatBDT } from '@/lib/utils';

const fields: FieldDef[] = [
  { name: 'branch', label: 'শাখা', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
  { name: 'title', label: 'কাজের শিরোনাম', required: true, placeholder: 'যেমন: রুমের ফ্যান মেরামত' },
  { name: 'category', label: 'ক্যাটাগরি', type: 'select', options: [
    { label: 'বিদ্যুৎ', value: 'electrical' }, { label: 'প্লাম্বিং', value: 'plumbing' }, { label: 'ফার্নিচার', value: 'furniture' }, { label: 'ইন্টারনেট', value: 'internet' },
    { label: 'পরিচ্ছন্নতা', value: 'cleaning' }, { label: 'কাঠামোগত', value: 'structural' }, { label: 'যন্ত্রপাতি', value: 'appliance' }, { label: 'অন্যান্য', value: 'other' },
  ] },
  { name: 'priority', label: 'অগ্রাধিকার', type: 'select', options: [
    { label: 'নিম্ন', value: 'low' }, { label: 'মাঝারি', value: 'medium' }, { label: 'উচ্চ', value: 'high' }, { label: 'জরুরি', value: 'urgent' },
  ] },
  { name: 'room', label: 'রুম (ID, ঐচ্ছিক)' },
  { name: 'location', label: 'অবস্থান', placeholder: 'যেমন: ২য় তলা, করিডোর' },
  { name: 'description', label: 'বিবরণ', type: 'textarea', colSpan: 2 },
];

export function MaintenancePage() {
  const columns: ColumnDef<any>[] = [
    { key: 'title', header: 'কাজ', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.title}</p><p className="text-[11px] text-slate-400">{r.category ?? ''}{r.location ? ` · ${r.location}` : ''}</p></div>) },
    { key: 'priority', header: 'অগ্রাধিকার', render: (r) => <Badge tone={r.priority === 'urgent' ? 'violet' : r.priority === 'high' ? 'red' : r.priority === 'medium' ? 'amber' : 'slate'}>{r.priority}</Badge> },
    { key: 'cost', header: 'খরচ', render: (r) => <span className="tabular-nums">{r.cost ? formatBDT(r.cost) : '—'}</span>, className: 'hidden md:table-cell' },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];
  return (
    <CrudPage
      title="রক্ষণাবেক্ষণ"
      subtitle="মেরামত ও রক্ষণাবেক্ষণ অনুরোধ — অ্যাসাইন, অগ্রগতি ও খরচ ট্র্যাকিং"
      endpoint="maintenance"
      columns={columns}
      fields={fields}
      canDelete={false}
      searchPlaceholder="শিরোনাম বা অবস্থান…"
      createLabel="নতুন অনুরোধ"
    />
  );
}
