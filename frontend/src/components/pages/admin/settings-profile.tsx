'use client';

import { UserRound, Mail, Phone, ShieldCheck, Building2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Card, Badge } from '@/components/ui/core';
import Link from 'next/link';

export function SettingsProfilePage() {
  const { user, branches, branch } = useAuth();
  if (!user) return null;
  const myBranches = branches.filter((b) => (user.assignedBranches ?? []).includes(b._id));
  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><UserRound size={20} className="text-brand-600" /> আমার প্রোফাইল</h1>
        <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">আপনার অ্যাকাউন্টের তথ্য</p>
      </div>
      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-5">
          <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-800 text-3xl font-black text-white">{(user.name || 'U').charAt(0).toUpperCase()}</span>
          <div>
            <p className="text-xl font-black text-slate-800 dark:text-slate-100">{user.name}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <Badge tone="violet"><ShieldCheck size={11} /> {user.roleSlug}</Badge>
              {user.mustChangePassword && <Badge tone="amber">পাসওয়ার্ড পরিবর্তন আবশ্যক</Badge>}
            </div>
          </div>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl border border-slate-100 dark:border-slate-700 p-4"><Mail size={17} className="text-slate-400" /><div><p className="text-[10px] font-bold uppercase text-slate-400">ইমেইল</p><p className="text-[13px] font-semibold">{user.email}</p></div></div>
          <div className="flex items-center gap-3 rounded-xl border border-slate-100 dark:border-slate-700 p-4"><Phone size={17} className="text-slate-400" /><div><p className="text-[10px] font-bold uppercase text-slate-400">ফোন</p><p className="text-[13px] font-semibold">{user.phone || '—'}</p></div></div>
        </div>
        <div className="mt-4 rounded-xl border border-slate-100 dark:border-slate-700 p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1.5"><Building2 size={12} /> নির্ধারিত শাখা</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {myBranches.length > 0 ? myBranches.map((b) => <Badge key={b._id} tone="teal">{b.name} ({b.code})</Badge>) : <span className="text-[13px] text-slate-500">সব শাখা (সুপার এডমিন)</span>}
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <Link href="/settings/security" className="text-[13px] font-bold text-brand-600 hover:underline">পাসওয়ার্ড পরিবর্তন করুন →</Link>
        </div>
      </Card>
    </div>
  );
}
