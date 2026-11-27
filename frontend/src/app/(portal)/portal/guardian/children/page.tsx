import type { Metadata } from 'next';
import { GuardianChildrenPage } from '@/components/pages/portal/guardian';

export const metadata: Metadata = { title: 'আমার সন্তান' };

export default function Page() {
  return <GuardianChildrenPage />;
}
