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
    if (!form.studentId || !form.roomId || !form.bedId) { toast('error', 'শিক্ষার্থী, রুম ও বেড নির্বাচন করুন'); return; }
    setBusy(true);
    try {
      await api.post('/allocations/check-in', {
        studentId: form.studentId, roomId: form.roomId, bedId: form.bedId,
        monthlyRent: form.monthlyRent ? Number(form.monthlyRent) : undefined,
        securityDeposit: form.securityDeposit ? Number(form.securityDeposit) : undefined,
      });
      toast('success', 'চেক-ইন সম্পন্ন — বেড দখলকৃত চিহ্নিত হয়েছে');
      setCheckInOpen(false);
      window.location.reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'চেক-ইন ব্যর্থ');
    } finally { setBusy(false); }
  };

  const checkOut = async (row: any, reload: () => void) => {
    setBusy(true);
    try {
      await api.post('/allocations/check-out', { allocationId: row._id });
      toast('success', 'চেক-আউট সম্পন্ন — বেড খালি হয়েছে');
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'চেক-আউট ব্যর্থ');
    } finally { setBusy(false); }
  };

  const columns: ColumnDef<any>[] = [
    { key: 'student', header: 'শিক্ষার্থী', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.student?.name ?? '—'}</p><p className="text-[11px] font-mono text-slate-400">{r.student?.studentId}</p></div>) },
    { key: 'room', header: 'রুম / বেড', render: (r) => <span className="text-[13px]">{r.room?.roomNumber ?? '—'} · বেড {r.bed?.bedNumber ?? '—'}</span> },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? '—', className: 'hidden lg:table-cell' },
    { key: 'monthlyRent', header: 'ভাড়া', render: (r) => <span className="tabular-nums">{formatBDT(r.monthlyRent)}</span>, className: 'hidden md:table-cell' },
    { key: 'checkInDate', header: 'চেক-ইন', render: (r) => <span className="text-[12px]">{formatDate(r.checkInDate)}</span>, className: 'hidden xl:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <>
      <CrudPage
        title="রুম বরাদ্দ"
        subtitle="শিক্ষার্থী → রুম → বেড বরাদ্দ, স্থানান্তর ও চেক-আউট"
        endpoint="allocations"
        readOnly
        columns={columns}
        fields={[]}
        searchPlaceholder="শিক্ষার্থী নাম বা আইডি…"
        headerActions={<Button onClick={openCheckIn}><BedDouble size={16} /> নতুন চেক-ইন</Button>}
        rowActions={(row, reload) => row.status === 'active' ? (
          <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30" onClick={() => checkOut(row, reload)}>
            <LogOut size={14} /> চেক-আউট
          </Button>
        ) : null}
      />

      <Modal open={checkInOpen} onClose={() => setCheckInOpen(false)} title="নতুন চেক-ইন / বরাদ্দ"
        footer={<><Button variant="outline" onClick={() => setCheckInOpen(false)}>বাতিল</Button><Button loading={busy} onClick={submitCheckIn}>চেক-ইন করুন</Button></>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="শিক্ষার্থী" required>
            <Select value={form.studentId} onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}>
              <option value="">— নির্বাচন করুন —</option>
              {students.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.studentId})</option>)}
            </Select>
          </Field>
          <Field label="রুম" required>
            <Select value={form.roomId} onChange={(e) => pickRoom(e.target.value)}>
              <option value="">— নির্বাচন করুন —</option>
              {rooms.map((r) => <option key={r._id} value={r._id}>{r.roomNumber} · খালি {r.bedsAvailable ?? '?'} বেড</option>)}
            </Select>
          </Field>
          <Field label="বেড" required>
            <Select value={form.bedId} onChange={(e) => setForm((f) => ({ ...f, bedId: e.target.value }))} disabled={!form.roomId}>
              <option value="">— বেড चुनুন —</option>
              {beds.map((b) => <option key={b._id} value={b._id}>বেড {b.bedNumber}</option>)}
            </Select>
          </Field>
          <Field label="মাসিক ভাড়া (৳)"><Input type="number" min={0} value={form.monthlyRent} onChange={(e) => setForm((f) => ({ ...f, monthlyRent: e.target.value }))} /></Field>
          <Field label="নিরাপত্তা জামানত (৳)"><Input type="number" min={0} value={form.securityDeposit} onChange={(e) => setForm((f) => ({ ...f, securityDeposit: e.target.value }))} /></Field>
        </div>
      </Modal>
    </>
  );
}
