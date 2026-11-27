import type { Metadata } from 'next';
import { NoticesPage } from '@/components/pages/admin/notices';

export const metadata: Metadata = { title: 'Notice Board' };

export default function Page() {
  return <NoticesPage />;
}
