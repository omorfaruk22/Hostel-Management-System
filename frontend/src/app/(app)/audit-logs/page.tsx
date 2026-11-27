import type { Metadata } from 'next';
import { AuditLogsPage } from '@/components/pages/admin/audit-logs';

export const metadata: Metadata = { title: 'নিরীক্ষা লগ' };

export default function Page() {
  return <AuditLogsPage />;
}
