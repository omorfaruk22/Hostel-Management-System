'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BedDouble, BadgeDollarSign, UtensilsCrossed, CalendarClock, CheckCircle2, Megaphone, Phone, ArrowRight, Building2, MapPin } from 'lucide-react';
import { api } from '@/lib/api';
import { Card, Badge } from '@/components/ui/core';
const bdt = (n: number) => `৳${Math.round(Number(n || 0)).toLocaleString('en-IN')}`;

export interface CostGuideData {
  monthly: Array<{ name: string; category: string; amount: number; description: string; branchName: string | null; dueDay: number | null; graceDays: number | null }>;
  oneTime: Array<{ name: string; category: string; amount: number; description: string; branchName: string | null }>;
  mealPlans: Array<{ name: string; mealsPerDay: number; pricePerDay: number; estimatedMonthly: number; branchName: string | null }>;
  roomRent: { min: number; max: number } | null;
  monthlyFrom: number | null;
  dueDay: number;
  graceDays: number;
  branches: Array<{
    _id: string; name: string; code?: string; type?: string; city?: string; district?: string;
    monthly: Array<{ name: string; category: string; amount: number; branchName: string | null; dueDay: number | null; graceDays: number | null }>;
    oneTime: Array<{ name: string; category: string; amount: number; branchName: string | null }>;
    monthlyFrom: number | null;
    roomRent: { min: number; max: number } | null;
    priced: boolean;
  }>;
  unpricedBranches?: Array<{ _id: string; name: string; code?: string; city?: string; type?: string }>;
}

function useCostGuide() {
  const [data, setData] = useState<CostGuideData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    api.get<CostGuideData>('/public/cost-guide').then((d) => { if (alive) setData(d); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);
  return { data, failed };
}

const categoryLabel: Record<string, string> = {
  monthly_rent: 'Bed / room rent',
  meal: 'Meal',
  utility: 'Utility',
  admission: 'Admission',
  security_deposit: 'Security deposit',
  late_fee: 'Late fee',
  other: 'Other',
};

function branchTag(name: string | null) {
  return name ? <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">{name}</span> : null;
}

/** Compact monthly-expense checklist — used in student & guardian portals. */
export function CostGuidePanel() {
  const { data, failed } = useCostGuide();
  if (failed) return <p className="text-[13px] text-slate-400">Cost details unavailable right now — please check with the hostel office.</p>;
  if (!data) return <p className="animate-pulse text-[13px] text-slate-400">Loading cost guide…</p>;
  const mealIncluded = data.monthly.some((m) => /মিল|meal/i.test(m.name));
  return (
    <div className="space-y-3 text-[13px]">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-slate-500">Monthly expense at a glance:</p>
        {data.monthlyFrom != null && <p className="text-xl font-black text-brand-700 dark:text-brand-400">from {bdt(data.monthlyFrom)}<span className="text-[11px] font-bold text-slate-400">/month</span></p>}
      </div>
      <ul className="divide-y divide-slate-100 dark:divide-slate-700/50 rounded-xl border border-slate-100 dark:border-slate-700/60">
        {data.monthly.map((f, i) => (
          <li key={i} className="flex items-center justify-between gap-3 px-3 py-2">
            <span className="flex items-center gap-2"><BadgeDollarSign size={13} className="text-brand-500" /><span className="font-semibold text-slate-700 dark:text-slate-200">{f.name}</span>{branchTag(f.branchName)}</span>
            <span className="tabular-nums font-bold text-slate-800 dark:text-slate-100">{bdt(f.amount)}<span className="text-[10px] font-semibold text-slate-400">/mo</span></span>
          </li>
        ))}
        {data.monthly.length === 0 && <li className="px-3 py-3 text-slate-400">Monthly fee not configured yet — contact the office.</li>}
        {(data.unpricedBranches ?? []).map((b) => (
          <li key={b._id} className="flex items-center justify-between gap-3 bg-amber-50/60 px-3 py-2">
            <span className="flex items-center gap-2"><BadgeDollarSign size={13} className="text-amber-500" /><span className="font-semibold text-slate-600 dark:text-slate-300">{b.name}</span></span>
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">Contact office</span>
          </li>
        ))}
        {data.roomRent && (
          <li className="flex items-center justify-between gap-3 px-3 py-2">
            <span className="flex items-center gap-2"><BedDouble size={13} className="text-brand-500" /><span className="font-semibold text-slate-700 dark:text-slate-200">Bed / room rent range</span></span>
            <span className="tabular-nums font-bold text-slate-800 dark:text-slate-100">{bdt(data.roomRent.min)} – {bdt(data.roomRent.max)}</span>
          </li>
        )}
      </ul>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400"><UtensilsCrossed size={12} /> Meals</p>
          {data.mealPlans.length > 0 ? (
            <ul className="mt-1.5 space-y-1">
              {data.mealPlans.map((m, i) => (
                <li key={i} className="flex items-center justify-between gap-2"><span>{m.name} ({m.mealsPerDay} বেলা/day)</span><span className="tabular-nums font-bold">{bdt(m.pricePerDay)}/day ≈ {bdt(m.estimatedMonthly)}/mo</span></li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-[12px] text-slate-500">{mealIncluded ? 'Meals are included in the monthly fee above.' : 'Ask the office for the current meal plan rate.'}</p>
          )}
        </div>
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400"><CalendarClock size={12} /> Payment timing</p>
          <p className="mt-1.5 text-[12px] text-slate-500">Monthly fee falls due on day <strong>{data.dueDay}</strong>, usually with <strong>{data.graceDays} days</strong> grace. Late fees may apply afterwards.</p>
          {data.oneTime.length > 0 && (
            <ul className="mt-1.5 space-y-1 border-t border-slate-200 dark:border-slate-700 pt-1.5">
              {data.oneTime.map((f, i) => (
                <li key={i} className="flex items-center justify-between gap-2"><span>{categoryLabel[f.category] ?? f.name}{f.branchName ? ` (${f.branchName})` : ''} — one time</span><span className="tabular-nums font-bold">{bdt(f.amount)}</span></li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className="text-[10px] leading-snug text-slate-400">Official rack rates from the hostel office — branch-wise. Admission &amp; security deposit vary by branch; contact the office before you apply. Actual invoice is generated per student.</p>
    </div>
  );
}

/** Slim, ad-like highlight strip for the public home hero area. */
export function CostGuideAdStrip() {
  const { data } = useCostGuide();
  if (!data || data.monthlyFrom == null) return null;
  return (
    <div className="border-b border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-1.5 px-4 py-2.5 text-center sm:px-6">
        <p className="flex items-center gap-2 text-[13px] font-extrabold text-amber-950"><Megaphone size={15} className="shrink-0" /> মাসিক খরচ মাত্র {bdt(data.monthlyFrom)} থেকে — বিছানা + মিল + থাকা সবই পরিষ্কার হিসাব!</p>
        <Link href="#cost-guide" className="flex items-center gap-1 text-[12px] font-black uppercase tracking-wide text-amber-900 underline decoration-amber-700/40 underline-offset-2 hover:text-amber-950">খরচের হিসাব দেখুন <ArrowRight size={13} /></Link>
      </div>
    </div>
  );
}

/** Full ad-style cost transparency section for the public home page. */
export function CostGuideSection() {
  const { data, failed } = useCostGuide();
  if (failed) return null;
  if (!data) return <div className="mx-auto max-w-6xl px-4 py-6 text-center text-sm text-slate-400">Loading cost guide…</div>;
  const mealIncluded = data.monthly.some((m) => /মিল|meal/i.test(m.name));
  const admissionItem = data.oneTime.find((f) => f.category === 'admission');
  const depositItem = data.oneTime.find((f) => f.category === 'security_deposit');
  return (
    <section id="cost-guide" className="scroll-mt-20 border-y border-brand-100 bg-gradient-to-br from-brand-50 via-white to-teal-50 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-brand-600"><Megaphone size={13} /> অফিসিয়াল রেট কার্ড</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">মাসিক খরচ — কত লাগবে, কী কী খরচ?</h2>
            <p className="mt-2 text-slate-500">No surprises. Bed rent, meals and fees — exactly what the hostel office charges. Branch-wise official rates, updated by the office.</p>
          </div>
          <Link href="/contact" className="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-white px-5 py-3 text-sm font-bold text-brand-800 shadow-sm hover:border-brand-300"><Phone size={15} /> Office: ask for today’s seat &amp; rate</Link>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-5">
          {/* Price card */}
          <div className="relative overflow-hidden rounded-3xl border-2 border-brand-600 bg-white p-6 shadow-popover lg:col-span-2">
            <span className="absolute right-0 top-0 rounded-bl-2xl bg-brand-600 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-white">Most popular</span>
            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">মাসিক প্যাকেজ</p>
            {data.monthlyFrom != null ? (
              <p className="mt-3 flex items-end gap-2"><span className="text-5xl font-black tabular-nums tracking-tight text-brand-700 sm:text-6xl">{bdt(data.monthlyFrom)}</span><span className="pb-2 text-sm font-bold text-slate-400">/ মাস থেকে</span></p>
            ) : (
              <p className="mt-4 text-xl font-black text-slate-700">রেট জানতে অফিসে যোগাযোগ করুন</p>
            )}
            <ul className="mt-5 space-y-2.5 text-[13px]">
              {data.monthly.map((f, i) => (
                <li key={i} className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><CheckCircle2 size={15} className="text-emerald-500" />{f.name}{f.branchName ? <span className="text-[10px] font-semibold text-slate-400">({f.branchName})</span> : null}</span><span className="tabular-nums font-extrabold text-slate-800">{bdt(f.amount)}</span></li>
              ))}
              {(data.unpricedBranches ?? []).map((b) => (
                <li key={b._id} className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><CheckCircle2 size={15} className="text-amber-400" />{b.name}</span><span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">Contact office</span></li>
              ))}
              {data.roomRent && <li className="flex items-center gap-2 text-slate-600"><CheckCircle2 size={15} className="text-emerald-500" />Room rent range {bdt(data.roomRent.min)}–{bdt(data.roomRent.max)} রুম ক্যাটাগরি অনুযায়ী</li>}
            </ul>
            <div className="mt-6 rounded-2xl bg-brand-50 p-4 text-[12px] leading-relaxed text-brand-900"><strong>মাস শেষে হিসাব মিলবে!</strong> Invoice issued on day {data.dueDay}, grace {data.graceDays} days. Pay via bKash/Nagad/bank or the demo checkout.</div>
          </div>

          {/* Breakdown card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
            <p className="flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-wide text-slate-500"><BadgeDollarSign size={15} className="text-brand-600" /> এক নজরে খরচের হিসাব</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400"><UtensilsCrossed size={12} /> খাবার (মিল)</p>
                {data.mealPlans.length > 0 ? (
                  <ul className="mt-1.5 space-y-1.5 text-[13px]">
                    {data.mealPlans.map((m, i) => (
                      <li key={i} className="rounded-lg bg-slate-50 px-3 py-2"><span className="font-bold text-slate-800">{m.name}</span><br /><span className="tabular-nums text-slate-500">{bdt(m.pricePerDay)}/দিন · ≈{bdt(m.estimatedMonthly)}/মাস</span></li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{mealIncluded ? 'মিল মাসিক ফি-র সাথেই অন্তর্ভুক্ত — আলাদা করে কিছু দিতে হবে না।' : 'বর্তমান মিল প্ল্যান রেট জানতে অফিস/অ্যাডমিনের সাথে যোগাযোগ করুন।'}</p>
                )}
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400"><BedDouble size={12} /> এককালীন খরচ (ভর্তি হলে)</p>
                {(admissionItem || depositItem) ? (
                  <ul className="mt-1.5 space-y-1.5 text-[13px]">
                    {admissionItem && <li className="rounded-lg bg-slate-50 px-3 py-2">ভর্তি ফি (admission)<br /><span className="tabular-nums font-extrabold text-slate-800">{bdt(admissionItem.amount)}</span></li>}
                    {depositItem && <li className="rounded-lg bg-slate-50 px-3 py-2">সিকিউরিটি ডিপোজিট (ফেরতযোগ্য)<br /><span className="tabular-nums font-extrabold text-slate-800">{bdt(depositItem.amount)}</span></li>}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">Admission ফি ও সিকিউরিটি ডিপোজিট ব্রাঞ্চ অনুযায়ী ভিন্ন — ভর্তির আগে অফিসে জেনে নিন। (বর্তমানে সার্বজনীন রেট প্রকাশিত নেই)</p>
                )}
              </div>
            </div>
            <div className="mt-4 rounded-2xl border border-dashed border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Sample monthly invoice</p>
              <table className="mt-2 w-full text-[13px]">
                <tbody className="divide-y divide-slate-100">
                  {data.monthly.map((f, i) => (
                    <tr key={i}><td className="py-1.5 text-slate-600">{categoryLabel[f.category] ?? f.name}{f.branchName ? ` (${f.branchName})` : ''}</td><td className="py-1.5 text-right tabular-nums font-bold">{bdt(f.amount)}</td></tr>
                  ))}
                </tbody>
                <tfoot><tr className="border-t-2 border-slate-200"><td className="pt-2 font-extrabold text-slate-800">মোট (reference)</td><td className="pt-2 text-right tabular-nums font-black text-brand-700">{bdt(data.monthly.reduce((s, f) => s + f.amount, 0))}</td></tr></tfoot>
              </table>
              <p className="mt-1.5 text-[10px] text-slate-400">Actual invoice may differ per student (seat type, meal count, late fee). Due day {data.dueDay}.</p>
            </div>
            <p className="mt-4 text-[10px] leading-snug text-slate-400">Rates set by the hostel office per branch and can change with notice. This is transparency info, not a legal quote. Person-specific dues appear only in the student/guardian portal after login.</p>
          </div>
        </div>

        {/* Per-branch detail cards */}
        <div className="mt-10">
          <p className="flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-[0.15em] text-brand-800"><Building2 size={15} /> প্রতিটা branch-এর খরচের হিসাব</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.branches.map((b) => (
              <div key={b._id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-popover">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-extrabold leading-snug text-slate-800">{b.name}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400"><MapPin size={11} />{[b.city, b.code, b.type === 'boys' ? 'Boys' : b.type === 'girls' ? 'Girls' : 'Mixed'].filter(Boolean).join(' · ')}</p>
                  </div>
                  {b.priced
                    ? <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-emerald-800">Rate published</span>
                    : <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-amber-800">Contact office</span>}
                </div>
                <ul className="mt-3 flex-1 space-y-1.5 text-[12px]">
                  {b.priced
                    ? b.monthly.map((f, i) => (
                        <li key={i} className="flex items-center justify-between gap-2"><span className="text-slate-600">{f.name}</span><span className="tabular-nums font-bold text-slate-800">{bdt(f.amount)}<span className="text-[9px] text-slate-400">/mo</span></span></li>
                      ))
                    : <li className="leading-snug text-slate-500">মাসিক ফি প্রকাশিত নেই — <a href="/contact" className="font-bold text-brand-700 hover:underline">অফিস থেকে জানুন</a></li>}
                  {b.roomRent && <li className="flex items-center justify-between gap-2"><span className="text-slate-600">Room rent range</span><span className="tabular-nums font-bold text-slate-800">{bdt(b.roomRent.min)}–{bdt(b.roomRent.max)}</span></li>}
                  {(b.oneTime ?? []).length > 0
                    ? b.oneTime.map((f, i) => (
                        <li key={`ot-${i}`} className="flex items-center justify-between gap-2"><span className="text-slate-600">{categoryLabel[f.category] ?? f.name} <span className="text-[9px] text-slate-400">(one-time)</span></span><span className="tabular-nums font-bold text-slate-800">{bdt(f.amount)}</span></li>
                      ))
                    : <li className="flex items-center justify-between gap-2"><span className="text-slate-600">Admission / Deposit</span><span className="font-semibold text-amber-800">Contact office</span></li>}
                </ul>
                <p className="mt-3 border-t border-slate-100 pt-2 text-[10px] text-slate-400">{b.priced ? `মাসিক বিলঃ ${b.monthly[0]?.dueDay ?? 10} তারিখ${b.monthly[0]?.graceDays ? ` · grace ${b.monthly[0].graceDays} দিন` : ''}` : 'Rate: ব্রাঞ্চ অনুযায়ী, অফিসে কল করলে জানাবে'}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
