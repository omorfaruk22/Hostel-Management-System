import type { Metadata } from 'next';
import { StudentOverviewPage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'ওভারভিউ' };

export default function Page() {
  return <StudentOverviewPage />;
}
