import type { Metadata } from 'next';
import { StaffComplaintsPage } from '@/components/pages/portal/staff';

export const metadata: Metadata = { title: 'Complaint' };

export default function Page() {
  return <StaffComplaintsPage />;
}
