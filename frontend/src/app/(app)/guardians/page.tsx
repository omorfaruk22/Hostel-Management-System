import type { Metadata } from 'next';
import { GuardiansPage } from '@/components/pages/admin/guardians';

export const metadata: Metadata = { title: 'অভিভাবক' };

export default function Page() {
  return <GuardiansPage />;
}
