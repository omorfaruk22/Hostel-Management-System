import type { Metadata } from 'next';
import { GuardianProfilePage } from '@/components/pages/portal/guardian';

export const metadata: Metadata = { title: 'প্রোফাইল' };

export default function Page() {
  return <GuardianProfilePage />;
}
