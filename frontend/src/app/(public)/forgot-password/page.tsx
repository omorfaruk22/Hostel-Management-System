import type { Metadata } from 'next';
import { ForgotPasswordPage } from '@/components/pages/public/forgot-password';

export const metadata: Metadata = { title: 'পাসওয়ার্ড পুনরুদ্ধার' };

export default function Page() {
  return <ForgotPasswordPage />;
}
