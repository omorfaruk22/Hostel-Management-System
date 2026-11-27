import type { Metadata } from 'next';
import { GuardianInvoicesPage } from '@/components/pages/portal/guardian';

export const metadata: Metadata = { title: 'ইনভয়েস' };

export default function Page() {
  return <GuardianInvoicesPage />;
}
