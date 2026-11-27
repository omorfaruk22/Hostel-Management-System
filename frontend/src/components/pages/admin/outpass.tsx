'use client';

import { useState } from 'react';
import { Check, Undo2, X } from 'lucide-react';
import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, Button, statusTone } from '@/components/ui/core';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { formatDateTime } from '@/lib/utils';

export function OutpassPage() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const review = async (id: string, status: 'approved' | 'rejected', reload: () => void) => {
    setBusy(true);
    try { await api.patch(`/outpasses/${id}/review`, { status }); toast('success', status === 'approved' ? 'Outpass approved' : 'Outpass cancelled'); reload(); }
    catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'Failed'); } finally { setBusy(false); }
  };
  const markReturn = async (id: string, reload: () => void) => {
    setBusy(true);
    try { await api.patch(`/outpasses/${id}/return`, {}); toast('success', 'Return time recorded'); reload(); }
    catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'Failed'); } finally { setBusy(false); }
  };

  const fields: FieldDef[] = [
    { name: 'branch', label: 'Branch', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'student', label: 'Student (ID)', placeholder: 'Student _id (optional)' },
    { name: 'destination', label: 'Destination', required: true },
    { name: 'reason', label: 'Reason', required: true },
    { name: 'departureAt', label: 'Exit time', type: 'datetime-local', required: true },
    { name: 'expectedReturnAt', label: 'Expected return time', type: 'datetime-local', required: true },
  ];

  const columns: ColumnDef<any>[] = [
    { key: 'student', header: 'Students', render: (r) => r.student?.name ?? '—' },
    { key: 'destination', header: 'Destination' },
    { key: 'departureAt', header: 'Travel', render: (r) => <span className="text-[12px]">{formatDateTime(r.departureAt)}</span>, className: 'hidden md:table-cell' },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <CrudPage
      title="Outpass"
      subtitle="Student leave/outpass — application, approval and return record"
      endpoint="outpasses"
      columns={columns}
      fields={fields}
      createLabel="New outpass"
      canEdit={false} canDelete={false}
      rowActions={(row, reload) => (
        <>
          {row.status === 'pending' && (
            <>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-600" title="Approve" disabled={busy} onClick={() => review(row._id, 'approved', reload)}><Check size={16} /></Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-600" title="Cancel" disabled={busy} onClick={() => review(row._id, 'rejected', reload)}><X size={16} /></Button>
            </>
          )}
          {row.status === 'approved' && (
            <Button variant="ghost" size="icon" className="h-8 w-8 text-brand-600" title="Return recorded" disabled={busy} onClick={() => markReturn(row._id, reload)}><Undo2 size={16} /></Button>
          )}
        </>
      )}
    />
  );
}
