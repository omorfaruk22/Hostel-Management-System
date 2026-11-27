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
  { name: 'name', label: 'Branch name', required: true, placeholder: 'e.g. Chittagong Boys Hostel' },
  { name: 'code', label: 'Code', required: true, placeholder: 'CTGB' },
  { name: 'type', label: 'Type', type: 'select', required: true, options: [
    { label: 'Boys', value: 'boys' }, { label: 'Girls', value: 'girls' }, { label: 'Mixed (co-ed)', value: 'mixed' },
  ] },
  { name: 'phone', label: 'Phone', required: true, type: 'tel', placeholder: '01XXXXXXXXX' },
  { name: 'address', label: 'Address', required: true, colSpan: 2, placeholder: 'House/road, area' },
  { name: 'city', label: 'City', required: true },
  { name: 'district', label: 'District', required: true },
  { name: 'email', label: 'Email', type: 'email', placeholder: 'branch@example.com' },
  { name: 'capacity', label: 'Capacity (people)', type: 'number', min: 0 },
  { name: 'openingDate', label: 'Opening date', type: 'date' },
  { name: 'notes', label: 'Notes', type: 'textarea', colSpan: 2 },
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
      toast('success', next === 'active' ? 'Branch activated' : 'Branch deactivated');
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Status change failed');
    }
  };

  const assignManager = async () => {
    if (!assignTarget || !managerId) return;
    setBusy(true);
    try {
      await api.patch(`/branches/${assignTarget._id}/assign-manager`, { managerId });
      toast('success', 'Manager assigned');
      setAssignTarget(null);
      setManagerId('');
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Failed to assign manager');
    } finally {
      setBusy(false);
    }
  };

  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Branch', render: (r) => (
      <div>
        <p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p>
        <p className="text-[11px] font-mono text-slate-400">{r.code}</p>
      </div>
    ) },
    { key: 'type', header: 'Type', render: (r) => <Badge tone="blue">{r.type === 'boys' ? 'Boys' : r.type === 'girls' ? 'Girls' : 'Mixed'}</Badge> },
    { key: 'city', header: 'Area', render: (r) => <span className="text-[13px]">{r.city}, {r.district}</span> },
    { key: 'phone', header: 'Phone', className: 'hidden lg:table-cell' },
    { key: 'capacity', header: 'Capacity', render: (r) => <span className="tabular-nums">{r.capacity ?? '—'}</span>, className: 'hidden md:table-cell' },
    { key: 'manager', header: 'Manager', render: (r) => r.manager?.name ?? <span className="text-slate-400">—</span>, className: 'hidden xl:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status === 'active' ? 'Active' : 'Inactive'}</Badge> },
  ];

  return (
    <>
      <CrudPage
        title="Branches"
        subtitle="Manage all your hostel branches — each with its own buildings, rooms, staff and accounts"
        endpoint="branches"
        branchScoped={false}
        columns={columns}
        fields={fields}
        searchPlaceholder="Search by name, code, city, district or phone…"
        createLabel="New branch"
        canDelete={false}
        rowActions={(row, reload) => (
          <>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-amber-600" title={row.status === 'active' ? 'Deactivate' : 'Activate'} onClick={() => toggleStatus(row, reload)}>
              <Power size={15} />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-brand-600" title="Assign manager" onClick={() => { setAssignTarget(row); setManagerId(row.manager?._id ?? ''); }}>
              <UserCog size={15} />
            </Button>
          </>
        )}
      />

      <Modal
        open={!!assignTarget}
        onClose={() => setAssignTarget(null)}
        title={`Assign manager — ${assignTarget?.name ?? ''}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setAssignTarget(null)}>Cancel</Button>
            <Button loading={busy} disabled={!managerId} onClick={assignManager}>Assign</Button>
          </>
        }
      >
        <Field label="Select branch manager" hint="Only users with roleSlug = branch-manager are listed.">
          <Select value={managerId} onChange={(e) => setManagerId(e.target.value)}>
            <option value="">— Select —</option>
            {managers.map((m) => <option key={m._id} value={m._id}>{m.name} ({m.email})</option>)}
          </Select>
        </Field>
        {managers.length === 0 && <p className="mt-2 text-xs text-amber-600">No branch manager — first create an account with branch-manager role from the users module.</p>}
      </Modal>
    </>
  );
}
