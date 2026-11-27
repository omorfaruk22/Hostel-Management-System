import type { Metadata } from 'next';
import { GuardianProfilePage } from '@/components/pages/portal/guardian';

export const metadata: Metadata = { title: 'Profile' };

export default function Page() {
  return <GuardianProfilePage />;
}
