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
    try { await api.patch(`/visitors/${row._id}/check-out`, {}); toast('success', 'Visitor checked out'); reload(); }
    catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'Failed'); }
  };

  const fields: FieldDef[] = [
    { name: 'branch', label: 'Branch', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'Visitor name', required: true },
    { name: 'phone', label: 'Phone', required: true, type: 'tel' },
    { name: 'identityNumber', label: 'ID number' },
    { name: 'purpose', label: 'Reason', required: true, colSpan: 2 },
    { name: 'student', label: 'Who are you visiting? (Student ID)', required: true, placeholder: 'Student _id', colSpan: 2 },
  ];

  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Visitors', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] text-slate-400">{r.phone}</p></div>) },
    { key: 'student', header: 'Person to meet', render: (r) => r.student?.name ?? r.student ?? '—' },
    { key: 'purpose', header: 'Reason', render: (r) => <span className="line-clamp-1 max-w-[200px]">{r.purpose}</span>, className: 'hidden md:table-cell' },
    { key: 'checkInAt', header: 'Entry', render: (r) => <span className="text-[12px]">{formatDateTime(r.checkInAt ?? r.createdAt)}</span>, className: 'hidden lg:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.checkOutAt ? 'completed' : 'active')}>{r.checkOutAt ? 'Checked out' : 'Inside'}</Badge> },
  ];

  return (
    <CrudPage
      title="Visitors"
      subtitle="Visitor check-in/check-out log — every visit recorded"
      endpoint="visitors"
      columns={columns}
      fields={fields}
      searchPlaceholder="Name, phone or reason…"
      createLabel="Check-in (new visitor)"
      createEndpoint="visitors/check-in"
      canEdit={false}
      canDelete={false}
      transformPayload={(v) => v}
      rowActions={(row, reload) => !row.checkOutAt ? (
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-rose-600" onClick={() => checkOut(row, reload)}><LogOut size={14} /> Check-out</Button>
      ) : null}
    />
  );
}
