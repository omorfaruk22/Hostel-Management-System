import type { Metadata } from 'next';
import { StudentLeavePage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'Leave Application' };

export default function Page() {
  return <StudentLeavePage />;
}
