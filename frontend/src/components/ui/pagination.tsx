'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './core';

export function Pagination({ page, totalPages, total, onPageChange, limit, onLimitChange }: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (p: number) => void;
  limit?: number;
  onLimitChange?: (l: number) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-700/60 px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
      <div className="flex items-center gap-3">
        <span>মোট <strong className="text-slate-700 dark:text-slate-200">{total.toLocaleString('en-IN')}</strong> টি</span>
        {onLimitChange && (
          <select value={limit} onChange={(e) => onLimitChange(Number(e.target.value))} className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-transparent px-2 text-xs">
            {[10, 20, 50, 100].map((l) => <option key={l} value={l}>{l} / পৃষ্ঠা</option>)}
          </select>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></Button>
        <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-200">পৃষ্ঠা {page} / {totalPages}</span>
        <Button variant="outline" size="icon" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label="Next page"><ChevronRight size={16} /></Button>
      </div>
    </div>
  );
}
