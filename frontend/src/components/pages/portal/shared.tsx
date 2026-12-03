'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Card, LoadingBlock, Badge, statusTone } from '@/components/ui/core';
import { formatBDT, formatDate, formatDateTime } from '@/lib/utils';

export function usePortalResource<T>(path: string | null) {
  const toast = useToast();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(!!path);
  const load = useCallback(async () => {
    if (!path) { setData(null); setLoading(false); return; }
    setLoading(true);
    try {
      setData(await api.get<T>(path));
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Could not load data');
    } finally { setLoading(false); }
  }, [path, toast]);
  useEffect(() => { load(); }, [load]);
  return { data, loading, reload: load };
}

export function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 px-5 py-3.5">
        <h2 className="text-[14px] font-bold text-slate-800 dark:text-slate-100">{title}</h2>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </Card>
  );
}

export function SimpleList({ items, renderEmpty, row }: { items: any[] | undefined; renderEmpty: string; row: (item: any, i: number) => ReactNode }) {
  if (!items || items.length === 0) return <p className="py-8 text-center text-sm text-slate-400">{renderEmpty}</p>;
  return <div className="divide-y divide-slate-100 dark:divide-slate-700/50">{items.map((item, i) => <div key={item._id ?? i}>{row(item, i)}</div>)}</div>;
}

export function InvoiceTable({ rows }: { rows: any[] | undefined }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400">
            <th className="px-3 py-2 whitespace-nowrap">Invoice</th><th className="hidden md:table-cell px-3 py-2 whitespace-nowrap">Month</th><th className="px-3 py-2 whitespace-nowrap">Total</th><th className="px-3 py-2 whitespace-nowrap">Dues</th><th className="hidden sm:table-cell px-3 py-2 whitespace-nowrap">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
          {(rows ?? []).map((inv) => (
            <tr key={inv._id}>
              <td className="px-3 py-2.5 font-mono text-[11px] sm:text-[12px] font-bold text-brand-700 dark:text-brand-400 whitespace-nowrap">{inv.invoiceNo}</td>
              <td className="hidden md:table-cell px-3 py-2.5">{inv.period ?? '—'}</td>
              <td className="px-3 py-2.5 tabular-nums">{formatBDT(inv.total)}</td>
              <td className="px-3 py-2.5 tabular-nums text-rose-600 dark:text-rose-400 font-semibold">{formatBDT(inv.dueAmount)}</td>
              <td className="hidden sm:table-cell px-3 py-2.5"><Badge tone={statusTone(inv.status)}>{inv.status}</Badge></td>
            </tr>
          ))}
          {(!rows || rows.length === 0) && <tr><td colSpan={5} className="px-3 py-8 text-center text-sm text-slate-400">No invoices</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export function PaymentList({ rows }: { rows: any[] | undefined }) {
  return (
    <SimpleList
      items={rows}
      renderEmpty="No payments"
      row={(p) => (
        <div className="flex items-center justify-between gap-3 px-2 py-3">
          <div>
            <p className="font-mono text-[12px] font-bold text-slate-700 dark:text-slate-200">{p.paymentNo ?? p._id?.slice(-6)}</p>
            <p className="text-[11px] text-slate-400">{formatDateTime(p.paidAt ?? p.createdAt)} · {p.method}{p.transactionId ? ` · ${p.transactionId}` : ''}</p>
          </div>
          <div className="text-right">
            <p className="tabular-nums font-bold text-emerald-600 dark:text-emerald-400">{formatBDT(p.amount)}</p>
            <Badge tone={statusTone(p.status)}>{p.status}</Badge>
          </div>
        </div>
      )}
    />
  );
}

export function NoticeList({ rows }: { rows: any[] | undefined }) {
  return (
    <SimpleList
      items={rows}
      renderEmpty="No notices"
      row={(n) => (
        <div className="px-2 py-3">
          <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100">{n.title}</p>
          <p className="mt-0.5 line-clamp-2 text-[12px] text-slate-500">{n.body}</p>
          <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-400">{formatDate(n.publishedAt ?? n.createdAt)} · {n.audience}</p>
        </div>
      )}
    />
  );
}
