import type { Metadata } from 'next';
import { SettingsSecurityPage } from '@/components/pages/admin/settings-security';

export const metadata: Metadata = { title: 'Change password' };

export default function Page() {
  return <SettingsSecurityPage />;
}
