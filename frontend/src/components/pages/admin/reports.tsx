'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, Printer, Search } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/toast';
import { Button, Card, Input, Select, LoadingBlock, EmptyState } from '@/components/ui/core';
import { formatBDT, cn } from '@/lib/utils';

const REPORT_LABELS: Record<string, string> = {
  occupancy: 'বেড দখল রিপোর্ট', dues: 'বকেয়া রিপোর্ট', payments: 'পেমেন্ট রিপোর্ট',
  'income-expense': 'আয়-ব্যয় (মাসিক)', 'profit-loss': 'লাভ-ক্ষতি', attendance: 'উপস্থিতি',
  admissions: 'ভর্তি রিপোর্ট', students: 'শিক্ষার্থী রিপোর্ট', inventory: 'ইনভেন্টরি',
  expenses: 'ব্যয় রিপোর্ট', 'branch-comparison': 'শাখা তুলনা', leave: 'ছুটি রিপোর্ট',
  complaints: 'অভিযোগ রিপোর্ট', payroll: 'বেতন রিপোর্ট',
};

function isMoneyKey(key: string) {
  return /amount|income|expense|due|total|net|gross|sum|paid|salary|price|value|balance|profit/i.test(key) && !/count|rate|percent|days/i.test(key);
}

function Value({ value, k }: { value: any; k?: string }) {
  if (value === null || value === undefined || value === '') return <span className="text-slate-400">—</span>;
  if (typeof value === 'number') return <span className="tabular-nums">{k && isMoneyKey(k) ? formatBDT(value) : value.toLocaleString('en-IN')}</span>;
  if (typeof value === 'boolean') return <span>{value ? 'হ্যাঁ' : 'না'}</span>;
  if (value instanceof Date) return <span>{new Date(value).toLocaleDateString('bn-BD')}</span>;
  return <span>{String(value)}</span>;
}

function TableOfObjects({ rows }: { rows: Record<string, any>[] }) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-slate-400">কোনো সারি নেই।</p>;
  const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r)))).filter((k) => k !== '_id');
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400">
            {keys.map((k) => <th key={k} className="px-3 py-2 font-semibold">{k}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
          {rows.map((row, i) => (
            <tr key={i} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
              {keys.map((k) => {
                const v = row[k];
                const primitive = v === null || v === undefined || ['string', 'number', 'boolean'].includes(typeof v);
                return <td key={k} className="px-3 py-2 align-top text-slate-700 dark:text-slate-200">{primitive ? <Value value={v} k={k} /> : <Value value={JSON.stringify(v)} />}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ResultView({ data, depth = 0 }: { data: any; depth?: number }) {
  if (data === null || data === undefined) return <EmptyState title="ফলাফল খালি" />;
  if (Array.isArray(data)) {
    if (data.every((x) => ['string', 'number'].includes(typeof x))) return <p className="text-sm text-slate-600 dark:text-slate-300">{data.join(', ')}</p>;
    return <TableOfObjects rows={data} />;
  }
  if (typeof data === 'object') {
    const entries = Object.entries(data);
    const scalar = entries.filter(([, v]) => v === null || ['string', 'number', 'boolean'].includes(typeof v));
    const structured = entries.filter(([, v]) => v !== null && typeof v === 'object');
    return (
      <div className={cn('space-y-4', depth > 0 && 'pl-3 border-l border-slate-100 dark:border-slate-700')}>
        {scalar.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {scalar.map(([k, v]) => (
              <div key={k} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 px-4 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{k}</p>
                <p className="mt-0.5 text-[15px] font-extrabold text-slate-800 dark:text-slate-100"><Value value={v} k={k} /></p>
              </div>
            ))}
          </div>
        )}
        {structured.map(([k, v]) => (
          <div key={k}>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-700 dark:text-brand-400">{k}</p>
            {Array.isArray(v) ? <TableOfObjects rows={v as any[]} /> : <ResultView data={v} depth={depth + 1} />}
          </div>
        ))}
      </div>
    );
  }
  return <Value value={data} />;
}

function toCSV(data: any): string {
  const lines: string[] = [];
  const walk = (prefix: string, node: any) => {
    if (node === null || node === undefined) return;
    if (Array.isArray(node)) {
      if (node.length && typeof node[0] === 'object' && node[0] !== null) {
        const keys = Array.from(new Set(node.flatMap((r: any) => Object.keys(r))));
        lines.push([prefix, ...keys].join(','));
        for (const row of node) lines.push(['', ...keys.map((k) => JSON.stringify(row?.[k] ?? ''))].join(','));
      } else lines.push([prefix, node.join(' | ')].join(','));
      return;
    }
    if (typeof node === 'object') { for (const [k, v] of Object.entries(node)) walk(k, v); return; }
    lines.push([prefix, JSON.stringify(node)].join(','));
  };
  walk('report', data);
  return lines.join('\n');
}

export function ReportsPage() {
  const toast = useToast();
  const { branch, branches } = useAuth();
  const [types, setTypes] = useState<string[]>(Object.keys(REPORT_LABELS));
  const [type, setType] = useState('occupancy');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [selBranch, setSelBranch] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get<string[]>('/reports/types').then((t) => { if (Array.isArray(t) && t.length) setTypes(t); }).catch(() => {});
  }, []);
  useEffect(() => { setSelBranch(branch || ''); }, [branch]);

  const run = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ ...(selBranch ? { branch: selBranch } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}), ...(month ? { month } : {}) });
      const res = await api.get(`/reports/${type}?${qs.toString()}`);
      setData(res);
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'রিপোর্ট চালাতে ব্যর্থ হয়েছে');
      setData(null);
    } finally { setLoading(false); }
  }, [type, from, to, month, selBranch, toast]);

  const downloadCSV = () => {
    if (!data) return;
    const blob = new Blob(['﻿' + toCSV(data)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><BarChart3 size={20} className="text-brand-600" /> রিপোর্টসমূহ</h1>
          <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">১৪ ধরনের রিয়েল রিপোর্ট — প্রিন্ট করে PDF হিসেবে সেভ করুন, CSV দিয়ে Excel-এ খুলুন</p>
        </div>
        {data && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={downloadCSV}><Download size={15} /> CSV (Excel)</Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}><Printer size={15} /> প্রিন্ট / PDF</Button>
          </div>
        )}
      </div>

      {/* Controls */}
      <Card className="no-print p-4">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          <div className="col-span-2">
            <label className="mb-1 block text-[11px] font-bold text-slate-400">রিপোর্টের ধরন</label>
            <Select value={type} onChange={(e) => setType(e.target.value)} className="h-9">
              {types.map((t) => <option key={t} value={t}>{REPORT_LABELS[t] ?? t}</option>)}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-400">যেখান থেকে</label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-400">যে পর্যন্ত</label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-400">মাস</label>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-400">শাখা</label>
            <Select value={selBranch} onChange={(e) => setSelBranch(e.target.value)} className="h-9">
              <option value="">সব শাখা</option>
              {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </Select>
          </div>
        </div>
        <Button className="mt-3" onClick={run} loading={loading}><Search size={15} /> রিপোর্ট চালান</Button>
      </Card>

      {/* Result */}
      <Card className="p-5">
        <div className="mb-4 hidden print:block">
          <h1 className="text-lg font-black">{REPORT_LABELS[type] ?? type}</h1>
          <p className="text-xs text-slate-500">ছাপানোর তারিখ: {new Date().toLocaleString('bn-BD')}</p>
        </div>
        {loading ? <LoadingBlock label="রিপোর্ট তৈরি হচ্ছে…" /> : data ? <ResultView data={data} /> : <EmptyState title="রিপোর্ট চালান" hint="ধরন ও সময়সীমা বেছে নিয়ে ‘রিপোর্ট চালান’ চাপুন।" />}
      </Card>
    </div>
  );
}
