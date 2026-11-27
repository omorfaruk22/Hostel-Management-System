'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';
import { formatBDT } from '@/lib/utils';

export function RoomsPage() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'Branch', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'building', label: 'Buildings', type: 'select', required: true, optionsFrom: { endpoint: 'buildings', label: (b) => b.name } },
    { name: 'floor', label: 'Floor (optional)', type: 'select', optionsFrom: { endpoint: 'floors', label: (f) => f.name } },
    { name: 'roomNumber', label: 'Room number', required: true, placeholder: '101' },
    { name: 'category', label: 'Category', type: 'select', required: true, options: [
      { label: 'Single', value: 'single' }, { label: 'Double', value: 'double' }, { label: 'Triple', value: 'triple' }, { label: 'Dormitory', value: 'dormitory' }, { label: 'Deluxe', value: 'deluxe' },
    ] },
    { name: 'capacity', label: 'Capacity', type: 'number', required: true, min: 1 },
    { name: 'genderPolicy', label: 'Gender policy', type: 'select', required: true, options: [
      { label: 'Boys', value: 'boys' }, { label: 'Girls', value: 'girls' }, { label: 'Any', value: 'any' },
    ] },
    { name: 'monthlyRent', label: 'Monthly rent (৳)', type: 'number', min: 0 },
    { name: 'initialBeds', label: 'Initial number of beds', type: 'number', min: 0, hint: 'This many vacant beds will be created automatically when the room is saved' },
    { name: 'notes', label: 'Notes', type: 'textarea', colSpan: 2 },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'roomNumber', header: 'Rooms', render: (r) => (<div><p className="font-bold text-slate-800 dark:text-slate-100">{r.roomNumber}</p><p className="text-[11px] text-slate-400">{r.building?.name ?? ''}</p></div>) },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'category', header: 'Type', render: (r) => <Badge tone="violet">{r.category}</Badge> },
    { key: 'capacity', header: 'Capacity', render: (r) => <span className="tabular-nums">{r.capacity}</span> },
    { key: 'bedsAvailable', header: 'Beds (vacant/total)', render: (r) => <span className="tabular-nums text-[13px]">{r.bedsAvailable ?? '—'} / {r.bedsTotal ?? '—'}</span>, className: 'hidden md:table-cell' },
    { key: 'monthlyRent', header: 'Rent', render: (r) => <span className="tabular-nums">{formatBDT(r.monthlyRent)}</span>, className: 'hidden xl:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];
  return (
    <CrudPage
      title="Rooms"
      subtitle="Room management with category, gender policy, rent and bed capacity"
      endpoint="rooms"
      columns={columns}
      fields={fields}
      searchPlaceholder="Room number…"
      createLabel="New room"
    />
  );
}
