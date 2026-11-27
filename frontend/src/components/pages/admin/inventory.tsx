'use client';

import { useState } from 'react';
import { Package, AlertTriangle, ArrowLeftRight } from 'lucide-react';
import { CrudPage, type FieldDef, type ColumnDef } from '@/components/crud/crud-page';
import { Badge } from '@/components/ui/core';
import { cn, formatBDT } from '@/lib/utils';

type Tab = 'products' | 'suppliers' | 'movements';

export function InventoryPage() {
  const [tab, setTab] = useState<Tab>('products');
  const tabs = [
    { id: 'products' as Tab, label: 'পণ্য' },
    { id: 'suppliers' as Tab, label: 'সরবরাহকারী' },
    { id: 'movements' as Tab, label: 'স্টক মুভমেন্ট' },
  ];

  const productFields: FieldDef[] = [
    { name: 'branch', label: 'শাখা', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'পণ্যের নাম', required: true },
    { name: 'category', label: 'ক্যাটাগরি', required: true, placeholder: 'খাবার / পরিচ্ছন্নতা / স্টেশনারি…' },
    { name: 'sku', label: 'SKU' },
    { name: 'unit', label: 'একক', placeholder: 'কেজি / পিস / লিটার…' },
    { name: 'quantity', label: 'পরিমাণ', type: 'number', min: 0 },
    { name: 'reorderLevel', label: 'রি-অর্ডার লেভেল', type: 'number', min: 0 },
    { name: 'purchasePrice', label: 'ক্রয়মূল্য (৳)', type: 'number', min: 0 },
    { name: 'notes', label: 'নোট', type: 'textarea', colSpan: 2 },
  ];
  const productColumns: ColumnDef<any>[] = [
    { key: 'name', header: 'পণ্য', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] text-slate-400">{r.sku ?? ''} · {r.category}</p></div>) },
    { key: 'quantity', header: 'স্টক', render: (r) => {
        const low = Number(r.quantity ?? 0) <= Number(r.reorderLevel ?? 0);
        return <span className={cn('inline-flex items-center gap-1.5 tabular-nums font-bold', low ? 'text-amber-600' : 'text-slate-700 dark:text-slate-200')}>{low && <AlertTriangle size={13} />}{r.quantity ?? 0} {r.unit ?? ''}</span>;
      } },
    { key: 'purchasePrice', header: 'ক্রয়মূল্য', render: (r) => <span className="tabular-nums">{formatBDT(r.purchasePrice)}</span>, className: 'hidden md:table-cell' },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? 'সব', className: 'hidden lg:table-cell' },
  ];

  const supplierFields: FieldDef[] = [
    { name: 'branch', label: 'শাখা', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'সরবরাহকারীর নাম', required: true },
    { name: 'phone', label: 'ফোন', required: true, type: 'tel' },
    { name: 'email', label: 'ইমেইল', type: 'email' },
    { name: 'address', label: 'ঠিকানা', colSpan: 2 },
    { name: 'notes', label: 'নোট', type: 'textarea', colSpan: 2 },
  ];
  const supplierColumns: ColumnDef<any>[] = [
    { key: 'name', header: 'নাম', render: (r) => <span className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</span> },
    { key: 'phone', header: 'ফোন' },
    { key: 'email', header: 'ইমেইল', className: 'hidden md:table-cell' },
    { key: 'branch', header: 'শাখা', render: (r) => r.branch?.name ?? 'সব', className: 'hidden lg:table-cell' },
  ];

  const movementFields: FieldDef[] = [
    { name: 'branch', label: 'শাখা', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'product', label: 'পণ্য', required: true, optionsFrom: { endpoint: 'inventory/products', label: (p) => `${p.name} (স্টক ${p.quantity ?? 0})` } },
    { name: 'type', label: 'মুভমেন্ট', type: 'select', required: true, options: [
      { label: 'ক্রয় (purchase)', value: 'purchase' }, { label: 'ইস্যু (issue)', value: 'issue' }, { label: 'ড্যামেজ (damaged)', value: 'damaged' },
      { label: 'সমন্বয় (adjustment)', value: 'adjustment' }, { label: 'ফেরত (return)', value: 'return' },
    ] },
    { name: 'quantity', label: 'পরিমাণ', type: 'number', required: true, min: 0 },
    { name: 'unitCost', label: 'একক মূল্য (৳)', type: 'number', min: 0 },
    { name: 'reference', label: 'রেফারেন্স', placeholder: 'বিল/ভাউচার নং' },
    { name: 'note', label: 'নোট', type: 'textarea', colSpan: 2 },
  ];
  const movementColumns: ColumnDef<any>[] = [
    { key: 'product', header: 'পণ্য', render: (r) => r.product?.name ?? r.product ?? '—' },
    { key: 'type', header: 'ধরন', render: (r) => <Badge tone={r.type === 'purchase' || r.type === 'return' ? 'green' : r.type === 'damaged' ? 'red' : 'amber'}>{r.type}</Badge> },
    { key: 'quantity', header: 'পরিমাণ', render: (r) => <span className="tabular-nums font-semibold">{r.quantity}</span> },
    { key: 'unitCost', header: 'একক মূল্য', render: (r) => <span className="tabular-nums">{formatBDT(r.unitCost)}</span>, className: 'hidden md:table-cell' },
    { key: 'createdAt', header: 'তারিখ', render: (r) => <span className="text-[12px]">{new Date(r.createdAt).toLocaleDateString('bn-BD')}</span>, className: 'hidden lg:table-cell' },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><Package size={20} className="text-brand-600" /> ইনভেন্টরি</h1>
        <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">পণ্য, সরবরাহকারী ও স্টক মুভমেন্ট — লো-স্টক সতর্কতা সহ</p>
      </div>
      <div className="flex gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-1 w-fit">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={cn('h-8 rounded-lg px-4 text-[12px] font-bold', tab === t.id ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-100')}>{t.label}</button>
        ))}
      </div>
      {tab === 'products' && <CrudPage title="পণ্য" endpoint="inventory/products" columns={productColumns} fields={productFields} searchPlaceholder="পণ্য বা SKU…" createLabel="নতুন পণ্য" />}
      {tab === 'suppliers' && <CrudPage title="সরবরাহকারী" endpoint="inventory/suppliers" columns={supplierColumns} fields={supplierFields} searchPlaceholder="নাম বা ফোন…" createLabel="নতুন সরবরাহকারী" />}
      {tab === 'movements' && <CrudPage title="স্টক মুভমেন্ট" endpoint="inventory/movements" columns={movementColumns} fields={movementFields} searchPlaceholder="রেফারেন্স…" createLabel="মুভমেন্ট রেকর্ড" canEdit={false} canDelete={false} />}
    </div>
  );
}
