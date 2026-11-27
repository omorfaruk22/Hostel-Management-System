import type { Metadata } from 'next';
import { StaffProfilePage } from '@/components/pages/portal/staff';

export const metadata: Metadata = { title: 'Profile' };

export default function Page() {
  return <StaffProfilePage />;
}
