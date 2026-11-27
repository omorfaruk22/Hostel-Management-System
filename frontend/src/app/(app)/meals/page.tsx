import type { Metadata } from 'next';
import { MealsPage } from '@/components/pages/admin/meals';

export const metadata: Metadata = { title: 'মিল ম্যানেজমেন্ট' };

export default function Page() {
  return <MealsPage />;
}
