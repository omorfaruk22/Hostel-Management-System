'use client';

import { useState } from 'react';
import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';

export function UsersPage() {
  const [roleOptions] = useState([
    { label: 'Owner', value: 'owner' }, { label: 'Admin', value: 'admin' }, { label: 'Branch Manager', value: 'branch-manager' },
    { label: 'Accountant', value: 'accountant' }, { label: 'Warden', value: 'warden' }, { label: 'Receptionist', value: 'receptionist' },
    { label: 'Staff', value: 'staff' }, { label: 'Student', value: 'student' }, { label: 'Guardian', value: 'guardian' },
  ]);

  const fields: FieldDef[] = [
    { name: 'name', label: 'Name', required: true },
    { name: 'email', label: 'Email', type: 'email', required: true },
    { name: 'phone', label: 'Phone', type: 'tel' },
    { name: 'password', label: 'Password', type: 'password', requiredOnCreate: true, hint: 'Required for new accounts — at least 8 characters, one uppercase letter and one number' },
    { name: 'roleSlug', label: 'Role', type: 'select', required: true, options: roleOptions },
    { name: 'assignedBranches', label: 'Assigned branches', type: 'multiselect', colSpan: 2, hint: 'Select branches (hold Ctrl/Cmd for multiple). Required for everyone except owner/admin', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'linkedStudent', label: 'Linked student', type: 'select', optionsFrom: { endpoint: 'students', query: 'status=active', label: (x) => `${x.name} — ${x.studentId ?? ''}` } },
    { name: 'linkedGuardian', label: 'Linked guardian', type: 'select', optionsFrom: { endpoint: 'guardians', query: 'limit=100', label: (x) => `${x.name} — ${x.phone ?? ''}` } },
    { name: 'linkedStaff', label: 'Linked staff', type: 'select', optionsFrom: { endpoint: 'staff', query: 'status=active', label: (x) => `${x.name} — ${x.designation ?? ''} (${x.employeeId ?? ''})` } },
  ];

  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Users', render: (r) => (
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sidebar-900 text-[12px] font-bold text-amber-400">{(r.name || '?').charAt(0).toUpperCase()}</span>
        <div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] text-slate-400">{r.email}</p></div>
      </div>
    ) },
    { key: 'roleSlug', header: 'Role', render: (r) => <Badge tone={r.roleSlug === 'owner' ? 'violet' : r.roleSlug === 'admin' ? 'blue' : 'slate'}>{r.roleSlug}</Badge> },
    { key: 'assignedBranches', header: 'Branch', render: (r) => <span className="tabular-nums text-[12px]">{Array.isArray(r.assignedBranches) ? r.assignedBranches.length : 0} items</span>, className: 'hidden md:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <CrudPage
      title="Users"
      subtitle="Everyone gets their account here — role, branch assignment and portal link"
      endpoint="users"
      branchScoped={false}
      columns={columns}
      fields={fields}
      searchPlaceholder="Name, email or phone…"
      canDelete={false}
      createLabel="New user"
    />
  );
}
