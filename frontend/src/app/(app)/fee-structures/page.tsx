import type { Metadata } from 'next';
import { FeeStructuresPage } from '@/components/pages/admin/fee-structures';

export const metadata: Metadata = { title: 'ফি কাঠামো' };

export default function Page() {
  return <FeeStructuresPage />;
}
