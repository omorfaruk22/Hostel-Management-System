import type { Metadata } from 'next';
import { AuditLogsPage } from '@/components/pages/admin/audit-logs';

export const metadata: Metadata = { title: 'Audit Logs' };

export default function Page() {
  return <AuditLogsPage />;
}
