import type { Metadata } from 'next';
import { AllocationsPage } from '@/components/pages/admin/allocations';

export const metadata: Metadata = { title: 'Room Allocation' };

export default function Page() {
  return <AllocationsPage />;
}
