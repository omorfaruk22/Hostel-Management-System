import type { Metadata } from 'next';
import { AllocationsPage } from '@/components/pages/admin/allocations';

export const metadata: Metadata = { title: 'রুম বরাদ্দ' };

export default function Page() {
  return <AllocationsPage />;
}
