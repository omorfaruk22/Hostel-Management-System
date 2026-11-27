'use client';

import { useState } from 'react';
import { Power, UserCog } from 'lucide-react';
import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, Button, statusTone } from '@/components/ui/core';
import { Modal, ConfirmDialog } from '@/components/ui/modal';
import { Select, Field } from '@/components/ui/core';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { useEffect } from 'react';

const fields: FieldDef[] = [
  { name: 'name', label: 'শাখার নাম', required: true, placeholder: 'যেমন: চট্টগ্রাম বয়েজ হোস্টেল' },
  { name: 'code', label: 'কোড', required: true, placeholder: 'CTGB' },
  { name: 'type', label: 'ধরন', type: 'select', required: true, options: [
    { label: 'ছেলেদের', value: 'boys' }, { label: 'মেয়েদের', value: 'girls' }, { label: 'যৌথ (মিশ্র)', value: 'mixed' },
  ] },
  { name: 'phone', label: 'ফোন', required: true, type: 'tel', placeholder: '01XXXXXXXXX' },
  { name: 'address', label: 'ঠিকানা', required: true, colSpan: 2, placeholder: 'বাসা/রাস্তা, এলাকা' },
  { name: 'city', label: 'শহর', required: true },
  { name: 'district', label: 'জেলা', required: true },
  { name: 'email', label: 'ইমেইল', type: 'email', placeholder: 'branch@example.com' },
  { name: 'capacity', label: 'ধারণক্ষমতা (জন)', type: 'number', min: 0 },
  { name: 'openingDate', label: 'উদ্বোধনের তারিখ', type: 'date' },
  { name: 'notes', label: 'নোট', type: 'textarea', colSpan: 2 },
];

export function BranchesPage() {
  const toast = useToast();
  const [assignTarget, setAssignTarget] = useState<any | null>(null);
  const [managerId, setManagerId] = useState('');
  const [managers, setManagers] = useState<{ _id: string; name: string; email: string }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!assignTarget) return;
    api.get<{ items: any[] }>('/users?roleSlug=branch-manager&limit=100')
      .then((d) => setManagers(d.items ?? []))
      .catch(() => setManagers([]));
  }, [assignTarget]);

  const toggleStatus = async (row: any, reload: () => void) => {
    try {
      const next = row.status === 'active' ? 'inactive' : 'active';
      await api.patch(`/branches/${row._id}/status`, { status: next });
      toast('success', next === 'active' ? 'শাখা সক্রিয় করা হয়েছে' : 'শাখা নিষ্ক্রিয় করা হয়েছে');
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'স্ট্যাটাস পরিবর্তন ব্যর্থ');
    }
  };

  const assignManager = async () => {
    if (!assignTarget || !managerId) return;
    setBusy(true);
    try {
      await api.patch(`/branches/${assignTarget._id}/assign-manager`, { managerId });
      toast('success', 'ম্যানেজার নিয়োগ হয়েছে');
      setAssignTarget(null);
      setManagerId('');
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'ম্যানেজার নিয়োগ ব্যর্থ');
    } finally {
      setBusy(false);
    }
  };

  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'শাখা', render: (r) => (
      <div>
        <p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p>
        <p className="text-[11px] font-mono text-slate-400">{r.code}</p>
      </div>
    ) },
    { key: 'type', header: 'ধরন', render: (r) => <Badge tone="blue">{r.type === 'boys' ? 'ছেলেদের' : r.type === 'girls' ? 'মেয়েদের' : 'যৌথ'}</Badge> },
    { key: 'city', header: 'এলাকা', render: (r) => <span className="text-[13px]">{r.city}, {r.district}</span> },
    { key: 'phone', header: 'ফোন', className: 'hidden lg:table-cell' },
    { key: 'capacity', header: 'ধারণক্ষমতা', render: (r) => <span className="tabular-nums">{r.capacity ?? '—'}</span>, className: 'hidden md:table-cell' },
    { key: 'manager', header: 'ম্যানেজার', render: (r) => r.manager?.name ?? <span className="text-slate-400">—</span>, className: 'hidden xl:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status === 'active' ? 'সক্রিয়' : 'নিষ্ক্রিয়'}</Badge> },
  ];

  return (
    <>
      <CrudPage
        title="শাখাসমূহ"
        subtitle="আপনার সব হোস্টেল শাখা পরিচালনা করুন — প্রতিটি শাখার নিজস্ব ভবন, রুম, স্টাফ ও হিসাব"
        endpoint="branches"
        branchScoped={false}
        columns={columns}
        fields={fields}
        searchPlaceholder="নাম, কোড, শহর, জেলা বা ফোন দিয়ে খুঁজুন…"
        createLabel="নতুন শাখা"
        canDelete={false}
        rowActions={(row, reload) => (
          <>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-amber-600" title={row.status === 'active' ? 'নিষ্ক্রিয় করুন' : 'সক্রিয় করুন'} onClick={() => toggleStatus(row, reload)}>
              <Power size={15} />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-brand-600" title="ম্যানেজার নিয়োগ" onClick={() => { setAssignTarget(row); setManagerId(row.manager?._id ?? ''); }}>
              <UserCog size={15} />
            </Button>
          </>
        )}
      />

      <Modal
        open={!!assignTarget}
        onClose={() => setAssignTarget(null)}
        title={`ম্যানেজার নিয়োগ — ${assignTarget?.name ?? ''}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setAssignTarget(null)}>বাতিল</Button>
            <Button loading={busy} disabled={!managerId} onClick={assignManager}>নিয়োগ করুন</Button>
          </>
        }
      >
        <Field label="ব্রাঞ্চ ম্যানেজার নির্বাচন করুন" hint="শুধুমাত্র roleSlug = branch-manager ব্যবহারকারী তালিকাভুক্ত।">
          <Select value={managerId} onChange={(e) => setManagerId(e.target.value)}>
            <option value="">— নির্বাচন করুন —</option>
            {managers.map((m) => <option key={m._id} value={m._id}>{m.name} ({m.email})</option>)}
          </Select>
        </Field>
        {managers.length === 0 && <p className="mt-2 text-xs text-amber-600">কোনো ব্রাঞ্চ ম্যানেজার নেই — আগে ব্যবহারকারী মডিউল থেকে branch-manager ভূমিকায় অ্যাকাউন্ট তৈরি করুন।</p>}
      </Modal>
    </>
  );
}
