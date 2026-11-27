'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge } from '@/components/ui/core';
import { Pin } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';

export function NoticesPage() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'Branch (blank = for everyone)', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'title', label: 'Title', required: true, colSpan: 2 },
    { name: 'language', label: 'Language', type: 'select', required: true, options: [{ label: 'Bangla', value: 'bn' }, { label: 'English', value: 'en' }, { label: 'Both', value: 'both' }] },
    { name: 'audience', label: 'Recipient', type: 'select', required: true, options: [
      { label: 'Everyone', value: 'all' }, { label: 'Students', value: 'students' }, { label: 'Guardian', value: 'guardians' }, { label: 'Staff', value: 'staff' }, { label: 'Branch-specific', value: 'branch' },
    ] },
    { name: 'status', label: 'Status', type: 'select', options: [{ label: 'Published', value: 'published' }, { label: 'Draft', value: 'draft' }] },
    { name: 'pinned', label: 'Pin it', type: 'select', options: [{ label: 'Yes', value: 'true' }, { label: 'No', value: 'false' }] },
    { name: 'expiresAt', label: 'Expired', type: 'date' },
    { name: 'body', label: 'Details', required: true, type: 'textarea', colSpan: 2 },
  ];

  const columns: ColumnDef<any>[] = [
    { key: 'title', header: 'Notices', render: (r) => (
      <div className="flex items-start gap-2">
        {r.pinned && <Pin size={14} className="mt-0.5 shrink-0 text-amber-500" />}
        <div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.title}</p><p className="text-[11px] text-slate-400 line-clamp-1 max-w-[360px]">{r.body}</p></div>
      </div>
    ) },
    { key: 'audience', header: 'Recipient', render: (r) => <Badge tone="blue">{r.audience}</Badge>, className: 'hidden sm:table-cell' },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? <Badge tone="slate">For everyone</Badge>, className: 'hidden lg:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={r.status === 'published' ? 'green' : 'slate'}>{r.status === 'published' ? 'Published' : 'Draft'}</Badge> },
    { key: 'createdAt', header: 'Date', render: (r) => <span className="text-[11px]">{formatDateTime(r.createdAt)}</span>, className: 'hidden xl:table-cell' },
  ];

  return (
    <CrudPage
      title="Notice Board"
      subtitle="Publish a branch or global notice — everyone will see it in the portal"
      endpoint="notices"
      columns={columns}
      fields={fields}
      searchPlaceholder="Title or body…"
      createLabel="New notice"
      transformPayload={(v) => ({ ...v, pinned: v.pinned === 'true' || v.pinned === true })}
    />
  );
}
