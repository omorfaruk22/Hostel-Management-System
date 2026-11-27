import type { Metadata } from 'next';
import { AdmissionsPage } from '@/components/pages/admin/admissions';

export const metadata: Metadata = { title: 'Admissions' };

export default function Page() {
  return <AdmissionsPage />;
}
