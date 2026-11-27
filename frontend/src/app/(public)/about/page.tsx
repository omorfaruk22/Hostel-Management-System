import type { Metadata } from 'next';
import { AboutPage } from '@/components/pages/public/about';

export const metadata: Metadata = { title: 'আমাদের সম্পর্কে' };

export default function Page() {
  return <AboutPage />;
}
