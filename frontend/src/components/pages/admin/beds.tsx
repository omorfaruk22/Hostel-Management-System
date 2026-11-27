'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';

export function BedsPage() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'শাখা', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'building', label: 'ভবন', type: 'select', optionsFrom: { endpoint: 'buildings', label: (b) => b.name } },
    { name: 'room', label: 'রুম', type: 'select', required: true, optionsFrom: { endpoint: 'rooms', label: (r) => `${r.roomNumber} (${r.building?.name ?? ''})` } },
    { name: 'bedNumber', label: 'বেড নম্বর', required: true, placeholder: 'A / B / 1 / 2…' },
    { name: 'notes', label: 'নোট', type: 'textarea', colSpan: 2 },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'bedNumber', header: 'বেড', render: (r) => <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{r.bedNumber}</span> },
    { key: 'room', header: 'রুম', render: (r) => r.room?.roomNumber ?? '—' },
    { key: 'building', header: 'ভবন', render: (r) => r.building?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? '—', className: 'hidden md:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];
  return (
    <CrudPage
      title="বেডসমূহ"
      subtitle="প্রতিটি বেডের লাইভ স্ট্যাটাস — খালি/দখলকৃত/রক্ষণাবেক্ষণ"
      endpoint="beds"
      columns={columns}
      fields={fields}
      searchPlaceholder="বেড নম্বর…"
      createLabel="নতুন বেড"
    />
  );
}
