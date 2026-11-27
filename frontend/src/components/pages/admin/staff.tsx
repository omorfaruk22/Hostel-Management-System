'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';
import { formatBDT } from '@/lib/utils';

export function StaffPage() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'শাখা', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'নাম', required: true },
    { name: 'designation', label: 'পদবি', required: true, placeholder: 'ওয়ার্ডেন / রাঁধুনি / দারোয়ান…' },
    { name: 'department', label: 'বিভাগ', placeholder: 'ক্যাটারিং / সিকিউরিটি…' },
    { name: 'phone', label: 'ফোন', required: true, type: 'tel' },
    { name: 'email', label: 'ইমেইল', type: 'email' },
    { name: 'joiningDate', label: 'যোগদানের তারিখ', type: 'date' },
    { name: 'address', label: 'ঠিকানা', colSpan: 2 },
    { name: 'basicSalary', label: 'মূল বেতন (৳)', type: 'number', min: 0, hint: 'বেসিক স্যালারি; ভাতা/কর্তন পরে বেতন মডিউলে' },
    { name: 'notes', label: 'নোট', type: 'textarea' },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'employeeId', header: 'আইডি', render: (r) => <span className="font-mono text-[12px] font-bold text-brand-700 dark:text-brand-400">{r.employeeId}</span> },
    { key: 'name', header: 'নাম', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] text-slate-400">{r.designation}</p></div>) },
    { key: 'phone', header: 'ফোন', className: 'hidden md:table-cell' },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'basicSalary', header: 'বেতন', render: (r) => <span className="tabular-nums">{formatBDT(r.salaryStructure?.basic)}</span>, className: 'hidden xl:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];
  return (
    <CrudPage
      title="স্টাফ"
      subtitle="ওয়ার্ডেন, রাঁধুনি, দারোয়ানসহ সকল স্টাফ — বেতন কাঠামো সহ"
      endpoint="staff"
      columns={columns}
      fields={fields}
      searchPlaceholder="নাম, আইডি, ফোন বা পদবি…"
      createLabel="নতুন স্টাফ"
      transformPayload={(v) => {
        const { basicSalary, ...rest } = v as any;
        return { ...rest, salaryStructure: basicSalary ? { basic: Number(basicSalary), allowances: [], deductions: [] } : undefined };
      }}
    />
  );
}
