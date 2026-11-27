import type { Metadata } from 'next';
import { BranchesPage } from '@/components/pages/admin/branches';

export const metadata: Metadata = { title: 'শাখাসমূহ' };

export default function Page() {
  return <BranchesPage />;
}
