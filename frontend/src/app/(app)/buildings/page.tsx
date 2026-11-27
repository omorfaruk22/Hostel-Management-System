import type { Metadata } from 'next';
import { BuildingsPage } from '@/components/pages/admin/buildings';

export const metadata: Metadata = { title: 'ভবনসমূহ' };

export default function Page() {
  return <BuildingsPage />;
}
