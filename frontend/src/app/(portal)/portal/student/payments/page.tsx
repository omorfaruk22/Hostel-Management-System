import type { Metadata } from 'next';
import { StudentPaymentsPage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'আমার পেমেন্ট' };

export default function Page() {
  return <StudentPaymentsPage />;
}
