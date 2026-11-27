import type { Metadata } from 'next';
import { GuardianNoticesPage } from '@/components/pages/portal/guardian';

export const metadata: Metadata = { title: 'Notices' };

export default function Page() {
  return <GuardianNoticesPage />;
}
