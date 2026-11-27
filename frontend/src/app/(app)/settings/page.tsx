import type { Metadata } from 'next';
import { SettingsPage } from '@/components/pages/admin/settings';

export const metadata: Metadata = { title: 'সেটিংস' };

export default function Page() {
  return <SettingsPage />;
}
