import type { Metadata } from 'next';
import { ResetPasswordPage } from '@/components/pages/public/reset-password';

export const metadata: Metadata = { title: 'নতুন পাসওয়ার্ড' };

export default function Page() {
  return <ResetPasswordPage />;
}
