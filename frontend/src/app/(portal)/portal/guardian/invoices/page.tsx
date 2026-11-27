import type { Metadata } from 'next';
import { GuardianInvoicesPage } from '@/components/pages/portal/guardian';

export const metadata: Metadata = { title: 'Invoice' };

export default function Page() {
  return <GuardianInvoicesPage />;
}
