import type { Metadata } from 'next';
import { MaintenancePage } from '@/components/pages/admin/maintenance';

export const metadata: Metadata = { title: 'Maintenance' };

export default function Page() {
  return <MaintenancePage />;
}
