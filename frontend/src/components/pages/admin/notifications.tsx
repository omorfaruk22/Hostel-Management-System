'use client';

import { useCallback, useEffect, useState } from 'react';
import { BellRing, CheckCheck, Trash2 } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Button, Card, LoadingBlock, EmptyState } from '@/components/ui/core';
import { Pagination } from '@/components/ui/pagination';
import { cn, formatDateTime } from '@/lib/utils';

export function NotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<any>(`/notifications/mine?page=${page}&limit=20`);
      setItems(data.items ?? []);
      setMeta(data.meta ?? { total: 0, page: 1, limit: 20, totalPages: 1 });
      setUnread(data.unread ?? 0);
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'বিজ্ঞপ্তি আনা যায়নি');
    } finally { setLoading(false); }
  }, [page, toast]);
  useEffect(() => { load(); }, [load]);

  const markAll = async () => {
    try { await api.post('/notifications/read-all', {}); toast('success', 'সব পঠিত হিসেবে চিহ্নিত'); load(); }
    catch (err) { toast('error', 'ব্যর্থ'); }
  };
  const markRead = async (id: string) => {
    try { await api.patch(`/notifications/${id}/read`, {}); load(); } catch { /* ignore */ }
  };
  const remove = async (id: string) => {
    try { await api.del(`/notifications/${id}`); load(); } catch { /* ignore */ }
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><BellRing size={20} className="text-brand-600" /> বিজ্ঞপ্তি {unread > 0 && <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] text-white">{unread} নতুন</span>}</h1>
          <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">ফি, নোটিশ, অভিযোগ — আপনার সব অ্যালার্ট</p>
        </div>
        <Button variant="outline" size="sm" onClick={markAll}><CheckCheck size={15} /> সব পঠিত</Button>
      </div>

      <Card>
        {loading ? <LoadingBlock /> : items.length === 0 ? (
          <EmptyState icon={<BellRing size={40} strokeWidth={1.2} />} title="কোনো বিজ্ঞপ্তি নেই" hint="সব পড়া হয়ে গেছে বা এখনো কিছু আসেনি।" />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
            {items.map((n) => (
              <div key={n._id} className={cn('flex items-start gap-3 px-5 py-4 transition-colors', !n.read && 'bg-brand-50/50 dark:bg-brand-950/20')}>
                <span className={cn('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', n.read ? 'bg-slate-200 dark:bg-slate-700' : 'bg-brand-500')} />
                <button className="min-w-0 flex-1 text-left" onClick={() => markRead(n._id)}>
                  <p className={cn('text-[13px] leading-snug', n.read ? 'text-slate-500' : 'font-semibold text-slate-800 dark:text-slate-100')}>{n.title ?? n.message}</p>
                  {n.body && <p className="mt-0.5 text-[12px] text-slate-500 line-clamp-2">{n.body}</p>}
                  <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-400">{formatDateTime(n.createdAt)}{n.type ? ` · ${n.type}` : ''}</p>
                </button>
                <button onClick={() => remove(n._id)} className="rounded-lg p-1.5 text-slate-300 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40" aria-label="মুছুন"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        )}
        <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
      </Card>
    </div>
  );
}
