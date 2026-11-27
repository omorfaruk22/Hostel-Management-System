'use client';

import { useState } from 'react';
import { CheckCircle2, ClipboardCheck, XCircle } from 'lucide-react';
import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, Button, statusTone } from '@/components/ui/core';
import { Modal, ConfirmDialog } from '@/components/ui/modal';
import { Select, Field, Input } from '@/components/ui/core';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { formatDate } from '@/lib/utils';

export function AdmissionsPage() {
  const toast = useToast();
  const [approveTarget, setApproveTarget] = useState<any | null>(null);
  const [roomId, setRoomId] = useState('');
  const [bedId, setBedId] = useState('');
  const [rooms, setRooms] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [monthlyRent, setMonthlyRent] = useState('');
  const [securityDeposit, setSecurityDeposit] = useState('');
  const [busy, setBusy] = useState(false);

  const openApprove = async (row: any) => {
    setApproveTarget(row);
    setRoomId(''); setBedId(''); setMonthlyRent(''); setSecurityDeposit('');
    try {
      const data = await api.get<{ items: any[] }>(`/rooms?status=available&limit=100${row.branch ? `&branch=${typeof row.branch === 'string' ? row.branch : row.branch._id}` : ''}`);
      setRooms(data.items ?? []);
    } catch { setRooms([]); }
  };

  const pickRoom = async (id: string) => {
    setRoomId(id);
    setBedId('');
    try {
      const data = await api.get<{ items: any[] }>(`/beds?room=${id}&status=available&limit=100`);
      setBeds(data.items ?? []);
      const room = rooms.find((r) => r._id === id);
      if (room?.monthlyRent !== undefined) setMonthlyRent(String(room.monthlyRent));
    } catch { setBeds([]); }
  };

  const submitApprove = async () => {
    if (!approveTarget) return;
    setBusy(true);
    try {
      await api.post(`/admissions/${approveTarget._id}/approve`, {
        roomId: roomId || undefined,
        bedId: bedId || undefined,
        monthlyRent: monthlyRent ? Number(monthlyRent) : undefined,
        securityDeposit: securityDeposit ? Number(securityDeposit) : undefined,
        admissionFeePaid: true,
      });
      toast('success', 'Admission approved — student profile and (if room/bed given) allocation created');
      setApproveTarget(null);
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Approval failed');
    } finally {
      setBusy(false);
    }
  };

  const review = async (row: any, reload: () => void) => {
    try {
      await api.patch(`/admissions/${row._id}/review`, {});
      toast('success', 'Review complete');
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Review failed');
    }
  };

  const fields: FieldDef[] = [
    { name: 'branch', label: 'Branch', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'Applicant name', required: true },
    { name: 'gender', label: 'Gender', type: 'select', required: true, options: [{ label: 'Boys', value: 'male' }, { label: 'Girls', value: 'female' }] },
    { name: 'phone', label: 'Phone', required: true, type: 'tel' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'dateOfBirth', label: 'Date of Birth', type: 'date' },
    { name: 'address', label: 'Address', required: true, colSpan: 2 },
    { name: 'admissionFee', label: 'Admission fee (৳)', type: 'number', min: 0 },
    { name: 'notes', label: 'Notes', type: 'textarea', colSpan: 2 },
  ];

  const columns: ColumnDef<any>[] = [
    { key: 'applicationId', header: 'Application ID', render: (r) => <span className="font-mono text-[12px] font-bold text-brand-700 dark:text-brand-400">{r.applicationId ?? r._id.slice(-6)}</span> },
    { key: 'name', header: 'Name', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] text-slate-400">{r.phone}</p></div>) },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? r.branch ?? '—', className: 'hidden lg:table-cell' },
    { key: 'createdAt', header: 'Application', render: (r) => <span className="text-[12px]">{formatDate(r.createdAt)}</span>, className: 'hidden md:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <>
      <CrudPage
        title="Admissions"
        subtitle="Student application → Review → Approval → automatic student profile and room allocation"
        endpoint="admissions"
        columns={columns}
        fields={fields}
        searchPlaceholder="Name or phone…"
        canEdit={false} canDelete={false}
        createLabel="New admission application"
        rowActions={(row, reload) => row.status === 'approved' ? null : (
          <>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-sky-600" title="Reviewed" onClick={() => review(row, reload)}><ClipboardCheck size={15} /></Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-emerald-600" title="Approve" onClick={() => openApprove(row)}><CheckCircle2 size={15} /></Button>
          </>
        )}
      />

      <Modal
        open={!!approveTarget}
        onClose={() => setApproveTarget(null)}
        title={`Admissions Approve — ${approveTarget?.name ?? ''}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setApproveTarget(null)}>Cancel</Button>
            <Button loading={busy} onClick={submitApprove}>Approve</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Room (optional)">
            <Select value={roomId} onChange={(e) => pickRoom(e.target.value)}>
              <option value="">— Don’t assign a room —</option>
              {rooms.map((r) => <option key={r._id} value={r._id}>{r.roomNumber} ({r.category}, max {r.capacity}) — Vacant {r.bedsAvailable ?? '?'}</option>)}
            </Select>
          </Field>
          <Field label="Bed (after picking a room)">
            <Select value={bedId} onChange={(e) => setBedId(e.target.value)} disabled={!roomId}>
              <option value="">— Bed —</option>
              {beds.map((b) => <option key={b._id} value={b._id}>Beds {b.bedNumber}</option>)}
            </Select>
          </Field>
          <Field label="Monthly rent (৳)"><Input type="number" min={0} value={monthlyRent} onChange={(e) => setMonthlyRent(e.target.value)} /></Field>
          <Field label="Security deposit (৳)"><Input type="number" min={0} value={securityDeposit} onChange={(e) => setSecurityDeposit(e.target.value)} /></Field>
        </div>
        <p className="mt-3 text-[11px] text-slate-400">A student profile is created on approval; given room/beds are marked occupied.</p>
      </Modal>
    </>
  );
}
