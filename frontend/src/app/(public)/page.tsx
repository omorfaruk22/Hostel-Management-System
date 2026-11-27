import type { Metadata } from 'next';
import { HomePage } from '@/components/pages/public/home';

export const metadata: Metadata = { title: 'Hostel Management System' };

export default function Page() {
  return <HomePage />;
}
