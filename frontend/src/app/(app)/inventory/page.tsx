import type { Metadata } from 'next';
import { InventoryPage } from '@/components/pages/admin/inventory';

export const metadata: Metadata = { title: 'Inventory' };

export default function Page() {
  return <InventoryPage />;
}
