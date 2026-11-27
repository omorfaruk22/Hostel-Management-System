import type { Metadata } from 'next';
import { AttendancePage } from '@/components/pages/admin/attendance';

export const metadata: Metadata = { title: 'উপস্থিতি' };

export default function Page() {
  return <AttendancePage />;
}
