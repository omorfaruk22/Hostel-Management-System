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
    { name: 'name', label: 'নাম', required: true },
    { name: 'email', label: 'ইমেইল', type: 'email', required: true },
    { name: 'phone', label: 'ফোন', type: 'tel' },
    { name: 'password', label: 'পাসওয়ার্ড', type: 'password', requiredOnCreate: true, hint: 'নতুন একাউন্টের জন্য আবশ্যক — কমপক্ষে ৮ অক্ষর, একটি বড় হাতের অক্ষর ও একটি সংখ্যা' },
    { name: 'roleSlug', label: 'ভূমিকা', type: 'select', required: true, options: roleOptions },
    { name: 'assignedBranches', label: 'নির্ধারিত শাখা', type: 'multiselect', colSpan: 2, hint: 'owner/admin ছাড়া সবার জন্য শাখা বেছে দিন (Ctrl/Cmd চেপে বহু নির্বাচন)', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'linkedStudent', label: 'লিংকড শিক্ষার্থী', type: 'select', optionsFrom: { endpoint: 'students', query: 'status=active', label: (x) => `${x.name} — ${x.studentId ?? ''}` } },
    { name: 'linkedGuardian', label: 'লিংকড অভিভাবক', type: 'select', optionsFrom: { endpoint: 'guardians', query: 'limit=100', label: (x) => `${x.name} — ${x.phone ?? ''}` } },
    { name: 'linkedStaff', label: 'লিংকড স্টাফ', type: 'select', optionsFrom: { endpoint: 'staff', query: 'status=active', label: (x) => `${x.name} — ${x.designation ?? ''} (${x.employeeId ?? ''})` } },
  ];

  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'ব্যবহারকারী', render: (r) => (
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sidebar-900 text-[12px] font-bold text-amber-400">{(r.name || '?').charAt(0).toUpperCase()}</span>
        <div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] text-slate-400">{r.email}</p></div>
      </div>
    ) },
    { key: 'roleSlug', header: 'ভূমিকা', render: (r) => <Badge tone={r.roleSlug === 'owner' ? 'violet' : r.roleSlug === 'admin' ? 'blue' : 'slate'}>{r.roleSlug}</Badge> },
    { key: 'assignedBranches', header: 'শাখা', render: (r) => <span className="tabular-nums text-[12px]">{Array.isArray(r.assignedBranches) ? r.assignedBranches.length : 0} টি</span>, className: 'hidden md:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <CrudPage
      title="ব্যবহারকারী"
      subtitle="সবাই এখান থেকে অ্যাকাউন্ট পায় — ভূমিকা, শাখা বরাদ্দ ও পোর্টাল লিংক"
      endpoint="users"
      branchScoped={false}
      columns={columns}
      fields={fields}
      searchPlaceholder="নাম, ইমেইল বা ফোন…"
      canDelete={false}
      createLabel="নতুন ব্যবহারকারী"
    />
  );
}
