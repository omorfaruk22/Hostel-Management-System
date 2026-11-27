import type { Metadata } from 'next';
import { AttendancePage } from '@/components/pages/admin/attendance';

export const metadata: Metadata = { title: 'Attendance' };

export default function Page() {
  return <AttendancePage />;
}
