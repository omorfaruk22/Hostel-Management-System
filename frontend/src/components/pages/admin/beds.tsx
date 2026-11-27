'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';

export function BedsPage() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'Branch', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'building', label: 'Buildings', type: 'select', optionsFrom: { endpoint: 'buildings', label: (b) => b.name } },
    { name: 'room', label: 'Rooms', type: 'select', required: true, optionsFrom: { endpoint: 'rooms', label: (r) => `${r.roomNumber} (${r.building?.name ?? ''})` } },
    { name: 'bedNumber', label: 'Bed number', required: true, placeholder: 'A / B / 1 / 2…' },
    { name: 'notes', label: 'Notes', type: 'textarea', colSpan: 2 },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'bedNumber', header: 'Beds', render: (r) => <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{r.bedNumber}</span> },
    { key: 'room', header: 'Rooms', render: (r) => r.room?.roomNumber ?? '—' },
    { key: 'building', header: 'Buildings', render: (r) => r.building?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? '—', className: 'hidden md:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];
  return (
    <CrudPage
      title="Beds"
      subtitle="Live status of every bed — vacant/occupied/maintenance"
      endpoint="beds"
      columns={columns}
      fields={fields}
      searchPlaceholder="Bed number…"
      createLabel="New bed"
    />
  );
}
