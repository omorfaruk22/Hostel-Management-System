import type { Metadata } from 'next';
import { StudentLeavePage } from '@/components/pages/portal/student';

export const metadata: Metadata = { title: 'ছুটির আবেদন' };

export default function Page() {
  return <StudentLeavePage />;
}
