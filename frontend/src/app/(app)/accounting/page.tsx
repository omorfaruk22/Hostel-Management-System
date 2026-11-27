import type { Metadata } from 'next';
import { AccountingPage } from '@/components/pages/admin/accounting';

export const metadata: Metadata = { title: 'Accounting / Ledger' };

export default function Page() {
  return <AccountingPage />;
}
