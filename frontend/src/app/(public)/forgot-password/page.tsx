import type { Metadata } from 'next';
import { ForgotPasswordPage } from '@/components/pages/public/forgot-password';

export const metadata: Metadata = { title: 'Password recovery' };

export default function Page() {
  return <ForgotPasswordPage />;
}
