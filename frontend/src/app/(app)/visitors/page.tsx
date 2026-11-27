import type { Metadata } from 'next';
import { VisitorsPage } from '@/components/pages/admin/visitors';

export const metadata: Metadata = { title: 'পরিদর্শক' };

export default function Page() {
  return <VisitorsPage />;
}
