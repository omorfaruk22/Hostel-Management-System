import type { Metadata } from 'next';
import { SettingsProfilePage } from '@/components/pages/admin/settings-profile';

export const metadata: Metadata = { title: 'প্রোফাইল' };

export default function Page() {
  return <SettingsProfilePage />;
}
