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
    try { await api.patch(`/outpasses/${id}/review`, { status }); toast('success', status === 'approved' ? 'আউটপাস অনুমোদিত' : 'আউটপাস বাতিল'); reload(); }
    catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'ব্যর্থ'); } finally { setBusy(false); }
  };
  const markReturn = async (id: string, reload: () => void) => {
    setBusy(true);
    try { await api.patch(`/outpasses/${id}/return`, {}); toast('success', 'ফিরে আসার সময় রেকর্ড হয়েছে'); reload(); }
    catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'ব্যর্থ'); } finally { setBusy(false); }
  };

  const fields: FieldDef[] = [
    { name: 'branch', label: 'শাখা', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'student', label: 'শিক্ষার্থী (ID)', placeholder: 'শিক্ষার্থীর _id (ঐচ্ছিক)' },
    { name: 'destination', label: 'গন্তব্য', required: true },
    { name: 'reason', label: 'কারণ', required: true },
    { name: 'departureAt', label: 'যাওয়ার সময়', type: 'datetime-local', required: true },
    { name: 'expectedReturnAt', label: 'ফেরার প্রত্যাশিত সময়', type: 'datetime-local', required: true },
  ];

  const columns: ColumnDef<any>[] = [
    { key: 'student', header: 'শিক্ষার্থী', render: (r) => r.student?.name ?? '—' },
    { key: 'destination', header: 'গন্তব্য' },
    { key: 'departureAt', header: 'যাত্রা', render: (r) => <span className="text-[12px]">{formatDateTime(r.departureAt)}</span>, className: 'hidden md:table-cell' },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <CrudPage
      title="আউটপাস"
      subtitle="শিক্ষার্থী ছুটি/বাইরে যাওয়া — আবেদন, অনুমোদন ও ফেরার রেকর্ড"
      endpoint="outpasses"
      columns={columns}
      fields={fields}
      createLabel="নতুন আউটপাস"
      canEdit={false} canDelete={false}
      rowActions={(row, reload) => (
        <>
          {row.status === 'pending' && (
            <>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-600" title="অনুমোদন" disabled={busy} onClick={() => review(row._id, 'approved', reload)}><Check size={16} /></Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-600" title="বাতিল" disabled={busy} onClick={() => review(row._id, 'rejected', reload)}><X size={16} /></Button>
            </>
          )}
          {row.status === 'approved' && (
            <Button variant="ghost" size="icon" className="h-8 w-8 text-brand-600" title="ফিরতি রেকর্ড" disabled={busy} onClick={() => markReturn(row._id, reload)}><Undo2 size={16} /></Button>
          )}
        </>
      )}
    />
  );
}
