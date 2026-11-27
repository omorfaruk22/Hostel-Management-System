import type { Metadata } from 'next';
import { PayrollPage } from '@/components/pages/admin/payroll';

export const metadata: Metadata = { title: 'বেতন' };

export default function Page() {
  return <PayrollPage />;
}
