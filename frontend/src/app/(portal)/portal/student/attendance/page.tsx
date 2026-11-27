import type { Metadata } from 'next';
import { StudentAttendancePage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'উপস্থিতি' };

export default function Page() {
  return <StudentAttendancePage />;
}
