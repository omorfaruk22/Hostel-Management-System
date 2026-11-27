import type { Metadata } from 'next';
import { GuardianNoticesPage } from '@/components/pages/portal/guardian';

export const metadata: Metadata = { title: 'নোটিশ' };

export default function Page() {
  return <GuardianNoticesPage />;
}
