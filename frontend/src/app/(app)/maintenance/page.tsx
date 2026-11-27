import type { Metadata } from 'next';
import { MaintenancePage } from '@/components/pages/admin/maintenance';

export const metadata: Metadata = { title: 'রক্ষণাবেক্ষণ' };

export default function Page() {
  return <MaintenancePage />;
}
