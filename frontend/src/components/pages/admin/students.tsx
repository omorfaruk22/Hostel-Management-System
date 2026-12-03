'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';
import { formatDate } from '@/lib/utils';

export function StudentsPage() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'Branch', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'Student name', required: true, placeholder: 'Rashedul Islam' },
    { name: 'gender', label: 'Gender', type: 'select', required: true, options: [{ label: 'Boys', value: 'male' }, { label: 'Girls', value: 'female' }] },
    { name: 'phone', label: 'Phone', required: true, type: 'tel', placeholder: '01XXXXXXXXX' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'dateOfBirth', label: 'Date of Birth', type: 'date' },
    { name: 'presentAddress', label: 'Present address', required: true, colSpan: 2, placeholder: 'House/road, area, district' },
    { name: 'permanentAddress', label: 'Permanent address', colSpan: 2 },
    { name: 'guardian', label: 'Guardian', type: 'select', optionsFrom: { endpoint: 'guardians', query: 'limit=100', label: (g) => `${g.name} — ${g.phone}` } },
    { name: 'admissionDate', label: 'Admission date', type: 'date' },
    { name: 'notes', label: 'Notes', type: 'textarea', colSpan: 2 },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'studentId', header: 'ID', render: (r) => <span className="font-mono text-[11px] sm:text-[12px] font-bold text-brand-700 dark:text-brand-400 whitespace-nowrap">{r.studentId}</span> },
    { key: 'name', header: 'Name', render: (r) => (
      <div className="flex items-center gap-2.5">
        {r.photo ? <img src={r.photo} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-50 dark:bg-teal-900/40 text-[13px] font-bold text-teal-700 dark:text-teal-300">{(r.name || '?').charAt(0)}</span>}
        <div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] text-slate-400">{r.gender === 'male' ? 'Boys' : 'Girls'}{r.dateOfBirth ? ` · ${formatDate(r.dateOfBirth)}` : ''}</p></div>
      </div>
    ) },
    { key: 'phone', header: 'Phone', className: 'hidden md:table-cell' },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge>, className: 'hidden sm:table-cell' },
  ];
  return (
    <CrudPage
      title="Students"
      subtitle="All admitted students — room allocation, fees and attendance tied to this ID"
      endpoint="students"
      columns={columns}
      fields={fields}
      searchPlaceholder="Name, ID, phone or email…"
      createLabel="New student"
      deleteMode="archive"
    />
  );
}
