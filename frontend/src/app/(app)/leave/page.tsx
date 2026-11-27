import type { Metadata } from 'next';
import { LeavePage } from '@/components/pages/admin/leave';

export const metadata: Metadata = { title: 'Leave Application' };

export default function Page() {
  return <LeavePage />;
}
