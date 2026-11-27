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
  { key: 'present', label: 'উপস্থিত', active: 'bg-emerald-600 text-white border-emerald-600' },
  { key: 'late', label: 'দেরি', active: 'bg-amber-500 text-white border-amber-500' },
  { key: 'absent', label: 'অনুপস্থিত', active: 'bg-rose-600 text-white border-rose-600' },
  { key: 'leave', label: 'ছুটি', active: 'bg-violet-600 text-white border-violet-600' },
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
      toast('error', err instanceof ApiRequestError ? err.message : 'তথ্য আনা যায়নি');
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
      toast('success', `উপস্থিতি সংরক্ষিত হয়েছে (${students.length} জন)`);
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'সংরক্ষণ ব্যর্থ');
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><CalendarCheck2 size={20} className="text-brand-600" /> উপস্থিতি</h1>
          <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">তারিখ ও শাখা নির্বাচন করে দ্রুত উপস্থিতি নিন</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 w-40" />
          <Select value={selBranch} onChange={(e) => setSelBranch(e.target.value)} className="h-9 w-48">
            <option value="">— শাখা —</option>
            {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </Select>
          <Button onClick={save} loading={saving} disabled={students.length === 0}><Save size={16} /> সংরক্ষণ</Button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="flex flex-wrap gap-2">
        {MARKS.map((m) => <Badge key={m.key} tone={m.key === 'present' ? 'green' : m.key === 'absent' ? 'red' : m.key === 'late' ? 'amber' : 'violet'}>{m.label}: {summary[m.key] ?? 0}</Badge>)}
        <Badge tone="slate">মোট: {students.length}</Badge>
      </div>

      <Card>
        {loading ? <LoadingBlock /> : students.length === 0 ? (
          <EmptyState icon={<Users size={40} strokeWidth={1.2} />} title="এই শাখায় কোনো সক্রিয় শিক্ষার্থী নেই" hint="শাখা পরিবর্তন করুন অথবা শিক্ষার্থী যোগ করুন।" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2.5">আইডি</th><th className="px-4 py-2.5">নাম</th><th className="px-4 py-2.5 text-right">উপস্থিতি</th>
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
