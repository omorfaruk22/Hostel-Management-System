import type { Metadata } from 'next';
import { SettingsSecurityPage } from '@/components/pages/admin/settings-security';

export const metadata: Metadata = { title: 'পাসওয়ার্ড পরিবর্তন' };

export default function Page() {
  return <SettingsSecurityPage />;
}
