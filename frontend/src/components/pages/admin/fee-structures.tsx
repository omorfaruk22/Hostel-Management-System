'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';
import { formatBDT } from '@/lib/utils';

const fields: FieldDef[] = [
  { name: 'branch', label: 'শাখা (ফাঁকা = সব শাখায় প্রযোজ্য)', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
  { name: 'name', label: 'ফি-এর নাম', required: true, placeholder: 'মাসিক বাসা ভাড়া' },
  { name: 'category', label: 'ক্যাটাগরি', type: 'select', required: true, options: [
    { label: 'ভর্তি ফি', value: 'admission' }, { label: 'মাসিক ভাড়া', value: 'monthly_rent' }, { label: 'মিল', value: 'meal' },
    { label: 'ইউটিলিটি', value: 'utility' }, { label: 'নিরাপত্তা জামানত', value: 'security_deposit' }, { label: 'লেট ফি', value: 'late_fee' }, { label: 'অন্যান্য', value: 'other' },
  ] },
  { name: 'amount', label: 'পরিমাণ (৳)', type: 'number', required: true, min: 0 },
  { name: 'frequency', label: 'ফ্রিকোয়েন্সি', type: 'select', required: true, options: [{ label: 'মাসিক', value: 'monthly' }, { label: 'এককালীন', value: 'one_time' }] },
  { name: 'dueDay', label: 'পেমেন্টের শেষ তারিখ (মাসের দিন)', type: 'number', min: 1, hint: '১–২৮' },
  { name: 'graceDays', label: 'গ্রেস দিন', type: 'number', min: 0 },
  { name: 'lateFeeFlat', label: 'লেট ফি (ফ্ল্যাট ৳)', type: 'number', min: 0 },
  { name: 'lateFeePercent', label: 'লেট ফি (%)', type: 'number', min: 0 },
  { name: 'recurring', label: 'মাসিক ইনভয়েসে স্বয়ংক্রিয় অন্তর্ভুক্ত', type: 'select', options: [{ label: 'হ্যাঁ (recurring)', value: 'true' }, { label: 'না', value: 'false' }], hint: 'monthly_rent/meal ক্যাটাগরির recurring ফি প্রতি মাসে ইনভয়েসে যাবে' },
  { name: 'description', label: 'বিবরণ', type: 'textarea', colSpan: 2 },
];

export function FeeStructuresPage() {
  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'ফি', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] uppercase text-slate-400">{r.category}</p></div>) },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? <Badge tone="slate">সব শাখা</Badge>, className: 'hidden md:table-cell' },
    { key: 'amount', header: 'পরিমাণ', render: (r) => <span className="tabular-nums font-semibold">{formatBDT(r.amount)}</span> },
    { key: 'frequency', header: 'ফ্রিকোয়েন্সি', render: (r) => r.frequency === 'monthly' ? 'মাসিক' : 'এককালীন', className: 'hidden sm:table-cell' },
    { key: 'recurring', header: 'রিকারিং', render: (r) => r.recurring ? <Badge tone="teal">হ্যাঁ</Badge> : <Badge tone="slate">না</Badge>, className: 'hidden lg:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status ?? 'active'}</Badge> },
  ];
  return (
    <CrudPage
      title="ফি কাঠামো"
      subtitle="ভর্তি ফি, মাসিক ভাড়া, মিল ও ইউটিলিটি রেট — recurring ফি থেকে মাসিক ইনভয়েস তৈরি হবে"
      endpoint="fee-structures"
      columns={columns}
      fields={fields}
      searchPlaceholder="ফি-এর নাম বা ক্যাটাগরি…"
      createLabel="নতুন ফি কাঠামো"
      transformPayload={(v) => ({ ...v, amount: Number(v.amount), recurring: v.recurring === 'true' || v.recurring === true, dueDay: v.dueDay ? Number(v.dueDay) : undefined, graceDays: v.graceDays ? Number(v.graceDays) : undefined, lateFeeFlat: v.lateFeeFlat ? Number(v.lateFeeFlat) : undefined, lateFeePercent: v.lateFeePercent ? Number(v.lateFeePercent) : undefined })}
    />
  );
}
