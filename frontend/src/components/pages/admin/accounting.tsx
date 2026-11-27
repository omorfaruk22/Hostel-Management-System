'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, BookOpenCheck, Landmark, Plus, Printer, Scale } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/ui/toast';
import { Button, Card, Badge, Input, Select, Field, Textarea, LoadingBlock, EmptyState } from '@/components/ui/core';
import { Pagination } from '@/components/ui/pagination';
import { Modal } from '@/components/ui/modal';
import { cn, formatBDT, formatDate, formatNumber } from '@/lib/utils';

type Tab = 'summary' | 'transactions' | 'accounts';

export function AccountingPage() {
  const toast = useToast();
  const { branch } = useAuth();
  const [tab, setTab] = useState<Tab>('summary');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [summary, setSummary] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // transactions
  const [txns, setTxns] = useState<any[]>([]);
  const [txMeta, setTxMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [txSum, setTxSum] = useState({ income: 0, expense: 0, net: 0 });
  const [txType, setTxType] = useState('');
  const [page, setPage] = useState(1);

  // accounts
  const [accounts, setAccounts] = useState<any[]>([]);
  const [accountModal, setAccountModal] = useState(false);
  const [incomeModal, setIncomeModal] = useState(false);
  const [expenseModal, setExpenseModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [accForm, setAccForm] = useState({ name: '', type: 'cash', number: '', openingBalance: '' });
  const [incForm, setIncForm] = useState({ account: '', amount: '', category: '', description: '' });
  const [expForm, setExpForm] = useState({ title: '', category: '', amount: '', vendor: '', paymentMethod: 'cash', notes: '' });

  const branchQS = branch ? `&branch=${branch}` : '';

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<any>(`/accounting/summary?month=${month}${branchQS}`);
      setSummary(res);
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'সারসংক্ষেপ আনা যায়নি');
    } finally { setLoading(false); }
  }, [month, branchQS, toast]);

  const loadTransactions = useCallback(async () => {
    try {
      const data = await api.get<any>(`/accounting/transactions?page=${page}&limit=20${txType ? `&type=${txType}` : ''}${branchQS}`);
      setTxns(data.items ?? []);
      setTxMeta(data.meta ?? { total: 0, page: 1, limit: 20, totalPages: 1 });
      if (data.summary) setTxSum(data.summary);
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'লেনদেন আনা যায়নি');
    }
  }, [page, txType, branchQS, toast]);

  const loadAccounts = useCallback(async () => {
    try {
      const data = await api.get<any>(`/accounting/accounts?limit=100${branchQS}`);
      setAccounts(Array.isArray(data) ? data : data.items ?? []);
    } catch { setAccounts([]); }
  }, [branchQS]);

  useEffect(() => { loadSummary(); }, [loadSummary]);
  useEffect(() => { if (tab === 'transactions') loadTransactions(); }, [tab, loadTransactions]);
  useEffect(() => { if (tab === 'accounts') loadAccounts(); }, [tab, loadAccounts]);
  useEffect(() => { if (incomeModal || expenseModal) loadAccounts(); }, [incomeModal, expenseModal, loadAccounts]);

  const createAccount = async () => {
    setBusy(true);
    try {
      await api.post('/accounting/accounts', { ...accForm, openingBalance: accForm.openingBalance ? Number(accForm.openingBalance) : undefined });
      toast('success', 'হিসাব তৈরি হয়েছে');
      setAccountModal(false);
      setAccForm({ name: '', type: 'cash', number: '', openingBalance: '' });
      loadAccounts();
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'তৈরি ব্যর্থ'); } finally { setBusy(false); }
  };

  const createIncome = async () => {
    setBusy(true);
    try {
      await api.post('/accounting/income', { account: incForm.account, amount: Number(incForm.amount), category: incForm.category, description: incForm.description || undefined });
      toast('success', 'আয় রেকর্ড হয়েছে');
      setIncomeModal(false);
      setIncForm({ account: '', amount: '', category: '', description: '' });
      loadSummary(); loadAccounts();
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'সংরক্ষণ ব্যর্থ'); } finally { setBusy(false); }
  };

  const createExpense = async () => {
    setBusy(true);
    try {
      await api.post('/accounting/expenses', { title: expForm.title, category: expForm.category, amount: Number(expForm.amount), vendor: expForm.vendor || undefined, paymentMethod: expForm.paymentMethod, notes: expForm.notes || undefined });
      toast('success', 'ব্যয় রেকর্ড হয়েছে');
      setExpenseModal(false);
      setExpForm({ title: '', category: '', amount: '', vendor: '', paymentMethod: 'cash', notes: '' });
      loadSummary(); loadTransactions();
    } catch (err) { toast('error', err instanceof ApiRequestError ? err.message : 'সংরক্ষণ ব্যর্থ'); } finally { setBusy(false); }
  };

  const printable = () => window.print();

  const tabs: { id: Tab; label: string }[] = [
    { id: 'summary', label: 'সারসংক্ষেপ' },
    { id: 'transactions', label: 'লেনদেন' },
    { id: 'accounts', label: 'হিসাবসমূহ' },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><BookOpenCheck size={20} className="text-brand-600" /> হিসাব / লেজার</h1>
          <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">আয় কেবল পেমেন্ট প্রাপ্তির পরে, ডুপ্লিকেট-নিরাপদ এন্ট্রি (sourceRef ইউনিক) সহ</p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 w-40" />
          <Button size="sm" variant="subtle" onClick={() => setIncomeModal(true)}><ArrowUpCircle size={15} /> আয়</Button>
          <Button size="sm" variant="outline" onClick={() => setExpenseModal(true)}><ArrowDownCircle size={15} /> ব্যয়</Button>
          <Button size="sm" variant="ghost" onClick={printable}><Printer size={15} /> প্রিন্ট</Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-1 w-fit">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={cn('h-8 rounded-lg px-4 text-[12px] font-bold transition-colors', tab === t.id ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-100')}>{t.label}</button>
        ))}
      </div>

      {tab === 'summary' && (
        loading ? <LoadingBlock /> : !summary ? <EmptyState title="তথ্য নেই" /> : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'মোট আয়', value: summary.income, tone: 'text-emerald-600 dark:text-emerald-400', icon: ArrowUpCircle },
                { label: 'মোট ব্যয়', value: summary.expense, tone: 'text-rose-600 dark:text-rose-400', icon: ArrowDownCircle },
                { label: 'নিট', value: summary.net, tone: summary.net >= 0 ? 'text-brand-700 dark:text-brand-300' : 'text-rose-600 dark:text-rose-400', icon: Scale },
              ].map((s) => (
                <Card key={s.label} className="p-5">
                  <s.icon size={18} className={s.tone} />
                  <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">{s.label}</p>
                  <p className={cn('mt-0.5 text-2xl font-black tabular-nums tracking-tight', s.tone)}>{formatBDT(s.value)}</p>
                </Card>
              ))}
            </div>
            <Card>
              <div className="border-b border-slate-100 dark:border-slate-700/60 px-5 py-3.5"><h2 className="text-[14px] font-bold text-slate-800 dark:text-slate-100">শীর্ষ ব্যয় ক্যাটাগরি</h2></div>
              <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {summary.topExpenseCategories?.length ? summary.topExpenseCategories.map((c: any) => (
                  <div key={c.category} className="flex items-center justify-between px-5 py-3 text-sm">
                    <span className="font-medium text-slate-600 dark:text-slate-300">{c.category}</span>
                    <span className="tabular-nums font-bold text-slate-800 dark:text-slate-100">{formatBDT(c.amount)}</span>
                  </div>
                )) : <div className="px-5 py-8 text-center text-sm text-slate-400">এই মাসে কোনো ব্যয় নেই।</div>}
              </div>
            </Card>
          </div>
        )
      )}

      {tab === 'transactions' && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-700/60 px-4 py-3">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-slate-500">
              <span>আয়: <b className="text-emerald-600">{formatBDT(txSum.income)}</b></span>
              <span className="text-slate-300">|</span>
              <span>ব্যয়: <b className="text-rose-600">{formatBDT(txSum.expense)}</b></span>
              <span className="text-slate-300">|</span>
              <span>নিট: <b className={txSum.net >= 0 ? 'text-brand-700' : 'text-rose-600'}>{formatBDT(txSum.net)}</b></span>
            </div>
            <Select value={txType} onChange={(e) => { setTxType(e.target.value); setPage(1); }} className="h-8 w-36 text-xs">
              <option value="">সব ধরন</option>
              <option value="income">আয়</option>
              <option value="expense">ব্যয়</option>
            </Select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2.5">তারিখ</th><th className="px-4 py-2.5">বিবরণ</th><th className="px-4 py-2.5">হিসাব</th><th className="px-4 py-2.5 text-right">পরিমাণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {txns.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-2.5 text-[12px] text-slate-500">{formatDate(t.date)}</td>
                    <td className="px-4 py-2.5"><span className="font-medium text-slate-700 dark:text-slate-200">{t.description || t.category}</span><span className="block text-[11px] text-slate-400">{t.category}</span></td>
                    <td className="px-4 py-2.5 text-[12px] text-slate-500">{t.account?.name ?? '—'}</td>
                    <td className={cn('px-4 py-2.5 text-right tabular-nums font-bold', t.type === 'income' ? 'text-emerald-600' : 'text-rose-600')}>{t.type === 'income' ? '+' : '−'}{formatBDT(t.amount)}</td>
                  </tr>
                ))}
                {txns.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-400">কোনো লেনদেন নেই।</td></tr>}
              </tbody>
            </table>
          </div>
          <Pagination page={txMeta.page} totalPages={txMeta.totalPages} total={txMeta.total} onPageChange={setPage} />
        </Card>
      )}

      {tab === 'accounts' && (
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 px-4 py-3">
            <h2 className="text-[14px] font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2"><Landmark size={16} className="text-brand-600" /> হিসাবসমূহ</h2>
            <Button size="sm" onClick={() => setAccountModal(true)}><Plus size={15} /> নতুন হিসাব</Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 p-4">
            {accounts.map((a) => (
              <div key={a._id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-slate-800 dark:text-slate-100">{a.name}</p>
                  <Badge tone={a.type === 'cash' ? 'green' : a.type === 'bank' ? 'blue' : 'violet'}>{a.type}</Badge>
                </div>
                {a.number && <p className="mt-1 font-mono text-[11px] text-slate-400">{a.number}</p>}
                <p className="mt-2 text-[11px] text-slate-400">ওপেনিং ব্যালেন্স</p>
                <p className="text-lg font-extrabold tabular-nums text-slate-800 dark:text-slate-100">{formatBDT(a.openingBalance ?? 0)}</p>
              </div>
            ))}
            {accounts.length === 0 && <p className="col-span-full py-8 text-center text-sm text-slate-400">কোনো হিসাব নেই — নতুন হিসাব তৈরি করুন।</p>}
          </div>
        </Card>
      )}

      {/* Account modal */}
      <Modal open={accountModal} onClose={() => setAccountModal(false)} title="নতুন হিসাব"
        footer={<><Button variant="outline" onClick={() => setAccountModal(false)}>বাতিল</Button><Button loading={busy} onClick={createAccount}>সংরক্ষণ</Button></>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="হিসাবের নাম" required><Input value={accForm.name} onChange={(e) => setAccForm((f) => ({ ...f, name: e.target.value }))} placeholder="যেমন: প্রধান ক্যাশ" /></Field>
          <Field label="ধরন" required>
            <Select value={accForm.type} onChange={(e) => setAccForm((f) => ({ ...f, type: e.target.value }))}>
              <option value="cash">ক্যাশ</option><option value="bank">ব্যাংক</option><option value="mobile_banking">মোবাইল ব্যাংকিং</option><option value="other">অন্যান্য</option>
            </Select>
          </Field>
          <Field label="হিসাব নম্বর"><Input value={accForm.number} onChange={(e) => setAccForm((f) => ({ ...f, number: e.target.value }))} /></Field>
          <Field label="ওপেনিং ব্যালেন্স (৳)"><Input type="number" min={0} value={accForm.openingBalance} onChange={(e) => setAccForm((f) => ({ ...f, openingBalance: e.target.value }))} /></Field>
        </div>
      </Modal>

      {/* Income modal */}
      <Modal open={incomeModal} onClose={() => setIncomeModal(false)} title="ম্যানুয়াল আয় এন্ট্রি"
        footer={<><Button variant="outline" onClick={() => setIncomeModal(false)}>বাতিল</Button><Button loading={busy} onClick={createIncome}>সংরক্ষণ</Button></>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="হিসাব" required>
            <Select value={incForm.account} onChange={(e) => setIncForm((f) => ({ ...f, account: e.target.value }))}>
              <option value="">— নির্বাচন করুন —</option>
              {accounts.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
            </Select>
          </Field>
          <Field label="পরিমাণ (৳)" required><Input type="number" min={0.01} step="any" value={incForm.amount} onChange={(e) => setIncForm((f) => ({ ...f, amount: e.target.value }))} /></Field>
          <Field label="ক্যাটাগরি" required><Input value={incForm.category} onChange={(e) => setIncForm((f) => ({ ...f, category: e.target.value }))} placeholder="যেমন: অনুদান, বিক্রয়" /></Field>
          <Field label="বিবরণ"><Textarea value={incForm.description} onChange={(e) => setIncForm((f) => ({ ...f, description: e.target.value }))} rows={2} /></Field>
        </div>
      </Modal>

      {/* Expense modal */}
      <Modal open={expenseModal} onClose={() => setExpenseModal(false)} title="ব্যয় এন্ট্রি"
        footer={<><Button variant="outline" onClick={() => setExpenseModal(false)}>বাতিল</Button><Button loading={busy} onClick={createExpense}>সংরক্ষণ</Button></>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="খরচের শিরোনাম" required><Input value={expForm.title} onChange={(e) => setExpForm((f) => ({ ...f, title: e.target.value }))} placeholder="যেমন: বিদ্যুৎ বিল" /></Field>
          <Field label="ক্যাটাগরি" required><Input value={expForm.category} onChange={(e) => setExpForm((f) => ({ ...f, category: e.target.value }))} placeholder="utility / রক্ষণাবেক্ষণ / বেতন…" /></Field>
          <Field label="পরিমাণ (৳)" required><Input type="number" min={0.01} step="any" value={expForm.amount} onChange={(e) => setExpForm((f) => ({ ...f, amount: e.target.value }))} /></Field>
          <Field label="ভেন্ডর"><Input value={expForm.vendor} onChange={(e) => setExpForm((f) => ({ ...f, vendor: e.target.value }))} /></Field>
          <Field label="পেমেন্ট মাধ্যম">
            <Select value={expForm.paymentMethod} onChange={(e) => setExpForm((f) => ({ ...f, paymentMethod: e.target.value }))}>
              {['cash', 'bank', 'bkash', 'nagad', 'other'].map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
          </Field>
          <Field label="নোট"><Textarea value={expForm.notes} onChange={(e) => setExpForm((f) => ({ ...f, notes: e.target.value }))} rows={2} /></Field>
        </div>
      </Modal>
    </div>
  );
}
