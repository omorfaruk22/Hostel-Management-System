import type { Metadata } from 'next';
import { StudentComplaintsPage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'Complaint' };

export default function Page() {
  return <StudentComplaintsPage />;
}
