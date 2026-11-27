import type { Metadata } from 'next';
import { RoomsPage } from '@/components/pages/admin/rooms';

export const metadata: Metadata = { title: 'রুমসমূহ' };

export default function Page() {
  return <RoomsPage />;
}
