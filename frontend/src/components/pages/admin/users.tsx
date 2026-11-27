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
    { name: 'password', label: 'পাসওয়ার্ড (নতুন হলে)', type: 'password', hint: 'কমপক্ষে ৮ অক্ষর, একটি বড় হাতের অক্ষর ও একটি সংখ্যা' },
    { name: 'roleSlug', label: 'ভূমিকা', type: 'select', required: true, options: roleOptions },
    { name: 'assignedBranches', label: 'নির্ধারিত শাখা (IDs, কমা দিয়ে)', placeholder: 'branchId1, branchId2', hint: 'owner/admin ছাড়া সবার জন্য আবশ্যক' },
    { name: 'linkedStudent', label: 'লিংকড শিক্ষার্থী ID', placeholder: 'student role-এর ক্ষেত্রে' },
    { name: 'linkedGuardian', label: 'লিংকড অভিভাবক ID', placeholder: 'guardian role-এর ক্ষেত্রে' },
    { name: 'linkedStaff', label: 'লিংকড স্টাফ ID', placeholder: 'staff role-এর ক্ষেত্রে' },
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
      createLabel="নতুন ব্যবহারকারী"
      transformPayload={(v) => {
        const { assignedBranches, ...rest } = v as any;
        return {
          ...rest,
          assignedBranches: assignedBranches ? String(assignedBranches).split(',').map((x) => x.trim()).filter(Boolean) : undefined,
        };
      }}
    />
  );
}
