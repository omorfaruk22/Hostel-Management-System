import type { Metadata } from 'next';
import { ComplaintsPage } from '@/components/pages/admin/complaints';

export const metadata: Metadata = { title: 'Complaint' };

export default function Page() {
  return <ComplaintsPage />;
}
