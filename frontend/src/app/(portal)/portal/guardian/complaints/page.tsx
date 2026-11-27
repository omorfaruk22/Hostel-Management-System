import type { Metadata } from 'next';
import { GuardianComplaintsPage } from '@/components/pages/portal/guardian';

export const metadata: Metadata = { title: 'Complaint' };

export default function Page() {
  return <GuardianComplaintsPage />;
}
