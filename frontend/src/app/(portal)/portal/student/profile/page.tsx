import type { Metadata } from 'next';
import { StudentProfilePage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'প্রোফাইল' };

export default function Page() {
  return <StudentProfilePage />;
}
