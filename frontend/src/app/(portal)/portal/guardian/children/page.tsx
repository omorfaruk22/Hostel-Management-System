import type { Metadata } from 'next';
import { GuardianChildrenPage } from '@/components/pages/portal/guardian';

export const metadata: Metadata = { title: 'My Children' };

export default function Page() {
  return <GuardianChildrenPage />;
}
