import type { Metadata } from 'next';
import { AdmissionsPage } from '@/components/pages/admin/admissions';

export const metadata: Metadata = { title: 'ভর্তি কার্যক্রম' };

export default function Page() {
  return <AdmissionsPage />;
}
