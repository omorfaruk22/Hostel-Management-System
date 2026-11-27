import type { Metadata, Viewport } from 'next';
import '@/styles/globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: { default: 'হোস্টেল ম্যানেজমেন্ট সিস্টেম', template: '%s | হোস্টেল ম্যানেজমেন্ট' },
  description: 'মাল্টি-ব্রাঞ্চ এন্টারপ্রাইজ হোস্টেল ম্যানেজমেন্ট সিস্টেম — ভর্তি, রুম বরাদ্দ, ফি, হিসাব, উপস্থিতি, মিল, অভিযোগ, রিপোর্ট — সব এক প্ল্যাটফর্মে।',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0f766e' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <head>
        <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🏨</text></svg>" />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
