import type { Metadata } from 'next';
import { GuardianOverviewPage } from '@/components/pages/portal/guardian';

export const metadata: Metadata = { title: 'ওভারভিউ' };

export default function Page() {
  return <GuardianOverviewPage />;
}
