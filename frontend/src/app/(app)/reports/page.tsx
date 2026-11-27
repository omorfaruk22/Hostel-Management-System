import type { Metadata } from 'next';
import { ReportsPage } from '@/components/pages/admin/reports';

export const metadata: Metadata = { title: 'রিপোর্টসমূহ' };

export default function Page() {
  return <ReportsPage />;
}
