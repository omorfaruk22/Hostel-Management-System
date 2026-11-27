import { PortalShell } from '@/components/layout/portal-shell';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalShell kind="staff">{children}</PortalShell>;
}
