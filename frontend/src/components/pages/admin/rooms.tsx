'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, statusTone } from '@/components/ui/core';
import { formatBDT } from '@/lib/utils';

export function RoomsPage() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'শাখা', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'building', label: 'ভবন', type: 'select', required: true, optionsFrom: { endpoint: 'buildings', label: (b) => b.name } },
    { name: 'floor', label: 'তলা (ঐচ্ছিক)', type: 'select', optionsFrom: { endpoint: 'floors', label: (f) => f.name } },
    { name: 'roomNumber', label: 'রুম নম্বর', required: true, placeholder: '101' },
    { name: 'category', label: 'ক্যাটাগরি', type: 'select', required: true, options: [
      { label: 'সিঙ্গল', value: 'single' }, { label: 'ডাবল', value: 'double' }, { label: 'ট্রিপল', value: 'triple' }, { label: 'ডরমিটরি', value: 'dormitory' }, { label: 'ডেলাক্স', value: 'deluxe' },
    ] },
    { name: 'capacity', label: 'ধারণক্ষমতা', type: 'number', required: true, min: 1 },
    { name: 'genderPolicy', label: 'লিঙ্গ নীতি', type: 'select', required: true, options: [
      { label: 'ছেলেদের', value: 'boys' }, { label: 'মেয়েদের', value: 'girls' }, { label: 'যেকোনো', value: 'any' },
    ] },
    { name: 'monthlyRent', label: 'মাসিক ভাড়া (৳)', type: 'number', min: 0 },
    { name: 'initialBeds', label: 'শুরুর বেড সংখ্যা', type: 'number', min: 0, hint: 'রুম তৈরির সাথে সাথে এই সংখ্যক খালি বেড স্বয়ংক্রিয়ভাবে তৈরি হবে' },
    { name: 'notes', label: 'নোট', type: 'textarea', colSpan: 2 },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'roomNumber', header: 'রুম', render: (r) => (<div><p className="font-bold text-slate-800 dark:text-slate-100">{r.roomNumber}</p><p className="text-[11px] text-slate-400">{r.building?.name ?? ''}</p></div>) },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'category', header: 'ধরন', render: (r) => <Badge tone="violet">{r.category}</Badge> },
    { key: 'capacity', header: 'ক্ষমতা', render: (r) => <span className="tabular-nums">{r.capacity}</span> },
    { key: 'bedsAvailable', header: 'বেড (খালি/মোট)', render: (r) => <span className="tabular-nums text-[13px]">{r.bedsAvailable ?? '—'} / {r.bedsTotal ?? '—'}</span>, className: 'hidden md:table-cell' },
    { key: 'monthlyRent', header: 'ভাড়া', render: (r) => <span className="tabular-nums">{formatBDT(r.monthlyRent)}</span>, className: 'hidden xl:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];
  return (
    <CrudPage
      title="রুমসমূহ"
      subtitle="ক্যাটাগরি, লিঙ্গ নীতি, ভাড়া ও বেড ক্ষমতা সহ রুম পরিচালনা"
      endpoint="rooms"
      columns={columns}
      fields={fields}
      searchPlaceholder="রুম নম্বর…"
      createLabel="নতুন রুম"
    />
  );
}
