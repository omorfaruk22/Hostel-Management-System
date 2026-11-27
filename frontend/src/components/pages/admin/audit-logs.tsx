'use client';

import { useCallback, useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Badge, Card, Input, Select, LoadingBlock, EmptyState } from '@/components/ui/core';
import { Pagination } from '@/components/ui/pagination';
import { formatDateTime } from '@/lib/utils';

export function AuditLogsPage() {
  const toast = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [module, setModule] = useState('');
  const [modules, setModules] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<{ modules: string[] }>('/audit-logs/facets').then((d) => setModules(d.modules ?? [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '20', ...(search ? { search } : {}), ...(module ? { module } : {}) });
      const data = await api.get<any>(`/audit-logs?${qs.toString()}`);
      setItems(data.items ?? []);
      setMeta(data.meta ?? { total: 0, page: 1, limit: 20, totalPages: 1 });
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Could not load logs');
    } finally { setLoading(false); }
  }, [page, search, module, toast]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><ScrollText size={20} className="text-brand-600" /> Audit Log (Audit Trail)</h1>
        <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">Who did what and when — an immutable record of every sensitive change</p>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-slate-700/60 px-4 py-3">
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Actor, action or module…" className="h-9 w-64" />
          <Select value={module} onChange={(e) => { setModule(e.target.value); setPage(1); }} className="h-9 w-48">
            <option value="">All modules</option>
            {modules.map((m) => <option key={m} value={m}>{m}</option>)}
          </Select>
        </div>
        {loading ? <LoadingBlock /> : items.length === 0 ? (
          <EmptyState title="No logs" hint="Logs will accumulate here automatically as the system is used." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Actor</th><th className="px-4 py-2.5">Actions</th><th className="px-4 py-2.5">Module</th><th className="px-4 py-2.5">Branch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {items.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-2.5 text-[12px] text-slate-500 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                    <td className="px-4 py-2.5 text-[12px] font-medium">{log.actorLabel ?? 'System'}</td>
                    <td className="px-4 py-2.5"><Badge tone="slate">{log.action}</Badge></td>
                    <td className="px-4 py-2.5 text-[12px]">{log.module}</td>
                    <td className="px-4 py-2.5 text-[12px] text-slate-500">{log.branch?.name ?? 'Global'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
      </Card>
    </div>
  );
}
