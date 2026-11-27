import type { Metadata } from 'next';
import { NoticesPage } from '@/components/pages/admin/notices';

export const metadata: Metadata = { title: 'নোটিশ বোর্ড' };

export default function Page() {
  return <NoticesPage />;
}
