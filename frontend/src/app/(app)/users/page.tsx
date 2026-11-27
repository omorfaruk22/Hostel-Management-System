import type { Metadata } from 'next';
import { UsersPage } from '@/components/pages/admin/users';

export const metadata: Metadata = { title: 'Users' };

export default function Page() {
  return <UsersPage />;
}
