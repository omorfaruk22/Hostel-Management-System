'use client';

import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, Button, statusTone } from '@/components/ui/core';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { formatDate } from '@/lib/utils';

export function LeavePage() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const review = async (id: string, status: 'approved' | 'rejected', reload: () => void) => {
    setBusy(true);
    try {
      await api.patch(`/leave-requests/${id}/review`, { status });
      toast('success', status === 'approved' ? 'Leave approved' : 'Leave cancelled');
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Failed');
    } finally { setBusy(false); }
  };

  const fields: FieldDef[] = [
    { name: 'personType', label: 'Applicant', type: 'select', options: [{ label: 'Students', value: 'student' }, { label: 'Staff', value: 'staff' }] },
    { name: 'branch', label: 'Branch', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'startDate', label: 'Start date', type: 'date', required: true },
    { name: 'endDate', label: 'End date', type: 'date', required: true },
    { name: 'reason', label: 'Reason', required: true, colSpan: 2 },
  ];

  const columns: ColumnDef<any>[] = [
    { key: 'personType', header: 'Type', render: (r) => <Badge tone="blue">{r.personType === 'student' ? 'Students' : 'Staff'}</Badge> },
    { key: 'startDate', header: 'Duration', render: (r) => <span className="text-[12px]">{formatDate(r.startDate)} → {formatDate(r.endDate)}</span> },
    { key: 'reason', header: 'Reason', render: (r) => <span className="line-clamp-1 max-w-[280px]">{r.reason}</span> },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <CrudPage
      title="Leave Application"
      subtitle="Student and staff leave applications — review and approval"
      endpoint="leave-requests"
      columns={columns}
      fields={fields}
      searchPlaceholder="Reason…"
      createLabel="New leave application"
      canEdit={false} canDelete={false}
      rowActions={(row, reload) => row.status === 'pending' ? (
        <>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-600" title="Approve" disabled={busy} onClick={() => review(row._id, 'approved', reload)}><Check size={16} /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-600" title="Cancel" disabled={busy} onClick={() => review(row._id, 'rejected', reload)}><X size={16} /></Button>
        </>
      ) : null}
    />
  );
}
