import type { Metadata } from 'next';
import { AccountingPage } from '@/components/pages/admin/accounting';

export const metadata: Metadata = { title: 'হিসাব / লেজার' };

export default function Page() {
  return <AccountingPage />;
}
