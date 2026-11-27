import type { Metadata } from 'next';
import { BedsPage } from '@/components/pages/admin/beds';

export const metadata: Metadata = { title: 'Beds' };

export default function Page() {
  return <BedsPage />;
}
