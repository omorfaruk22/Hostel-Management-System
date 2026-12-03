'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Search, Plus, Pencil, Trash2, Inbox, RefreshCw } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/locale';
import { useToast } from '@/components/ui/toast';
import { Button, Input, Select, Textarea, Field, Badge, EmptyState, LoadingBlock, Card, statusTone } from '@/components/ui/core';
import { Pagination } from '@/components/ui/pagination';
import { Modal, ConfirmDialog } from '@/components/ui/modal';
import { cn } from '@/lib/utils';

type FieldType = 'text' | 'email' | 'number' | 'tel' | 'date' | 'datetime-local' | 'select' | 'multiselect' | 'textarea' | 'password' | 'time';

export interface FieldDef {
  name: string;
  label: string;
  type?: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: { label: string; value: string }[];
  /** load options from an API list endpoint (added over f.options) */
  optionsFrom?: { endpoint: string; query?: string; label: (item: any) => string };
  colSpan?: 1 | 2;
  hint?: string;
  min?: number;
  /** required only when creating a new row (not on edit) */
  requiredOnCreate?: boolean;
}

export interface ColumnDef<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  className?: string;
}

interface CrudPageProps<T extends Record<string, any>> {
  title: string;
  subtitle?: string;
  endpoint: string;                 // e.g. 'students'
  columns: ColumnDef<T>[];
  fields: FieldDef[];
  idKey?: keyof T & string;
  /** show the global branch filter + append branch= param (default true) */
  branchScoped?: boolean;
  searchPlaceholder?: string;
  createLabel?: string;
  /** hide create/edit/delete */
  readOnly?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  extraFilters?: ReactNode;
  defaultValues?: Record<string, unknown>;
  transformPayload?: (values: Record<string, unknown>) => Record<string, unknown>;
  /** render custom action buttons per row (e.g. check-in, verify) */
  rowActions?: (row: T, reload: () => void) => ReactNode;
  /** extra query params (static) */
  queryParams?: Record<string, string>;
  headerActions?: ReactNode;
  /** override the POST path used on create (default `/${endpoint}`) */
  createEndpoint?: string;
  /** 'archive' → PATCH `/${endpoint}/:id/archive` instead of DELETE (students) */
  deleteMode?: 'delete' | 'archive';
}

export function CrudPage<T extends Record<string, any>>(props: CrudPageProps<T>) {
  const {
    title, subtitle, endpoint, columns, fields, idKey = '_id' as keyof T & string,
    branchScoped = true, searchPlaceholder, createLabel, readOnly, extraFilters,
    defaultValues, transformPayload, rowActions, queryParams, headerActions,
    canEdit = true, canDelete = true, createEndpoint, deleteMode = 'delete',
  } = props;

  const { branch } = useAuth();
  const t = useT();
  const toast = useToast();
  const [items, setItems] = useState<T[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<T | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<T | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [dynOptions, setDynOptions] = useState<Record<string, { label: string; value: string }[]>>({});

  const reload = useCallback(() => setRefreshTick((n) => n + 1), []);

  // fields/optionsFrom are inline literals recreated every render — key the memo on their
  // content so the options-loading effect below doesn't re-fire (and re-fetch) every render.
  const fieldsKey = JSON.stringify(fields.map((f) => f.optionsFrom ? [f.name, f.optionsFrom.endpoint, f.optionsFrom.query ?? ''] : f.name));
  const dynamicFields = useMemo(() => fields.filter((f) => f.optionsFrom), [fieldsKey]);
  useEffect(() => {
    if (dynamicFields.length === 0) return;
    let cancelled = false;
    (async () => {
      const entries = await Promise.all(dynamicFields.map(async (f) => {
        try {
          const qs = new URLSearchParams({ limit: '100', ...(f.optionsFrom!.query ? Object.fromEntries(new URLSearchParams(f.optionsFrom!.query)) : {}) });
          if (branchScoped && branch) qs.set('branch', branch);
          const data = await api.get<{ items?: any[] } | any[]>(`/${f.optionsFrom!.endpoint}?${qs.toString()}`);
          const rows: any[] = Array.isArray(data) ? data : (data as any).items ?? [];
          return [f.name, rows.map((r) => ({ label: f.optionsFrom!.label(r), value: String(r._id ?? r.id) }))] as const;
        } catch {
          return [f.name, []] as const;
        }
      }));
      if (!cancelled) setDynOptions(Object.fromEntries(entries));
    })();
    return () => { cancelled = true; };
  }, [dynamicFields, branch, branchScoped]);

  useEffect(() => {
    const t = window.setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 350);
    return () => window.clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (debouncedSearch) params.set('search', debouncedSearch);
        if (branchScoped && branch) params.set('branch', branch);
        if (queryParams) Object.entries(queryParams).forEach(([k, v]) => params.set(k, v));
        const data = await api.get<{ items: T[]; meta: typeof meta } | T[]>(`/${endpoint}?${params.toString()}`);
        if (cancelled) return;
        const rows = Array.isArray(data) ? data : data.items ?? [];
        setItems(rows);
        setMeta(Array.isArray(data) ? { total: rows.length, page: 1, limit, totalPages: 1 } : (data.meta ?? { total: 0, page: 1, limit, totalPages: 1 }));
      } catch (err) {
        if (!cancelled) {
          setItems([]);
          toast('error', err instanceof ApiRequestError ? err.message : t('fetchError'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [endpoint, page, limit, debouncedSearch, branch, branchScoped, queryParams, refreshTick, toast]);

  const schema = useMemo(() => {
    const isEditing = !!editing;
    const shape: Record<string, z.ZodTypeAny> = {};
    for (const f of fields) {
      const isReq = f.required || (f.requiredOnCreate && !isEditing);
      if (f.type === 'number') {
        shape[f.name] = isReq ? z.coerce.number({ error: 'Enter a number' }).min(f.min ?? 0, 'Cannot be negative') : z.coerce.number().optional().or(z.literal(''));
      } else if (f.type === 'email') {
        shape[f.name] = isReq ? z.string().min(1, 'Required').email('Enter a valid email') : z.union([z.literal(''), z.string().email('Enter a valid email')]).optional();
      } else if (f.type === 'multiselect') {
        const arr = z.array(z.string());
        shape[f.name] = isReq ? arr.min(1, 'Select at least one') : arr.optional();
      } else {
        shape[f.name] = isReq ? z.string().min(1, 'Required') : z.string().optional();
      }
    }
    return z.object(shape);
  }, [fields, editing]);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<Record<string, unknown>>({
    resolver: zodResolver(schema) as never,
  });

  const openCreate = useCallback(() => {
    setEditing(null);
    const init: Record<string, unknown> = { ...defaultValues };
    if (branchScoped && branch && fields.some((f) => f.name === 'branch')) init.branch = branch;
    reset(init);
    setModalOpen(true);
  }, [reset, defaultValues, branch, branchScoped, fields]);

  const openEdit = useCallback((row: T) => {
    setEditing(row);
    const init: Record<string, unknown> = {};
    for (const f of fields) {
      const v = (row as any)[f.name];
      if (f.type === 'multiselect' && Array.isArray(v)) {
        init[f.name] = v.map((x) => (x && typeof x === 'object' ? String(x._id ?? x.id) : String(x)));
      } else if (v === null || v === undefined) {
        init[f.name] = f.type === 'multiselect' ? [] : '';
      } else {
        init[f.name] = v;
      }
    }
    reset(init);
    setModalOpen(true);
  }, [fields, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);
    try {
      const raw: Record<string, unknown> = { ...values };
      for (const f of fields) {
        if (raw[f.name] === '') delete raw[f.name];
        if (f.type === 'multiselect' && Array.isArray(raw[f.name]) && (raw[f.name] as unknown[]).length === 0) delete raw[f.name];
      }
      const payload = transformPayload ? transformPayload(raw) : raw;
      if (editing) {
        await api.patch(`/${endpoint}/${editing[idKey]}`, payload);
        toast('success', t('updateSuccess'));
      } else {
        await api.post(`/${createEndpoint ?? endpoint}`, payload);
        toast('success', t('saveSuccess'));
      }
      setModalOpen(false);
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : t('saveError'));
    } finally {
      setSaving(false);
    }
  });

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteMode === 'archive') {
        await api.patch(`/${endpoint}/${deleteTarget[idKey]}/archive`, {});
      } else {
        await api.del(`/${endpoint}/${deleteTarget[idKey]}`);
      }
      toast('success', t('deleteSuccess'));
      setDeleteTarget(null);
      reload();
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : t('deleteError'));
    } finally {
      setDeleting(false);
    }
  }, [deleteTarget, endpoint, idKey, reload, toast]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100">{title}</h1>
          {subtitle && <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {headerActions}
          <Button variant="ghost" size="icon" onClick={reload} aria-label={t('refresh')} title={t('refresh')}><RefreshCw size={17} /></Button>
          {!readOnly && fields.length > 0 && (
            <Button onClick={openCreate}><Plus size={16} />{createLabel ?? t('addNew')}</Button>
          )}
        </div>
      </div>

      {/* Table card */}
      <Card>
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-slate-700/60 px-4 py-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={searchPlaceholder ?? t('search')} className="pl-9 h-9" />
          </div>
          {extraFilters}
        </div>

        {loading ? (
          <LoadingBlock />
        ) : items.length === 0 ? (
          <EmptyState icon={<Inbox size={44} strokeWidth={1.2} />} title={t('noData')} hint={debouncedSearch ? t('noSearchResults') : t('emptyHint')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {columns.map((c) => <th key={c.key} className={cn('px-3 py-2.5 sm:px-4 font-semibold whitespace-nowrap', c.className)}>{c.header}</th>)}
                  {(!readOnly || rowActions || canEdit === false || canDelete === false) && <th className="px-3 py-2.5 sm:px-4 font-semibold text-right whitespace-nowrap">{t('actions')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {items.map((row) => (
                  <tr key={String(row[idKey])} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                    {columns.map((c) => (
                      <td key={c.key} className={cn('px-3 py-3 sm:px-4 align-middle text-[13px] sm:text-sm text-slate-700 dark:text-slate-200', c.className)}>
                        {c.render ? c.render(row) : String(row[c.key] ?? '—')}
                      </td>
                    ))}
                    {(rowActions || !readOnly) && (
                      <td className="px-3 py-3 sm:px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {rowActions?.(row, reload)}
                          {!readOnly && canEdit && <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-brand-600" onClick={() => openEdit(row)} aria-label={t('edit')}><Pencil size={15} /></Button>}
                          {!readOnly && canDelete && <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-600" onClick={() => setDeleteTarget(row)} aria-label={t('delete')}><Trash2 size={15} /></Button>}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} limit={limit} onLimitChange={(l) => { setLimit(l); setPage(1); }} />
      </Card>

      {/* Create / Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `${t('edit')}: ${title}` : createLabel ?? t('newEntry')}
        wide={fields.length > 6}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>{t('cancel')}</Button>
            <Button loading={saving} onClick={onSubmit}>{editing ? t('updateLabel') : t('saveLabel')}</Button>
          </>
        }
      >
        <form id="crud-form" onSubmit={onSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {fields.map((f) => (
            <div key={f.name} className={f.colSpan === 2 ? 'sm:col-span-2' : ''}>
              {f.type === 'multiselect' ? (
                <Field label={f.label} required={f.required || (f.requiredOnCreate && !editing)} error={errors[f.name]?.message as string}>
                  <Select multiple {...register(f.name)} className="min-h-[110px]">
                    {(dynOptions[f.name] ?? f.options)?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </Select>
                </Field>
              ) : f.type === 'select' ? (
                <Field label={f.label} required={f.required || (f.requiredOnCreate && !editing)} error={errors[f.name]?.message as string}>
                  <Select {...register(f.name)}>
                    <option value="">{t('selectPlaceholder')}</option>
                    {(dynOptions[f.name] ?? f.options)?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </Select>
                </Field>
              ) : f.type === 'textarea' ? (
                <Field label={f.label} required={f.required || (f.requiredOnCreate && !editing)} error={errors[f.name]?.message as string}>
                  <Textarea {...register(f.name)} placeholder={f.placeholder} rows={3} />
                </Field>
              ) : (
                <Field label={f.label} required={f.required || (f.requiredOnCreate && !editing)} error={errors[f.name]?.message as string}>
                  <Input type={f.type ?? 'text'} step={f.type === 'number' ? 'any' : undefined} min={f.min} {...register(f.name)} placeholder={f.placeholder} />
                </Field>
              )}
              {f.hint && <p className="mt-1 text-[11px] text-slate-400">{f.hint}</p>}
            </div>
          ))}
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        danger
        title={t('confirmTitle')}
        message={t('confirmDeleteMsg')}
        confirmLabel={t('deleteLabel')}
      />
    </div>
  );
}

export { Badge, statusTone };
