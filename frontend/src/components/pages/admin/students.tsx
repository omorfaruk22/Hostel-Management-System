'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';
import { formatDate } from '@/lib/utils';

export function StudentsPage() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'শাখা', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'শিক্ষার্থীর নাম', required: true, placeholder: 'রাশেদুল ইসলাম' },
    { name: 'gender', label: 'লিঙ্গ', type: 'select', required: true, options: [{ label: 'ছেলে', value: 'male' }, { label: 'মেয়ে', value: 'female' }] },
    { name: 'phone', label: 'ফোন', required: true, type: 'tel', placeholder: '01XXXXXXXXX' },
    { name: 'email', label: 'ইমেইল', type: 'email' },
    { name: 'dateOfBirth', label: 'জন্মতারিখ', type: 'date' },
    { name: 'presentAddress', label: 'বর্তমান ঠিকানা', required: true, colSpan: 2, placeholder: 'বাড়ি/রাস্তা, এলাকা, জেলা' },
    { name: 'permanentAddress', label: 'স্থায়ী ঠিকানা', colSpan: 2 },
    { name: 'guardian', label: 'অভিভাবক', type: 'select', optionsFrom: { endpoint: 'guardians', query: 'limit=100', label: (g) => `${g.name} — ${g.phone}` } },
    { name: 'admissionDate', label: 'ভর্তির তারিখ', type: 'date' },
    { name: 'notes', label: 'নোট', type: 'textarea', colSpan: 2 },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'studentId', header: 'আইডি', render: (r) => <span className="font-mono text-[12px] font-bold text-brand-700 dark:text-brand-400">{r.studentId}</span> },
    { key: 'name', header: 'নাম', render: (r) => (
      <div className="flex items-center gap-2.5">
        {r.photo ? <img src={r.photo} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-50 dark:bg-teal-900/40 text-[13px] font-bold text-teal-700 dark:text-teal-300">{(r.name || '?').charAt(0)}</span>}
        <div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] text-slate-400">{r.gender === 'male' ? 'ছেলে' : 'মেয়ে'}{r.dateOfBirth ? ` · ${formatDate(r.dateOfBirth)}` : ''}</p></div>
      </div>
    ) },
    { key: 'phone', header: 'ফোন', className: 'hidden md:table-cell' },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];
  return (
    <CrudPage
      title="শিক্ষার্থী"
      subtitle="ভর্তিকৃত সকল শিক্ষার্থীর তালিকা — রুম বরাদ্দ, ফি ও উপস্থিতি এই আইডির সাথে যুক্ত"
      endpoint="students"
      columns={columns}
      fields={fields}
      searchPlaceholder="নাম, আইডি, ফোন বা ইমেইল…"
      createLabel="নতুন শিক্ষার্থী"
      deleteMode="archive"
    />
  );
}
