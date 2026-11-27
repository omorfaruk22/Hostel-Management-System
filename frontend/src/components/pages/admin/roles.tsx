'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck, Trash2, Plus, Save } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Badge, Button, Card, Input, LoadingBlock, EmptyState, Field, Textarea } from '@/components/ui/core';
import { Modal, ConfirmDialog } from '@/components/ui/modal';
import { cn } from '@/lib/utils';

interface Role { _id: string; name: string; slug: string; permissions: string[]; isSystem?: boolean; branchScoped?: boolean }

export function RolesPage() {
  const toast = useToast();
  const [roles, setRoles] = useState<Role[]>([]);
  const [allPerms, setAllPerms] = useState<string[]>([]);
  const [selected, setSelected] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newRole, setNewRole] = useState({ name: '', slug: '', description: '' });
  const [deleteTarget, setDeleteTarget] = useState<Role | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [r, p] = await Promise.all([
        api.get<Role[] | { items: Role[] }>('/roles'),
        api.get<string[]>('/roles/permissions'),
      ]);
      const list: Role[] = Array.isArray(r) ? r : ((r as { items?: Role[] }).items ?? []);
      setRoles(list);
      setAllPerms(Array.isArray(p) ? p : []);
      setSelected((cur) => cur ? list.find((x) => x._id === cur._id) ?? list[0] ?? null : list[0] ?? null);
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'ভূমিকা লোড ব্যর্থ');
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const togglePerm = (perm: string) => {
    setSelected((cur) => {
      if (!cur) return cur;
      const has = cur.permissions.includes(perm) || cur.permissions.includes('*');
      const next = has ? cur.permissions.filter((p) => p !== perm && p !== '*') : [...cur.permissions, perm];
      return { ...cur, permissions: next };
    });
  };

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await api.patch(`/roles/${selected._id}`, { name: selected.name, permissions: selected.permissions });
      toast('success', 'ভূমিকার অনুমতি সংরক্ষিত হয়েছে');
      load();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'সংরক্ষণ ব্যর্থ');
    } finally { setSaving(false); }
  };

  const createRole = async () => {
    setSaving(true);
    try {
      await api.post('/roles', { ...newRole, permissions: [] });
      toast('success', 'নতুন ভূমিকা তৈরি হয়েছে');
      setCreateOpen(false);
      setNewRole({ name: '', slug: '', description: '' });
      load();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'তৈরি ব্যর্থ');
    } finally { setSaving(false); }
  };

  const removeRole = async () => {
    if (!deleteTarget) return;
    try {
      await api.del(`/roles/${deleteTarget._id}`);
      toast('success', 'ভূমিকা মুছে ফেলা হয়েছে');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'মুছতে ব্যর্থ');
    }
  };

  if (loading) return <LoadingBlock />;

  const grouped = allPerms.reduce<Record<string, string[]>>((acc, perm) => {
    const [mod] = perm.split('.');
    (acc[mod] = acc[mod] ?? []).push(perm);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><ShieldCheck size={20} className="text-brand-600" /> ভূমিকা ও অনুমতি</h1>
          <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">RBAC — প্রতিটি অনুমতি ব্যাকএন্ডে কড়াকড়িভাবে প্রয়োগ হয়</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}><Plus size={16} /> নতুন ভূমিকা</Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Role list */}
        <Card className="lg:col-span-4 h-fit">
          <div className="border-b border-slate-100 dark:border-slate-700/60 px-4 py-3 text-[12px] font-bold uppercase tracking-wider text-slate-400">ভূমিকাসমূহ ({roles.length})</div>
          <div className="p-2 max-h-[70vh] overflow-y-auto">
            {roles.map((role) => (
              <button
                key={role._id}
                onClick={() => setSelected(role)}
                className={cn('flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors', selected?._id === role._id ? 'bg-brand-50 dark:bg-brand-900/30 ring-1 ring-inset ring-brand-200 dark:ring-brand-700' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60')}
              >
                <span>
                  <span className="block text-[13px] font-bold text-slate-800 dark:text-slate-100">{role.name}</span>
                  <span className="block font-mono text-[10px] text-slate-400">{role.slug} · {role.permissions.includes('*') ? 'সব অনুমতি' : `${role.permissions.length} টি অনুমতি`}</span>
                </span>
                <span className="flex items-center gap-1">
                  {role.isSystem && <Badge tone="slate">সিস্টেম</Badge>}
                  {!role.isSystem && (
                    <span onClick={(e) => { e.stopPropagation(); setDeleteTarget(role); }} className="rounded-md p-1.5 text-slate-300 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"><Trash2 size={14} /></span>
                  )}
                </span>
              </button>
            ))}
            {roles.length === 0 && <EmptyState title="কোনো ভূমিকা নেই" />}
          </div>
        </Card>

        {/* Permission editor */}
        <Card className="lg:col-span-8">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-700/60 px-5 py-3.5">
                <div>
                  <p className="text-[14px] font-bold text-slate-800 dark:text-slate-100">{selected.name}</p>
                  <p className="font-mono text-[11px] text-slate-400">{selected.slug}</p>
                </div>
                <Button size="sm" onClick={save} loading={saving} disabled={selected.isSystem && selected.slug === 'owner'}><Save size={15} /> সংরক্ষণ</Button>
              </div>
              <div className="max-h-[70vh] overflow-y-auto p-5 space-y-5">
                {selected.permissions.includes('*') && (
                  <p className="rounded-lg bg-violet-50 dark:bg-violet-950/40 px-3 py-2 text-[12px] font-semibold text-violet-700 dark:text-violet-300">মালিক (*) — সব অনুমতি স্বয়ংক্রিয়ভাবে রয়েছে</p>
                )}
                {Object.entries(grouped).sort().map(([mod, perms]) => (
                  <div key={mod}>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{mod}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {perms.map((perm) => {
                        const on = selected.permissions.includes('*') || selected.permissions.includes(perm);
                        return (
                          <button
                            key={perm}
                            onClick={() => togglePerm(perm)}
                            className={cn('rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition-all', on ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/30 text-brand-800 dark:text-brand-200 font-bold' : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:border-slate-300')}
                          >
                            {perm}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <EmptyState title="একটি ভূমিকা নির্বাচন করুন" />
          )}
        </Card>
      </div>

      {/* Create role modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="নতুন ভূমিকা"
        footer={<><Button variant="outline" onClick={() => setCreateOpen(false)}>বাতিল</Button><Button loading={saving} onClick={createRole}>তৈরি করুন</Button></>}>
        <div className="space-y-4">
          <Field label="ভূমিকার নাম" required><Input value={newRole.name} onChange={(e) => setNewRole((r) => ({ ...r, name: e.target.value }))} placeholder="যেমন: অ্যাকাউন্টস অ্যাসিস্ট্যান্ট" /></Field>
          <Field label="স্লাগ (ইংরেজি, ছোট হাতের)" required><Input value={newRole.slug} onChange={(e) => setNewRole((r) => ({ ...r, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') }))} placeholder="accounts-assistant" /></Field>
          <Field label="বিবরণ"><Textarea value={newRole.description} onChange={(e) => setNewRole((r) => ({ ...r, description: e.target.value }))} rows={2} /></Field>
          <p className="text-[11px] text-slate-400">তৈরির পর ডানপাশের গ্রিড থেকে অনুমতি চালু/বন্ধ করুন।</p>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={removeRole} danger title="ভূমিকা মুছুন" message={`"${deleteTarget?.name}" ভূমিকাটি স্থায়ীভাবে মুছে যাবে। এই ভূমিকার ব্যবহারকারীরা লগইন করতে পারবেন না।`} confirmLabel="মুছে ফেলুন" />
    </div>
  );
}
