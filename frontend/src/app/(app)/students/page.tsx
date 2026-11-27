import type { Metadata } from 'next';
import { StudentsPage } from '@/components/pages/admin/students';

export const metadata: Metadata = { title: 'Students' };

export default function Page() {
  return <StudentsPage />;
}
