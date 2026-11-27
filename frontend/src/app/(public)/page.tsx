import type { Metadata } from 'next';
import { HomePage } from '@/components/pages/public/home';

export const metadata: Metadata = { title: 'হোস্টেল ম্যানেজমেন্ট সিস্টেম' };

export default function Page() {
  return <HomePage />;
}
