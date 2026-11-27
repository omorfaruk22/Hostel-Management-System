import type { Metadata } from 'next';
import { RolesPage } from '@/components/pages/admin/roles';

export const metadata: Metadata = { title: 'ভূমিকা ও অনুমতি' };

export default function Page() {
  return <RolesPage />;
}
