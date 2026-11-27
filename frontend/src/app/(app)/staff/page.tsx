import type { Metadata } from 'next';
import { StaffPage } from '@/components/pages/admin/staff';

export const metadata: Metadata = { title: 'স্টাফ' };

export default function Page() {
  return <StaffPage />;
}
