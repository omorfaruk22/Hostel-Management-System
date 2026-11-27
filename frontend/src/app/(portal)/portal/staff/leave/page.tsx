import type { Metadata } from 'next';
import { StaffLeavePage } from '@/components/pages/portal/staff';

export const metadata: Metadata = { title: 'Leave Application' };

export default function Page() {
  return <StaffLeavePage />;
}
