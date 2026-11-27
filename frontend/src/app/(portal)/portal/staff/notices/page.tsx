import type { Metadata } from 'next';
import { StaffNoticesPage } from '@/components/pages/portal/staff';

export const metadata: Metadata = { title: 'নোটিশ' };

export default function Page() {
  return <StaffNoticesPage />;
}
