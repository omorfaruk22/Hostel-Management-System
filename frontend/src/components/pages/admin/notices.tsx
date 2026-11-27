'use client';

import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge } from '@/components/ui/core';
import { Pin } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';

export function NoticesPage() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'শাখা (ফাঁকা = সবার জন্য)', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'title', label: 'শিরোনাম', required: true, colSpan: 2 },
    { name: 'language', label: 'ভাষা', type: 'select', required: true, options: [{ label: 'বাংলা', value: 'bn' }, { label: 'English', value: 'en' }, { label: 'উভয়', value: 'both' }] },
    { name: 'audience', label: 'প্রাপক', type: 'select', required: true, options: [
      { label: 'সবাই', value: 'all' }, { label: 'শিক্ষার্থী', value: 'students' }, { label: 'অভিভাবক', value: 'guardians' }, { label: 'স্টাফ', value: 'staff' }, { label: 'শাখা-নির্দিষ্ট', value: 'branch' },
    ] },
    { name: 'status', label: 'স্ট্যাটাস', type: 'select', options: [{ label: 'প্রকাশিত', value: 'published' }, { label: 'ড্রাফট', value: 'draft' }] },
    { name: 'pinned', label: 'পিন করুন', type: 'select', options: [{ label: 'হ্যাঁ', value: 'true' }, { label: 'না', value: 'false' }] },
    { name: 'expiresAt', label: 'মেয়াদ শেষ', type: 'date' },
    { name: 'body', label: 'বিস্তারিত', required: true, type: 'textarea', colSpan: 2 },
  ];

  const columns: ColumnDef<any>[] = [
    { key: 'title', header: 'নোটিশ', render: (r) => (
      <div className="flex items-start gap-2">
        {r.pinned && <Pin size={14} className="mt-0.5 shrink-0 text-amber-500" />}
        <div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.title}</p><p className="text-[11px] text-slate-400 line-clamp-1 max-w-[360px]">{r.body}</p></div>
      </div>
    ) },
    { key: 'audience', header: 'প্রাপক', render: (r) => <Badge tone="blue">{r.audience}</Badge>, className: 'hidden sm:table-cell' },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? <Badge tone="slate">সবার জন্য</Badge>, className: 'hidden lg:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={r.status === 'published' ? 'green' : 'slate'}>{r.status === 'published' ? 'প্রকাশিত' : 'ড্রাফট'}</Badge> },
    { key: 'createdAt', header: 'তারিখ', render: (r) => <span className="text-[11px]">{formatDateTime(r.createdAt)}</span>, className: 'hidden xl:table-cell' },
  ];

  return (
    <CrudPage
      title="নোটিশ বোর্ড"
      subtitle="শাখা বা গ্লোবাল নোটিশ প্রকাশ — সবাই পোর্টালে তা দেখতে পাবে"
      endpoint="notices"
      columns={columns}
      fields={fields}
      searchPlaceholder="শিরোনাম বা বডি…"
      createLabel="নতুন নোটিশ"
      transformPayload={(v) => ({ ...v, pinned: v.pinned === 'true' || v.pinned === true })}
    />
  );
}
