import type { Metadata } from 'next';
import { InvoicesPage } from '@/components/pages/admin/invoices';

export const metadata: Metadata = { title: 'ইনভয়েস' };

export default function Page() {
  return <InvoicesPage />;
}
