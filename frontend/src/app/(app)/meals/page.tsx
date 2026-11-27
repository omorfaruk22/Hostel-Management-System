import type { Metadata } from 'next';
import { MealsPage } from '@/components/pages/admin/meals';

export const metadata: Metadata = { title: 'Meal Management' };

export default function Page() {
  return <MealsPage />;
}
