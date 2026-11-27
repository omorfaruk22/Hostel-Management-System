'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  GraduationCap, BedDouble, BadgeDollarSign, TrendingDown, FileWarning, Clock3, CalendarClock, Megaphone,
  Building2, UsersRound, DoorOpen, ArrowRight, Wallet, Activity,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { api, ApiRequestError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/toast';
import { Card, CardContent, Badge, LoadingBlock, EmptyState } from '@/components/ui/core';
import { formatBDT, formatNumber, formatDateTime, cn } from '@/lib/utils';

interface Summary {
  totals: {
    branches: number; students: number; staff: number; buildings: number; rooms: number;
    beds: number; occupiedBeds: number; availableBeds: number; occupancyRate: number;
  };
  finance: {
    monthlyIncome: number; monthlyExpenses: number; outstandingDues: number;
    unpaidInvoices: number; pendingPayments: number;
  };
  attendance: { date: string } & Record<string, number | string>;
  pendingLeaveRequests: number;
  pendingComplaints: number;
  recentAdmissions: any[];
  recentActivities: any[];
}

const statDefs = [
  { key: 'students', label: 'Total students', icon: GraduationCap, tone: 'from-teal-500 to-emerald-600', href: '/students' },
  { key: 'occupancy', label: 'Bed occupancy rate', icon: BedDouble, tone: 'from-amber-400 to-orange-500', href: '/allocations' },
  { key: 'income', label: 'Monthly income', icon: BadgeDollarSign, tone: 'from-emerald-500 to-green-600', href: '/accounting' },
  { key: 'dues', label: 'Outstanding (unpaid)', icon: FileWarning, tone: 'from-rose-500 to-red-600', href: '/invoices' },
] as const;

export function DashboardPage() {
  const { branch, user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = branch ? `?branch=${branch}` : '';
      const res = await api.get<Summary>(`/dashboard/summary${params}`);
      setData(res);
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [branch, toast]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingBlock label="Loading dashboard…" />;
  if (!data) return <EmptyState title="Failed to load dashboard" hint="Please try again." />;

  const { totals, finance } = data;
  const net = finance.monthlyIncome - finance.monthlyExpenses;
  const occupancyData = [
    { name: 'Occupied', value: totals.occupiedBeds, color: '#0f766e' },
    { name: 'Vacant', value: totals.availableBeds, color: '#d7f2f0' },
  ];
  const financeData = [
    { name: 'Income', amount: finance.monthlyIncome },
    { name: 'Expense', amount: finance.monthlyExpenses },
    { name: 'Net', amount: net },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-400">Everything at a glance</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-800 dark:text-slate-100">Welcome, {user?.name?.split(' ')[0]} 👋</h1>
          <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">Today’s real-time overview — no demo data, straight from the database.</p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-400">
          <Activity size={13} /> Last updated: just now
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statDefs.map((s) => {
          const Icon = s.icon;
          const value = s.key === 'students' ? formatNumber(totals.students)
            : s.key === 'occupancy' ? `${totals.occupancyRate}%`
            : s.key === 'income' ? formatBDT(finance.monthlyIncome)
            : formatBDT(finance.outstandingDues);
          const sub = s.key === 'students' ? `${formatNumber(totals.staff)} staff`
            : s.key === 'occupancy' ? `${totals.occupiedBeds}/${totals.beds} beds occupied`
            : s.key === 'income' ? `Expense ${formatBDT(finance.monthlyExpenses)}`
            : `${formatNumber(finance.unpaidInvoices)} items Unpaid Invoice`;
          return (
            <Link key={s.key} href={s.href} className="group">
              <Card className="relative overflow-hidden p-4 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-popover">
                <div className={cn('absolute -right-4 -top-4 h-24 w-24 rounded-full bg-gradient-to-br opacity-[0.12]', s.tone)} />
                <Icon size={20} className="text-slate-400" strokeWidth={1.8} />
                <p className="mt-2.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">{s.label}</p>
                <p className="mt-0.5 text-xl sm:text-2xl font-black tabular-nums tracking-tight text-slate-800 dark:text-slate-100">{value}</p>
                <p className="mt-1 text-[11px] font-medium text-slate-400">{sub}</p>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Secondary stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-center">
        {[
          { label: 'Branch', value: formatNumber(totals.branches), icon: Building2 },
          { label: 'Buildings', value: formatNumber(totals.buildings), icon: Building2 },
          { label: 'Rooms', value: formatNumber(totals.rooms), icon: DoorOpen },
          { label: 'Staff', value: formatNumber(totals.staff), icon: UsersRound },
        ].map((s) => (
          <Card key={s.label} className="px-3 py-3.5">
            <p className="text-[11px] font-semibold text-slate-400">{s.label}</p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-800 dark:text-slate-100">{s.value}</p>
          </Card>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 px-5 py-3.5">
            <h2 className="text-[14px] font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2"><Wallet size={16} className="text-brand-600" /> This month’s income vs expenses</h2>
            <Badge tone={net >= 0 ? 'green' : 'red'}>{net >= 0 ? 'Profit' : 'Loss'} {formatBDT(Math.abs(net))}</Badge>
          </div>
          <div className="h-56 px-3 py-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financeData} margin={{ left: 4, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} tickFormatter={(v: number) => `৳${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v: any) => [formatBDT(Number(v)), '']} cursor={{ fill: 'rgba(15,118,110,0.06)' }} />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={64}>
                  {financeData.map((entry) => (
                    <Cell key={entry.name} fill={entry.name === 'Expense' ? '#f43f5e' : entry.name === 'Net' ? '#eab308' : '#0f766e'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="border-b border-slate-100 dark:border-slate-700/60 px-5 py-3.5">
            <h2 className="text-[14px] font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2"><BedDouble size={16} className="text-brand-600" /> Bed occupancy chart</h2>
          </div>
          <div className="h-56 px-3 py-2">
            {totals.beds === 0 ? (
              <EmptyState title="No beds added yet" hint="Add branches → buildings → rooms → beds." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={occupancyData} dataKey="value" innerRadius={52} outerRadius={74} paddingAngle={3} strokeWidth={2}>
                    {occupancyData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Legend iconType="circle" iconSize={8} />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Pending actions */}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Pending payment verification', value: data.finance.pendingPayments, href: '/payments', icon: Clock3, tone: 'text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400' },
          { label: 'Pending leave applications', value: data.pendingLeaveRequests, href: '/leave', icon: CalendarClock, tone: 'text-violet-600 bg-violet-50 dark:bg-violet-500/10 dark:text-violet-400' },
          { label: 'Open complaints', value: data.pendingComplaints, href: '/complaints', icon: Megaphone, tone: 'text-rose-600 bg-rose-50 dark:bg-rose-500/10 dark:text-rose-400' },
        ].map((s) => (
          <Link key={s.label} href={s.href}>
            <Card className="flex items-center gap-3 p-4 hover:shadow-popover transition-shadow">
              <span className={cn('rounded-xl p-2.5', s.tone)}><s.icon size={20} /></span>
              <span className="min-w-0">
                <span className="block text-xl font-black tabular-nums text-slate-800 dark:text-slate-100">{formatNumber(s.value)}</span>
                <span className="block text-[11px] font-semibold text-slate-400 truncate">{s.label}</span>
              </span>
              <ArrowRight size={16} className="ml-auto text-slate-300" />
            </Card>
          </Link>
        ))}
      </div>

      {/* Recent panels */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 px-5 py-3.5">
            <h2 className="text-[14px] font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2"><GraduationCap size={16} className="text-brand-600" /> Recent admissions</h2>
            <Link href="/students" className="text-[11px] font-bold text-brand-600 hover:underline flex items-center gap-1">See all <ArrowRight size={12} /></Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
            {data.recentAdmissions?.length ? data.recentAdmissions.map((s: any) => (
              <div key={s._id ?? s.studentId} className="flex items-center gap-3 px-5 py-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 dark:bg-brand-900/40 text-[12px] font-bold text-brand-700 dark:text-brand-300">{(s.name || '?').charAt(0)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-slate-700 dark:text-slate-200">{s.name}</p>
                  <p className="text-[11px] text-slate-400">{s.studentId}{s.branch?.name ? ` · ${s.branch.name}` : ''}</p>
                </div>
                <Badge tone={s.status === 'active' ? 'green' : 'slate'}>{s.status}</Badge>
              </div>
            )) : <div className="px-5 py-8 text-center text-sm text-slate-400">No admissions yet — add a new student from the admissions module.</div>}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 px-5 py-3.5">
            <h2 className="text-[14px] font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2"><TrendingDown size={16} className="text-brand-600" /> Recent activity</h2>
            <Link href="/audit-logs" className="text-[11px] font-bold text-brand-600 hover:underline flex items-center gap-1">Audit log <ArrowRight size={12} /></Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
            {data.recentActivities?.length ? data.recentActivities.map((a: any, i: number) => (
              <div key={a._id ?? i} className="flex items-start gap-3 px-5 py-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-400" />
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] leading-snug text-slate-600 dark:text-slate-300"><span className="font-semibold">{a.module}</span> · {a.action}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">{a.actorLabel ?? 'System'}{a.branch?.name ? ` · ${a.branch.name}` : ''} · {formatDateTime(a.createdAt)}</p>
                </div>
              </div>
            )) : <div className="px-5 py-8 text-center text-sm text-slate-400">No activity yet.</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}
