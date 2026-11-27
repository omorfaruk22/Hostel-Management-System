import type { Metadata } from 'next';
import { StaffProfilePage } from '@/components/pages/portal/staff';

export const metadata: Metadata = { title: 'প্রোফাইল' };

export default function Page() {
  return <StaffProfilePage />;
}
