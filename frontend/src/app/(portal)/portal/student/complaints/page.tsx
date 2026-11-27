import type { Metadata } from 'next';
import { StudentComplaintsPage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'অভিযোগ' };

export default function Page() {
  return <StudentComplaintsPage />;
}
