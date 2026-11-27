import type { Metadata } from 'next';
import { GuardianPaymentsPage } from '@/components/pages/portal/guardian';

export const metadata: Metadata = { title: 'পেমেন্ট' };

export default function Page() {
  return <GuardianPaymentsPage />;
}
