'use client';

import { useCallback, useEffect, useState } from 'react';
import { UtensilsCrossed, Save } from 'lucide-react';
import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge, Button, Card, Input, Select, LoadingBlock, EmptyState } from '@/components/ui/core';
import { api, ApiRequestError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/toast';
import { cn, formatBDT } from '@/lib/utils';

type Tab = 'plans' | 'menus' | 'records' | 'report';

export function MealsPage() {
  const [tab, setTab] = useState<Tab>('plans');
  const tabs: { id: Tab; label: string }[] = [
    { id: 'plans', label: 'Meal Plans' },
    { id: 'menus', label: 'Menu' },
    { id: 'records', label: 'Meal record' },
    { id: 'report', label: 'Monthly Report' },
  ];
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><UtensilsCrossed size={20} className="text-brand-600" /> Meal Management</h1>
        <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">Meal plans, daily menus, consumption records and monthly accounting</p>
      </div>
      <div className="no-print flex flex-wrap gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-1 w-fit">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={cn('h-8 rounded-lg px-4 text-[12px] font-bold transition-colors', tab === t.id ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-100')}>{t.label}</button>
        ))}
      </div>
      {tab === 'plans' && <PlansTab />}
      {tab === 'menus' && <MenusTab />}
      {tab === 'records' && <RecordsTab />}
      {tab === 'report' && <ReportTab />}
    </div>
  );
}

function PlansTab() {
  const fields: FieldDef[] = [
    { name: 'branch', label: 'Branch', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'Plan name', required: true, placeholder: 'Standard meal plan' },
    { name: 'meals', label: 'Meals (comma separated)', required: true, placeholder: 'breakfast,lunch,dinner', hint: 'breakfast, lunch, dinner — included' },
    { name: 'price', label: 'Monthly price (৳)', type: 'number', required: true, min: 0 },
    { name: 'status', label: 'Status', type: 'select', options: [{ label: 'Active', value: 'active' }, { label: 'Inactive', value: 'inactive' }] },
  ];
  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Plan', render: (r) => <span className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</span> },
    { key: 'meals', header: 'Meals', render: (r) => (r.meals ?? []).join(', ') },
    { key: 'price', header: 'Price', render: (r) => <span className="tabular-nums font-semibold">{formatBDT(r.price)}</span> },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? 'All', className: 'hidden lg:table-cell' },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={r.status === 'active' ? 'green' : 'slate'}>{r.status}</Badge> },
  ];
  return (
    <CrudPage
      title="Meal Plans" endpoint="meals/plans" columns={columns} fields={fields}
      searchPlaceholder="Plan name…" createLabel="New plan"
      transformPayload={(v) => ({ ...v, meals: String(v.meals ?? '').split(',').map((x) => x.trim()).filter(Boolean), price: Number(v.price) })}
    />
  );
}

function MenusTab() {
  const toast = useToast();
  const { branch } = useAuth();
  const [menus, setMenus] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ date: new Date().toISOString().slice(0, 10), breakfast: '', lunch: '', dinner: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<any>(`/meals/menus?limit=60${branch ? `&branch=${branch}` : ''}`);
      setMenus(data.items ?? (Array.isArray(data) ? data : []));
    } catch { setMenus([]); } finally { setLoading(false); }
  }, [branch]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setBusy(true);
    try {
      await api.post('/meals/menus', { date: form.date, breakfast: form.breakfast || undefined, lunch: form.lunch || undefined, dinner: form.dinner || undefined });
      toast('success', 'Menu saved');
      setForm({ ...form, breakfast: '', lunch: '', dinner: '' });
      load();
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'Failed to save'); } finally { setBusy(false); }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-2 p-5 space-y-3 h-fit">
        <h2 className="text-[14px] font-bold text-slate-800 dark:text-slate-100">Add/update menu</h2>
        <Input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
        <Input placeholder="Breakfast" value={form.breakfast} onChange={(e) => setForm((f) => ({ ...f, breakfast: e.target.value }))} />
        <Input placeholder="Lunch" value={form.lunch} onChange={(e) => setForm((f) => ({ ...f, lunch: e.target.value }))} />
        <Input placeholder="Dinner" value={form.dinner} onChange={(e) => setForm((f) => ({ ...f, dinner: e.target.value }))} />
        <Button loading={busy} onClick={save} className="w-full"><Save size={15} /> Save</Button>
      </Card>
      <Card className="lg:col-span-3">
        <div className="border-b border-slate-100 dark:border-slate-700/60 px-5 py-3.5"><h2 className="text-[14px] font-bold text-slate-800 dark:text-slate-100">Recent menus</h2></div>
        {loading ? <LoadingBlock /> : menus.length === 0 ? <EmptyState title="No menus" /> : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
            {menus.map((m) => (
              <div key={m._id} className="px-5 py-3 text-[13px]">
                <p className="font-bold text-brand-700 dark:text-brand-400 font-mono text-[12px]">{m.date}</p>
                <p className="mt-1 text-slate-600 dark:text-slate-300"><b>Breakfast:</b> {m.breakfast || '—'} · <b>Lunch:</b> {m.lunch || '—'} · <b>Dinner:</b> {m.dinner || '—'}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function RecordsTab() {
  const toast = useToast();
  const { branch, branches } = useAuth();
  const [selBranch, setSelBranch] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner'>('lunch');
  const [students, setStudents] = useState<any[]>([]);
  const [taken, setTaken] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setSelBranch(branch || branches[0]?._id || ''); }, [branch, branches]);

  const load = useCallback(async () => {
    if (!selBranch) return;
    setLoading(true);
    try {
      const data = await api.get<{ items: any[] }>(`/students?status=active&limit=300&branch=${selBranch}`);
      const rows = data.items ?? [];
      setStudents(rows);
      setTaken(Object.fromEntries(rows.map((s) => [s._id, true])));
    } catch { setStudents([]); } finally { setLoading(false); }
  }, [selBranch]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      await api.post('/meals/records', {
        date,
        branch: selBranch,
        records: students.map((s) => ({ student: s._id, mealType, taken: !!taken[s._id] })),
      });
      toast('success', 'Meal record saved');
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'Failed to save'); } finally { setSaving(false); }
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-slate-700/60 px-4 py-3">
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 w-40" />
        <Select value={selBranch} onChange={(e) => setSelBranch(e.target.value)} className="h-9 w-48">{branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</Select>
        <Select value={mealType} onChange={(e) => setMealType(e.target.value as any)} className="h-9 w-36">
          <option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option>
        </Select>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-[12px] text-slate-400">Taking meals: {Object.values(taken).filter(Boolean).length}/{students.length}</span>
          <Button onClick={save} loading={saving} disabled={students.length === 0}><Save size={15} /> Save</Button>
        </div>
      </div>
      {loading ? <LoadingBlock /> : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 p-4">
          {students.map((s) => (
            <button
              key={s._id}
              onClick={() => setTaken((t) => ({ ...t, [s._id]: !t[s._id] }))}
              className={cn(
                'rounded-xl border px-3 py-2.5 text-left text-[12px] transition-all',
                taken[s._id] ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/30 text-brand-800 dark:text-brand-200 ring-1 ring-brand-500' : 'border-slate-200 dark:border-slate-700 text-slate-500',
              )}
            >
              <span className="block font-bold truncate">{s.name}</span>
              <span className="font-mono text-[10px] opacity-70">{s.studentId}</span>
            </button>
          ))}
          {students.length === 0 && <p className="col-span-full py-6 text-center text-sm text-slate-400">No students.</p>}
        </div>
      )}
    </Card>
  );
}

function ReportTab() {
  const { branch, branches } = useAuth();
  const [selBranch, setSelBranch] = useState('');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<any>(`/meals/report?month=${month}${selBranch ? `&branch=${selBranch}` : ''}`);
      setRows(data.rows ?? data.items ?? (Array.isArray(data) ? data : []));
    } catch { setRows([]); } finally { setLoading(false); }
  }, [month, selBranch]);
  useEffect(() => { load(); }, [load]);

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-slate-700/60 px-4 py-3">
        <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 w-40" />
        <Select value={selBranch} onChange={(e) => setSelBranch(e.target.value)} className="h-9 w-48">
          <option value="">All branches</option>
          {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
        </Select>
      </div>
      {loading ? <LoadingBlock /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-[11px] uppercase tracking-wider text-slate-400"><th className="px-4 py-2.5">Students</th><th className="px-4 py-2.5">Breakfast</th><th className="px-4 py-2.5">Lunch</th><th className="px-4 py-2.5">Dinner</th><th className="px-4 py-2.5">Total</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {rows.map((r, i) => (
                <tr key={r._id ?? i}>
                  <td className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-200">{r.student?.name ?? r.name ?? r._id}</td>
                  <td className="px-4 py-2.5 tabular-nums">{r.breakfast ?? 0}</td>
                  <td className="px-4 py-2.5 tabular-nums">{r.lunch ?? 0}</td>
                  <td className="px-4 py-2.5 tabular-nums">{r.dinner ?? 0}</td>
                  <td className="px-4 py-2.5 tabular-nums font-bold">{r.total ?? 0}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-400">No meal records this month.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
