'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, FlaskConical, Landmark, Smartphone, CreditCard, CheckCircle2, XCircle, ArrowLeft, Loader2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/core';
import { formatBDT } from '@/lib/utils';

type Stage = 'loading' | 'error' | 'pay' | 'processing' | 'done' | 'failed';

const TABS = [
  { key: 'mobile', label: 'Mobile Banking', icon: Smartphone, hint: 'bKash / Nagad / Rocket (demo PIN 1234)' },
  { key: 'card', label: 'Card', icon: CreditCard, hint: 'Demo Visa 4242 4242 4242 4242 · exp 12/30 · CVC 123' },
  { key: 'bank', label: 'Bank', icon: Landmark, hint: 'Demo NPSB account 000-1112223334 (routing 0)' },
] as const;

export function DemoCheckout() {
  const t = useSearchParams().get('t') ?? '';
  const [stage, setStage] = useState<Stage>('loading');
  const [session, setSession] = useState<{ invoiceNo: string | null; amount: number; studentName: string | null; status: string; payable: boolean } | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('mobile');
  const [tranId, setTranId] = useState<string | null>(null);

  useEffect(() => {
    if (!t) { setStage('error'); setErrMsg('Missing session token (t).'); return; }
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/v1/payments/demo/session?t=${encodeURIComponent(t)}`, { cache: 'no-store' });
        const json = await res.json().catch(() => null);
        if (!alive) return;
        if (!res.ok || !json?.success) { setStage('error'); setErrMsg(json?.error?.message ?? 'Demo session not found or expired.'); return; }
        setSession(json.data);
        setStage(json.data?.payable ? 'pay' : 'done'); // already processed → show done-ish state
      } catch {
        if (alive) { setStage('error'); setErrMsg('Could not reach the payment gateway.'); }
      }
    })();
    return () => { alive = false; };
  }, [t]);

  const confirm = async () => {
    setStage('processing');
    try {
      const res = await fetch('/api/v1/payments/demo/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ t }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) { setStage('failed'); setErrMsg(json?.error?.message ?? 'Gateway declined the transaction.'); return; }
      setTranId(t);
      setStage('done');
    } catch {
      setStage('failed');
      setErrMsg('Network error while confirming the demo payment.');
    }
  };

  const wrap = (children: React.ReactNode) => (
    <div className="mx-auto flex max-w-lg flex-col px-4 py-10 sm:py-14">{children}</div>
  );

  if (stage === 'loading') {
    return wrap(<div className="flex flex-col items-center gap-3 py-16 text-slate-400"><Loader2 className="h-7 w-7 animate-spin" /><p className="text-sm">Contacting demo gateway…</p></div>);
  }

  if (stage === 'error') {
    return wrap(
      <div className="rounded-2xl border border-red-100 bg-white p-8 text-center shadow-card">
        <XCircle className="mx-auto h-12 w-12 text-red-500" strokeWidth={1.5} />
        <h1 className="mt-3 text-lg font-extrabold text-slate-800">Checkout unavailable</h1>
        <p className="mt-1 text-sm text-slate-500">{errMsg}</p>
        <Link href="/portal/student/invoices" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-brand-600 hover:underline"><ArrowLeft size={15} /> Back to My Invoices</Link>
      </div>,
    );
  }

  if (stage === 'done') {
    return wrap(
      <div className="rounded-2xl border border-emerald-100 bg-white p-8 text-center shadow-card">
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" strokeWidth={1.5} />
        <h1 className="mt-3 text-xl font-black text-slate-800">Payment successful</h1>
        <p className="mt-1 text-sm text-slate-500">Your demo payment was verified instantly through the gateway webhook — invoice & ledger are updated.</p>
        <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-[12px] text-slate-500">
          <p><span className="font-semibold text-slate-600">Invoice:</span> {session?.invoiceNo ?? '—'}</p>
          <p className="mt-0.5"><span className="font-semibold text-slate-600">Amount:</span> {formatBDT(session?.amount ?? 0)}</p>
          <p className="mt-0.5 font-mono"><span className="font-sans font-semibold text-slate-600">Tran ID:</span> {tranId ?? t}</p>
        </div>
        <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-600">Demo transaction — no real money moved</p>
        <Link href="/portal/student/payments" className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-6 text-sm font-bold text-white hover:bg-brand-700">View My Payments <span aria-hidden>→</span></Link>
      </div>,
    );
  }

  if (stage === 'failed') {
    return wrap(
      <div className="rounded-2xl border border-red-100 bg-white p-8 text-center shadow-card">
        <XCircle className="mx-auto h-12 w-12 text-red-500" strokeWidth={1.5} />
        <h1 className="mt-3 text-lg font-extrabold text-slate-800">Transaction failed</h1>
        <p className="mt-1 text-sm text-slate-500">{errMsg}</p>
        <Button className="mt-5" onClick={() => setStage('pay')}>Try again</Button>
      </div>,
    );
  }

  // stage === 'pay' | 'processing'
  const processing = stage === 'processing';
  return wrap(
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-popover">
      {/* Gateway header */}
      <div className="flex items-center justify-between gap-3 bg-sidebar-950 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-400 font-black text-sidebar-950">D</span>
          <div>
            <p className="text-[13px] font-extrabold leading-tight text-white">Demo Payment Gateway</p>
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-amber-400">Secured by DemoPG • 256-bit SSL</p>
          </div>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.16em] text-amber-300 ring-1 ring-inset ring-amber-400/40"><FlaskConical size={11} /> Test mode</span>
      </div>
      {/* Order summary */}
      <div className="border-b border-slate-100 px-5 py-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Merchant</p>
        <p className="text-[13px] font-semibold text-slate-700">Hostel Management System — Student dues</p>
        <div className="mt-3 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="truncate text-[11px] text-slate-400">{session?.studentName ?? 'Student'} · Invoice <span className="font-mono text-slate-600">{session?.invoiceNo}</span></p>
            <p className="mt-0.5 text-3xl font-black tabular-nums tracking-tight text-slate-800">{formatBDT(session?.amount ?? 0)}</p>
          </div>
          <ShieldCheck className="shrink-0 text-emerald-500" size={30} strokeWidth={1.6} />
        </div>
      </div>
      {/* Method tabs (cosmetic) */}
      <div className="flex gap-2 px-5 pt-4">
        {TABS.map((tOpt) => {
          const Icon = tOpt.icon;
          const active = tab === tOpt.key;
          return (
            <button key={tOpt.key} onClick={() => setTab(tOpt.key)} className={`flex flex-1 flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[10px] font-bold transition-colors ${active ? 'border-brand-500 bg-brand-50 text-brand-700 ring-1 ring-brand-500' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>
              <Icon size={18} strokeWidth={1.7} />{tOpt.label}
            </button>
          );
        })}
      </div>
      <p className="mx-5 mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[10.5px] leading-snug text-slate-500">{TABS.find((x) => x.key === tab)?.hint}</p>
      {/* Pay */}
      <div className="px-5 pb-5 pt-4">
        <button
          onClick={confirm}
          disabled={processing}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-[15px] font-extrabold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-60"
        >
          {processing ? <><Loader2 className="h-5 w-5 animate-spin" /> Processing…</> : <><Lock size={17} /> Pay {formatBDT(session?.amount ?? 0)} (DEMO)</>}
        </button>
        <Link href="/portal/student/invoices" className="mt-2.5 block text-center text-[11px] font-semibold text-slate-400 hover:text-slate-600">Cancel &amp; return to invoices</Link>
        <p className="mt-3 text-center text-[9px] font-bold uppercase tracking-[0.2em] text-slate-300">DemoPG checkout · sandbox — no real money is charged</p>
      </div>
    </div>,
  );
}
