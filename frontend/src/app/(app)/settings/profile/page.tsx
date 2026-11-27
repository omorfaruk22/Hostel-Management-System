import type { Metadata } from 'next';
import { SettingsProfilePage } from '@/components/pages/admin/settings-profile';

export const metadata: Metadata = { title: 'Profile' };

export default function Page() {
  return <SettingsProfilePage />;
}
