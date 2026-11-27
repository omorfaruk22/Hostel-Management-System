import type { Metadata } from 'next';
import { StudentsPage } from '@/components/pages/admin/students';

export const metadata: Metadata = { title: 'শিক্ষার্থী' };

export default function Page() {
  return <StudentsPage />;
}
