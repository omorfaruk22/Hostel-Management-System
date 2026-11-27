'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';
import { formatBDT } from '@/lib/utils';

export function StaffPage() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'Branch', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'Name', required: true },
    { name: 'designation', label: 'Designation', required: true, placeholder: 'Warden / Cook / Guard…' },
    { name: 'department', label: 'Department', placeholder: 'Catering / Security…' },
    { name: 'phone', label: 'Phone', required: true, type: 'tel' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'joiningDate', label: 'Joining date', type: 'date' },
    { name: 'address', label: 'Address', colSpan: 2 },
    { name: 'basicSalary', label: 'Basic salary (৳)', type: 'number', min: 0, hint: 'Basic salary; allowances/deductions later in the payroll module' },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'employeeId', header: 'ID', render: (r) => <span className="font-mono text-[12px] font-bold text-brand-700 dark:text-brand-400">{r.employeeId}</span> },
    { key: 'name', header: 'Name', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] text-slate-400">{r.designation}</p></div>) },
    { key: 'phone', header: 'Phone', className: 'hidden md:table-cell' },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'basicSalary', header: 'Payroll', render: (r) => <span className="tabular-nums">{formatBDT(r.salaryStructure?.basic)}</span>, className: 'hidden xl:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];
  return (
    <CrudPage
      title="Staff"
      subtitle="All staff including wardens, cooks and guards — with salary structures"
      endpoint="staff"
      columns={columns}
      fields={fields}
      searchPlaceholder="Name, ID, phone or designation…"
      createLabel="New staff"
      transformPayload={(v) => {
        const { basicSalary, ...rest } = v as any;
        return { ...rest, salaryStructure: basicSalary ? { basic: Number(basicSalary), allowances: [], deductions: [] } : undefined };
      }}
    />
  );
}
