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
    if (newPassword.length < 8) { toast('error', 'New password must be at least 8 characters'); return; }
    if (!/[A-Z]/.test(newPassword) || !/\d/.test(newPassword)) { toast('error', 'Password must include at least one uppercase letter and one number'); return; }
    if (newPassword !== confirm) { toast('error', 'Passwords do not match'); return; }
    setBusy(true);
    try {
      await api.post('/users/change-password', { oldPassword, newPassword });
      toast('success', 'Password changed successfully');
      setOldPassword(''); setNewPassword(''); setConfirm('');
    } catch (err) {
      toast('error', err instanceof ApiRequestError ? err.message : 'Change failed — check that your current password is correct');
    } finally { setBusy(false); }
  };

  return (
    <div className="max-w-md space-y-4">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2"><KeyRound size={20} className="text-brand-600" /> Change password</h1>
        <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">At least 8 characters, one uppercase letter and one number</p>
      </div>
      <Card className="p-6 space-y-4">
        <Field label="Current password" required><Input type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} autoComplete="current-password" /></Field>
        <Field label="New password" required><Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" /></Field>
        <Field label="Confirm new password" required><Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" onKeyDown={(e) => e.key === 'Enter' && submit()} /></Field>
        <Button className="w-full" loading={busy} onClick={submit}><KeyRound size={16} /> Change password</Button>
      </Card>
    </div>
  );
}
