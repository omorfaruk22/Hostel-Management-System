'use client';

import { useEffect, useState } from 'react';
import { LogOut, ArrowLeftRight, BedDouble } from 'lucide-react';
import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, Button, statusTone, Select, Field, Input } from '@/components/ui/core';
import { Modal } from '@/components/ui/modal';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { formatDate, formatBDT } from '@/lib/utils';

export function AllocationsPage() {
  const toast = useToast();
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [transferTarget, setTransferTarget] = useState<any | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [form, setForm] = useState({ studentId: '', roomId: '', bedId: '', monthlyRent: '', securityDeposit: '' });
  const [busy, setBusy] = useState(false);

  const openCheckIn = async () => {
    setCheckInOpen(true);
    setForm({ studentId: '', roomId: '', bedId: '', monthlyRent: '', securityDeposit: '' });
    try {
      const [s, r] = await Promise.all([
        api.get<{ items: any[] }>('/students?status=active&limit=100'),
        api.get<{ items: any[] }>('/rooms?status=available&limit=100'),
      ]);
      setStudents(s.items ?? []);
      setRooms(r.items ?? []);
    } catch { setStudents([]); setRooms([]); }
  };

  const pickRoom = async (roomId: string) => {
    setForm((f) => ({ ...f, roomId, bedId: '' }));
    try {
      const data = await api.get<{ items: any[] }>(`/beds?room=${roomId}&status=available&limit=100`);
      setBeds(data.items ?? []);
    } catch { setBeds([]); }
  };

  const submitCheckIn = async () => {
    if (!form.studentId || !form.roomId || !form.bedId) { toast('error', 'Select student, room and bed'); return; }
    setBusy(true);
    try {
      await api.post('/allocations/check-in', {
        studentId: form.studentId, roomId: form.roomId, bedId: form.bedId,
        monthlyRent: form.monthlyRent ? Number(form.monthlyRent) : undefined,
        securityDeposit: form.securityDeposit ? Number(form.securityDeposit) : undefined,
      });
      toast('success', 'Check-in complete — bed marked occupied');
      setCheckInOpen(false);
      window.location.reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Check-in failed');
    } finally { setBusy(false); }
  };

  const checkOut = async (row: any, reload: () => void) => {
    setBusy(true);
    try {
      await api.post('/allocations/check-out', { allocationId: row._id });
      toast('success', 'Check-out complete — bed is now vacant');
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Check-out failed');
    } finally { setBusy(false); }
  };

  const columns: ColumnDef<any>[] = [
    { key: 'student', header: 'Students', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.student?.name ?? '—'}</p><p className="text-[11px] font-mono text-slate-400">{r.student?.studentId}</p></div>) },
    { key: 'room', header: 'Room / Bed', render: (r) => <span className="text-[13px]">{r.room?.roomNumber ?? '—'} · Bed {r.bed?.bedNumber ?? '—'}</span> },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'monthlyRent', header: 'Rent', render: (r) => <span className="tabular-nums">{formatBDT(r.monthlyRent)}</span>, className: 'hidden md:table-cell' },
    { key: 'checkInDate', header: 'Check-in', render: (r) => <span className="text-[12px]">{formatDate(r.checkInDate)}</span>, className: 'hidden xl:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <>
      <CrudPage
        title="Room Allocation"
        subtitle="Student → room → bed allocation, transfer and check-out"
        endpoint="allocations"
        readOnly
        columns={columns}
        fields={[]}
        searchPlaceholder="Student name or ID…"
        headerActions={<Button onClick={openCheckIn}><BedDouble size={16} /> New check-in</Button>}
        rowActions={(row, reload) => row.status === 'active' ? (
          <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30" onClick={() => checkOut(row, reload)}>
            <LogOut size={14} /> Check-out
          </Button>
        ) : null}
      />

      <Modal open={checkInOpen} onClose={() => setCheckInOpen(false)} title="New check-in / allocation"
        footer={<><Button variant="outline" onClick={() => setCheckInOpen(false)}>Cancel</Button><Button loading={busy} onClick={submitCheckIn}>Check in</Button></>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Students" required>
            <Select value={form.studentId} onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}>
              <option value="">— Select —</option>
              {students.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.studentId})</option>)}
            </Select>
          </Field>
          <Field label="Rooms" required>
            <Select value={form.roomId} onChange={(e) => pickRoom(e.target.value)}>
              <option value="">— Select —</option>
              {rooms.map((r) => <option key={r._id} value={r._id}>{r.roomNumber} · Vacant {r.bedsAvailable ?? '?'} Beds</option>)}
            </Select>
          </Field>
          <Field label="Beds" required>
            <Select value={form.bedId} onChange={(e) => setForm((f) => ({ ...f, bedId: e.target.value }))} disabled={!form.roomId}>
              <option value="">— Select bed —</option>
              {beds.map((b) => <option key={b._id} value={b._id}>Beds {b.bedNumber}</option>)}
            </Select>
          </Field>
          <Field label="Monthly rent (৳)"><Input type="number" min={0} value={form.monthlyRent} onChange={(e) => setForm((f) => ({ ...f, monthlyRent: e.target.value }))} /></Field>
          <Field label="Security deposit (৳)"><Input type="number" min={0} value={form.securityDeposit} onChange={(e) => setForm((f) => ({ ...f, securityDeposit: e.target.value }))} /></Field>
        </div>
      </Modal>
    </>
  );
}
