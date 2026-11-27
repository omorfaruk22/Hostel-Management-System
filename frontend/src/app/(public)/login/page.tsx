import type { Metadata } from 'next';
import { LoginPage } from '@/components/pages/public/login';

export const metadata: Metadata = { title: 'Login' };

export default function Page() {
  return <LoginPage />;
}
