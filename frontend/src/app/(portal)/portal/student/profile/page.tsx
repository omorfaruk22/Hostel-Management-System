import type { Metadata } from 'next';
import { StudentProfilePage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'Profile' };

export default function Page() {
  return <StudentProfilePage />;
}
