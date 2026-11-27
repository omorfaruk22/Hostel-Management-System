import type { Metadata } from 'next';
import { OutpassPage } from '@/components/pages/admin/outpass';

export const metadata: Metadata = { title: 'Outpass' };

export default function Page() {
  return <OutpassPage />;
}
