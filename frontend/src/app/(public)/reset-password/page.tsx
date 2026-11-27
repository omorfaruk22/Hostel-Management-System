import type { Metadata } from 'next';
import { ResetPasswordPage } from '@/components/pages/public/reset-password';

export const metadata: Metadata = { title: 'New password' };

export default function Page() {
  return <ResetPasswordPage />;
}
