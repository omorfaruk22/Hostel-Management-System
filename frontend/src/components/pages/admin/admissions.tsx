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
      toast('success', 'ভর্তি অনুমোদিত হয়েছে — শিক্ষার্থী প্রোফাইল ও (রুম/বেড দেওয়া থাকলে) বরাদ্দ তৈরি হয়েছে');
      setApproveTarget(null);
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'অনুমোদন ব্যর্থ হয়েছে');
    } finally {
      setBusy(false);
    }
  };

  const review = async (row: any, reload: () => void) => {
    try {
      await api.patch(`/admissions/${row._id}/review`, {});
      toast('success', 'রিভিউ সম্পন্ন');
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'রিভিউ ব্যর্থ');
    }
  };

  const fields: FieldDef[] = [
    { name: 'branch', label: 'শাখা', type: 'select', required: true, optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'আবেদনকারীর নাম', required: true },
    { name: 'gender', label: 'লিঙ্গ', type: 'select', required: true, options: [{ label: 'ছেলে', value: 'male' }, { label: 'মেয়ে', value: 'female' }] },
    { name: 'phone', label: 'ফোন', required: true, type: 'tel' },
    { name: 'email', label: 'ইমেইল', type: 'email' },
    { name: 'dateOfBirth', label: 'জন্মতারিখ', type: 'date' },
    { name: 'address', label: 'ঠিকানা', required: true, colSpan: 2 },
    { name: 'admissionFee', label: 'ভর্তি ফি (৳)', type: 'number', min: 0 },
    { name: 'notes', label: 'নোট', type: 'textarea', colSpan: 2 },
  ];

  const columns: ColumnDef<any>[] = [
    { key: 'applicationId', header: 'আবেদন আইডি', render: (r) => <span className="font-mono text-[12px] font-bold text-brand-700 dark:text-brand-400">{r.applicationId ?? r._id.slice(-6)}</span> },
    { key: 'name', header: 'নাম', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] text-slate-400">{r.phone}</p></div>) },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? r.branch ?? '—', className: 'hidden lg:table-cell' },
    { key: 'createdAt', header: 'আবেদন', render: (r) => <span className="text-[12px]">{formatDate(r.createdAt)}</span>, className: 'hidden md:table-cell' },
    { key: 'status', header: 'স্ট্যাটাস', render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
  ];

  return (
    <>
      <CrudPage
        title="ভর্তি কার্যক্রম"
        subtitle="নতুন শিক্ষার্থী আবেদন → রিভিউ → অনুমোদন → স্বয়ংক্রিয় শিক্ষার্থী প্রোফাইল ও রুম বরাদ্দ"
        endpoint="admissions"
        columns={columns}
        fields={fields}
        searchPlaceholder="নাম বা ফোন…"
        canEdit={false} canDelete={false}
        createLabel="নতুন ভর্তি আবেদন"
        rowActions={(row, reload) => row.status === 'approved' ? null : (
          <>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-sky-600" title="রিভিউ করেছি" onClick={() => review(row, reload)}><ClipboardCheck size={15} /></Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-emerald-600" title="অনুমোদন" onClick={() => openApprove(row)}><CheckCircle2 size={15} /></Button>
          </>
        )}
      />

      <Modal
        open={!!approveTarget}
        onClose={() => setApproveTarget(null)}
        title={`ভর্তি অনুমোদন — ${approveTarget?.name ?? ''}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setApproveTarget(null)}>বাতিল</Button>
            <Button loading={busy} onClick={submitApprove}>অনুমোদন দিন</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="রুম (ঐচ্ছিক)">
            <Select value={roomId} onChange={(e) => pickRoom(e.target.value)}>
              <option value="">— রুম দেবেন না —</option>
              {rooms.map((r) => <option key={r._id} value={r._id}>{r.roomNumber} ({r.category}, {r.capacity} জন) — খালি {r.bedsAvailable ?? '?'}</option>)}
            </Select>
          </Field>
          <Field label="বেড (রুম বাছাই করলে)">
            <Select value={bedId} onChange={(e) => setBedId(e.target.value)} disabled={!roomId}>
              <option value="">— বেড —</option>
              {beds.map((b) => <option key={b._id} value={b._id}>বেড {b.bedNumber}</option>)}
            </Select>
          </Field>
          <Field label="মাসিক ভাড়া (৳)"><Input type="number" min={0} value={monthlyRent} onChange={(e) => setMonthlyRent(e.target.value)} /></Field>
          <Field label="নিরাপত্তা জামানত (৳)"><Input type="number" min={0} value={securityDeposit} onChange={(e) => setSecurityDeposit(e.target.value)} /></Field>
        </div>
        <p className="mt-3 text-[11px] text-slate-400">অনুমোদনের সাথে সাথে শিক্ষার্থী প্রোফাইল তৈরি হবে; রুম/বেড দিলে সেগুলো দখলকৃত চিহ্নিত হবে।</p>
      </Modal>
    </>
  );
}
