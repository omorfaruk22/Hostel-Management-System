import type { Metadata } from 'next';
import { NotificationsPage } from '@/components/pages/admin/notifications';

export const metadata: Metadata = { title: 'বিজ্ঞপ্তি' };

export default function Page() {
  return <NotificationsPage />;
}
