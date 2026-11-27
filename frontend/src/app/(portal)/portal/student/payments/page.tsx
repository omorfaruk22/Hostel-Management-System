import type { Metadata } from 'next';
import { StudentPaymentsPage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'My Payments' };

export default function Page() {
  return <StudentPaymentsPage />;
}
