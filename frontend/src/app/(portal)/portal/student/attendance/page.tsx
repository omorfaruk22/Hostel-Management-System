import type { Metadata } from 'next';
import { StudentAttendancePage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'Attendance' };

export default function Page() {
  return <StudentAttendancePage />;
}
