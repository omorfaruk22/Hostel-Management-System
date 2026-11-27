import type { Metadata } from 'next';
import { BuildingsPage } from '@/components/pages/admin/buildings';

export const metadata: Metadata = { title: 'Buildings' };

export default function Page() {
  return <BuildingsPage />;
}
