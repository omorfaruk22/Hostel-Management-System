'use client';

import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { api, ApiRequestError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Button, Card, Input, Field } from '@/components/ui/core';

export function SettingsSecurityPage() {
  const toast = useToast();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (newPassword.length < 8) { toast('error', 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে'); return; }
    if (!/[A-Z]/.test(newPassword) || !/\d/.test(newPassword)) { toast('error', 'পাসওয়ার্ডে অন্তত একটি বড় হাতের অক্ষর ও একটি সংখ্যা থাকতে হবে'); return; }
    if (newPassword !== confirm) { toast('error', 'নিশ্চিতকরণ পাসওয়ার্ড মেলেনি'); return; }
    setBusy(true);
    try {
      await api.post('/users/change-password', { oldPassword, newPassword });
      toast('success', 'পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে');
      setOldPassword(''); setNewPassword(''); setConfirm('');
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'পরিবর্তন ব্যর্থ — বর্তমান পাসওয়ার্ড সঠিক কিনা যাচাই করুন');
    } finally { setBusy(false); }
  };

  return (
    <div className="max-w-md space-y-4">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><KeyRound size={20} className="text-brand-600" /> পাসওয়ার্ড পরিবর্তন</h1>
        <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">কমপক্ষে ৮ অক্ষর, একটি বড় হাতের অক্ষর ও একটি সংখ্যা</p>
      </div>
      <Card className="p-6 space-y-4">
        <Field label="বর্তমান পাসওয়ার্ড" required><Input type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} autoComplete="current-password" /></Field>
        <Field label="নতুন পাসওয়ার্ড" required><Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" /></Field>
        <Field label="নতুন পাসওয়ার্ড নিশ্চিত করুন" required><Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" onKeyDown={(e) => e.key === 'Enter' && submit()} /></Field>
        <Button className="w-full" loading={busy} onClick={submit}><KeyRound size={16} /> পাসওয়ার্ড পরিবর্তন করুন</Button>
      </Card>
    </div>
  );
}
