import type { Metadata } from 'next';
import { StaffAttendancePage } from '@/components/pages/portal/staff';

export const metadata: Metadata = { title: 'উপস্থিতি' };

export default function Page() {
  return <StaffAttendancePage />;
}
