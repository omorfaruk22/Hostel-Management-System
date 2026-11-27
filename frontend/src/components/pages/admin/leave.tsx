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
      toast('success', status === 'approved' ? 'ছুটি অনুমোদিত' : 'ছুটি বাতিল');
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'ব্যর্থ হয়েছে');
    } finally { setBusy(false); }
  };

  const fields: FieldDef[] = [
    { name: 'personType', label: 'আবেদনকারী', type: 'select', options: [{ label: 'শিক্ষার্থী', value: 'student' }, { label: 'স্টাফ', value: 'staff' }] },
    { name: 'branch', label: 'শাখা', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'startDate', label: 'শুরুর তারিখ', type: 'date', required: true },
    { name: 'endDate', label: 'শেষের তারিখ', type: 'date', required: true },
    { name: 'reason', label: 'কারণ', required: true, colSpan: 2 },
  ];

  const columns: ColumnDef<any>[] = [
    { key: 'personType', header: 'ধরন', render: (r) => <Badge tone="blue">{r.personType === 'student' ? 'শিক্ষার্থী' : 'স্টাফ'}</Badge> },
    { key: 'startDate', header: 'মেয়াদ', render: (r) => <span className="text-[12px]">{formatDate(r.startDate)} → {formatDate(r.endDate)}</span> },
    { key: 'reason', header: 'কারণ', render: (r) => <span className="line-clamp-1 max-w-[280px]">{r.reason}</span> },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <CrudPage
      title="ছুটির আবেদন"
      subtitle="শিক্ষার্থী ও স্টাফের ছুটির আবেদন — রিভিউ ও অনুমোদন"
      endpoint="leave-requests"
      columns={columns}
      fields={fields}
      searchPlaceholder="কারণ…"
      createLabel="নতুন ছুটির আবেদন"
      canEdit={false} canDelete={false}
      rowActions={(row, reload) => row.status === 'pending' ? (
        <>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-600" title="অনুমোদন" disabled={busy} onClick={() => review(row._id, 'approved', reload)}><Check size={16} /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-600" title="বাতিল" disabled={busy} onClick={() => review(row._id, 'rejected', reload)}><X size={16} /></Button>
        </>
      ) : null}
    />
  );
}
