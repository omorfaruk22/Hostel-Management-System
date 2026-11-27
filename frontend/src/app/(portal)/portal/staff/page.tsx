import type { Metadata } from 'next';
import { StaffOverviewPage } from '@/components/pages/portal/staff';

export const metadata: Metadata = { title: 'ওভারভিউ' };

export default function Page() {
  return <StaffOverviewPage />;
}
