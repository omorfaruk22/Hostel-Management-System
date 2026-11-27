import type { Metadata } from 'next';
import { UsersPage } from '@/components/pages/admin/users';

export const metadata: Metadata = { title: 'ব্যবহারকারী' };

export default function Page() {
  return <UsersPage />;
}
