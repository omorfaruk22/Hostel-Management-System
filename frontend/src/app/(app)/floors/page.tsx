import type { Metadata } from 'next';
import { FloorsPage } from '@/components/pages/admin/floors';

export const metadata: Metadata = { title: 'তলাসমূহ' };

export default function Page() {
  return <FloorsPage />;
}
