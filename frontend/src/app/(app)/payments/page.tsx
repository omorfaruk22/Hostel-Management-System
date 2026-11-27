import type { Metadata } from 'next';
import { PaymentsPage } from '@/components/pages/admin/payments';

export const metadata: Metadata = { title: 'Payments' };

export default function Page() {
  return <PaymentsPage />;
}
