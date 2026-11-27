import type { Metadata } from 'next';
import { StaffAttendancePage } from '@/components/pages/portal/staff';

export const metadata: Metadata = { title: 'Attendance' };

export default function Page() {
  return <StaffAttendancePage />;
}
