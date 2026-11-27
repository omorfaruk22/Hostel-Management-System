import type { Metadata } from 'next';
import { FeeStructuresPage } from '@/components/pages/admin/fee-structures';

export const metadata: Metadata = { title: 'Fee Structures' };

export default function Page() {
  return <FeeStructuresPage />;
}
