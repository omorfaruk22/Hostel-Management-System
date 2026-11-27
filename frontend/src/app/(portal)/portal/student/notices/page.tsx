import type { Metadata } from 'next';
import { StudentNoticesPage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'নোটিশ' };

export default function Page() {
  return <StudentNoticesPage />;
}
