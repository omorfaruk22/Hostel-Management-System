'use client';

import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck2, Save, Users } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/toast';
import { Badge, Button, Card, Input, Select, LoadingBlock, EmptyState } from '@/components/ui/core';
import { cn } from '@/lib/utils';

type Mark = 'present' | 'absent' | 'late' | 'leave';
const MARKS: { key: Mark; label: string; active: string }[] = [
  { key: 'present', label: 'Present', active: 'bg-emerald-600 text-white border-emerald-600' },
  { key: 'late', label: 'Late', active: 'bg-amber-500 text-white border-amber-500' },
  { key: 'absent', label: 'Absent', active: 'bg-rose-600 text-white border-rose-600' },
  { key: 'leave', label: 'Leave', active: 'bg-violet-600 text-white border-violet-600' },
];

export function AttendancePage() {
  const toast = useToast();
  const { branch, branches } = useAuth();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selBranch, setSelBranch] = useState('');
  const [students, setStudents] = useState<any[]>([]);
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setSelBranch(branch || branches[0]?._id || ''); }, [branch, branches]);

  const load = useCallback(async () => {
    if (!selBranch) { setStudents([]); setLoading(false); return; }
    setLoading(true);
    try {
      const [s, a] = await Promise.all([
        api.get<{ items: any[] }>(`/students?status=active&limit=200&branch=${selBranch}`),
        api.get<any>(`/attendance?date=${date}&branch=${selBranch}&personType=student&limit=500`).catch(() => null),
      ]);
      const people = s.items ?? [];
      setStudents(people);
      const existing: Record<string, Mark> = {};
      const rows: any[] = a?.items ?? (Array.isArray(a) ? a : []);
      for (const row of rows) {
        const person = row.person?._id ?? row.person;
        if (person) existing[String(person)] = row.status;
      }
      setMarks(Object.fromEntries(people.map((p) => [p._id, existing[p._id] ?? 'present'])));
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Could not load data');
    } finally { setLoading(false); }
  }, [date, selBranch, toast]);

  useEffect(() => { load(); }, [load]);

  const summary = Object.values(marks).reduce((acc: Record<string, number>, m) => { acc[m] = (acc[m] ?? 0) + 1; return acc; }, {});

  const save = async () => {
    if (!selBranch) return;
    setSaving(true);
    try {
      await api.post('/attendance/bulk', {
        branch: selBranch,
        personType: 'student',
        date,
        records: students.map((s) => ({ person: s._id, status: marks[s._id] ?? 'present' })),
      });
      toast('success', `Attendance saved (${students.length} students)`);
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Failed to save');
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><CalendarCheck2 size={20} className="text-brand-600" /> Attendance</h1>
          <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">Pick date and branch, take attendance quickly</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 w-40" />
          <Select value={selBranch} onChange={(e) => setSelBranch(e.target.value)} className="h-9 w-48">
            <option value="">— Branch —</option>
            {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </Select>
          <Button onClick={save} loading={saving} disabled={students.length === 0}><Save size={16} /> Save</Button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="flex flex-wrap gap-2">
        {MARKS.map((m) => <Badge key={m.key} tone={m.key === 'present' ? 'green' : m.key === 'absent' ? 'red' : m.key === 'late' ? 'amber' : 'violet'}>{m.label}: {summary[m.key] ?? 0}</Badge>)}
        <Badge tone="slate">Total: {students.length}</Badge>
      </div>

      <Card>
        {loading ? <LoadingBlock /> : students.length === 0 ? (
          <EmptyState icon={<Users size={40} strokeWidth={1.2} />} title="No active students in this branch" hint="Switch branch or add a student." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2.5">ID</th><th className="px-4 py-2.5">Name</th><th className="px-4 py-2.5 text-right">Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {students.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-2.5 font-mono text-[12px] text-slate-500">{s.studentId}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-800 dark:text-slate-100">{s.name}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex justify-end gap-1.5">
                        {MARKS.map((m) => (
                          <button
                            key={m.key}
                            onClick={() => setMarks((prev) => ({ ...prev, [s._id]: m.key }))}
                            className={cn(
                              'h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-bold text-slate-500 transition-all',
                              marks[s._id] === m.key && m.active,
                            )}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
