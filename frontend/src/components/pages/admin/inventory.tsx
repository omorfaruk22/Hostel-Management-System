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
    { id: 'products' as Tab, label: 'Product' },
    { id: 'suppliers' as Tab, label: 'Suppliers' },
    { id: 'movements' as Tab, label: 'Stock Movements' },
  ];

  const productFields: FieldDef[] = [
    { name: 'branch', label: 'Branch', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'Product name', required: true },
    { name: 'category', label: 'Category', required: true, placeholder: 'Food / cleaning / stationery…' },
    { name: 'sku', label: 'SKU' },
    { name: 'unit', label: 'Unit', placeholder: 'kg / pcs / liters…' },
    { name: 'quantity', label: 'Amount', type: 'number', min: 0 },
    { name: 'reorderLevel', label: 'Re-order level', type: 'number', min: 0 },
    { name: 'purchasePrice', label: 'Purchase price (৳)', type: 'number', min: 0 },
    { name: 'notes', label: 'Notes', type: 'textarea', colSpan: 2 },
  ];
  const productColumns: ColumnDef<any>[] = [
    { key: 'name', header: 'Product', render: (r) => (<div><p className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</p><p className="text-[11px] text-slate-400">{r.sku ?? ''} · {r.category}</p></div>) },
    { key: 'quantity', header: 'Stock', render: (r) => {
        const low = Number(r.quantity ?? 0) <= Number(r.reorderLevel ?? 0);
        return <span className={cn('inline-flex items-center gap-1.5 tabular-nums font-bold', low ? 'text-amber-600' : 'text-slate-700 dark:text-slate-200')}>{low && <AlertTriangle size={13} />}{r.quantity ?? 0} {r.unit ?? ''}</span>;
      } },
    { key: 'purchasePrice', header: 'Purchase price', render: (r) => <span className="tabular-nums">{formatBDT(r.purchasePrice)}</span>, className: 'hidden md:table-cell' },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? 'All', className: 'hidden lg:table-cell' },
  ];

  const supplierFields: FieldDef[] = [
    { name: 'branch', label: 'Branch', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'name', label: 'Supplier name', required: true },
    { name: 'phone', label: 'Phone', required: true, type: 'tel' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'address', label: 'Address', colSpan: 2 },
    { name: 'notes', label: 'Notes', type: 'textarea', colSpan: 2 },
  ];
  const supplierColumns: ColumnDef<any>[] = [
    { key: 'name', header: 'Name', render: (r) => <span className="font-semibold text-slate-800 dark:text-slate-100">{r.name}</span> },
    { key: 'phone', header: 'Phone' },
    { key: 'email', header: 'Email', className: 'hidden md:table-cell' },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? 'All', className: 'hidden lg:table-cell' },
  ];

  const movementFields: FieldDef[] = [
    { name: 'branch', label: 'Branch', type: 'select', optionsFrom: { endpoint: 'branches', query: 'status=active', label: (b) => `${b.name} (${b.code})` } },
    { name: 'product', label: 'Product', required: true, optionsFrom: { endpoint: 'inventory/products', label: (p) => `${p.name} (Stock ${p.quantity ?? 0})` } },
    { name: 'type', label: 'Movement', type: 'select', required: true, options: [
      { label: 'Purchase', value: 'purchase' }, { label: 'Issue', value: 'issue' }, { label: 'Damaged', value: 'damaged' },
      { label: 'Adjustment', value: 'adjustment' }, { label: 'Return', value: 'return' },
    ] },
    { name: 'quantity', label: 'Amount', type: 'number', required: true, min: 0 },
    { name: 'unitCost', label: 'Unit price (৳)', type: 'number', min: 0 },
    { name: 'reference', label: 'Reference', placeholder: 'Bill/voucher no' },
    { name: 'note', label: 'Notes', type: 'textarea', colSpan: 2 },
  ];
  const movementColumns: ColumnDef<any>[] = [
    { key: 'product', header: 'Product', render: (r) => r.product?.name ?? r.product ?? '—' },
    { key: 'type', header: 'Type', render: (r) => <Badge tone={r.type === 'purchase' || r.type === 'return' ? 'green' : r.type === 'damaged' ? 'red' : 'amber'}>{r.type}</Badge> },
    { key: 'quantity', header: 'Amount', render: (r) => <span className="tabular-nums font-semibold">{r.quantity}</span> },
    { key: 'unitCost', header: 'Unit price', render: (r) => <span className="tabular-nums">{formatBDT(r.unitCost)}</span>, className: 'hidden md:table-cell' },
    { key: 'createdAt', header: 'Date', render: (r) => <span className="text-[12px]">{new Date(r.createdAt).toLocaleDateString('bn-BD')}</span>, className: 'hidden lg:table-cell' },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><Package size={20} className="text-brand-600" /> Inventory</h1>
        <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">Products, suppliers and stock movements — with low-stock alerts</p>
      </div>
      <div className="flex gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-1 w-fit">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={cn('h-8 rounded-lg px-4 text-[12px] font-bold', tab === t.id ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-100')}>{t.label}</button>
        ))}
      </div>
      {tab === 'products' && <CrudPage title="Product" endpoint="inventory/products" columns={productColumns} fields={productFields} searchPlaceholder="Product or SKU…" createLabel="New product" />}
      {tab === 'suppliers' && <CrudPage title="Suppliers" endpoint="inventory/suppliers" columns={supplierColumns} fields={supplierFields} searchPlaceholder="Name or phone…" createLabel="New supplier" />}
      {tab === 'movements' && <CrudPage title="Stock Movements" endpoint="inventory/movements" columns={movementColumns} fields={movementFields} searchPlaceholder="Reference…" createLabel="Record movement" canEdit={false} canDelete={false} />}
    </div>
  );
}
