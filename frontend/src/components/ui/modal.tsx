'use client';

import { useEffect, type ReactNode } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { Button } from './core';
import { useT } from '@/lib/locale';
import { cn } from '@/lib/utils';

export function Modal({ open, onClose, title, children, footer, wide }: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cn('relative w-full bg-white dark:bg-slate-800 shadow-popover sm:rounded-2xl rounded-t-2xl max-h-[94vh] flex flex-col animate-in', wide ? 'max-w-4xl' : 'max-w-lg')} role="dialog" aria-modal>
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 px-5 py-3.5">
          <h2 className="font-bold text-slate-800 dark:text-slate-100">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-200"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-slate-100 dark:border-slate-700 px-5 py-3 flex items-center justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel, danger, loading }: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
}) {
  const t = useT();
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="flex items-start gap-3">
        <div className="rounded-full bg-amber-100 dark:bg-amber-500/15 p-2 text-amber-600 dark:text-amber-400 shrink-0"><AlertTriangle size={20} /></div>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{message ?? t('confirmTitle')}</p>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>{t('cancel')}</Button>
        <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel ?? t('confirmTitle')}</Button>
      </div>
    </Modal>
  );
}
