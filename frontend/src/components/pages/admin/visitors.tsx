'use client';

import { LogOut } from 'lucide-react';
import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, Button, statusTone } from '@/components/ui/core';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { formatDateTime } from '@/lib/utils';

export function VisitorsPage() {
  const toast = useToast();
  const checkOut = async (row: any, reload: () => void) => {
    try { await api.patch(`/visitors/${row._id}/check-out`, {}); toast('success', 'পরিদর্শক চেক-আউট হয়েছে'); reload(); }
    catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'ব্যর্থ'); }
  };

  const fields: FieldDef[] = [
    { name: 'branch', label: 'শাখা', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'পরিদর্শকের নাম', required: true },
    { name: 'phone', label: 'ফোন', required: true, type: 'tel' },
    { name: 'identityNumber', label: 'পরিচয়পত্র নম্বর' },
    { name: 'purpose', label: 'কারণ', required: true, colSpan: 2 },
    { name: 'student', label: 'যার সাথে দেখা করতে এসেছেন (শিক্ষার্থী ID)', required: true, placeholder: 'শিক্ষার্থীর _id', colSpan: 2 },
  ];

  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'পরিদর্শক', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] text-slate-400">{r.phone}</p></div>) },
    { key: 'student', header: 'যার সাথে', render: (r) => r.student?.name ?? r.student ?? '—' },
    { key: 'purpose', header: 'কারণ', render: (r) => <span className="line-clamp-1 max-w-[200px]">{r.purpose}</span>, className: 'hidden md:table-cell' },
    { key: 'checkInAt', header: 'প্রবেশ', render: (r) => <span className="text-[12px]">{formatDateTime(r.checkInAt ?? r.createdAt)}</span>, className: 'hidden lg:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.checkOutAt ? 'completed' : 'active')}>{r.checkOutAt ? 'চলে গেছেন' : 'ভেতরে আছেন'}</Badge> },
  ];

  return (
    <CrudPage
      title="পরিদর্শক"
      subtitle="ভিজিটর চেক-ইন/চেক-আউট লগ — প্রতিটি দর্শন রেকর্ডভুক্ত"
      endpoint="visitors"
      columns={columns}
      fields={fields}
      searchPlaceholder="নাম, ফোন বা কারণ…"
      createLabel="চেক-ইন (নতুন পরিদর্শক)"
      createEndpoint="visitors/check-in"
      canEdit={false}
      canDelete={false}
      transformPayload={(v) => v}
      rowActions={(row, reload) => !row.checkOutAt ? (
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-rose-600" onClick={() => checkOut(row, reload)}><LogOut size={14} /> চেক-আউট</Button>
      ) : null}
    />
  );
}
