import type { Metadata } from 'next';
import { StudentInvoicesPage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'আমার ইনভয়েস' };

export default function Page() {
  return <StudentInvoicesPage />;
}
