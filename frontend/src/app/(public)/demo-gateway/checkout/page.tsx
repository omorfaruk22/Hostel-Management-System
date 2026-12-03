import { Suspense } from 'react';
import { DemoCheckout } from '@/components/pages/demo-gateway/checkout';

export const metadata = {
  title: 'Demo Payment Gateway — TEST MODE',
  description: 'Built-in demo payment gateway for student dues. No real money moves.',
};

export default function DemoGatewayCheckoutPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-400">Loading…</div>}>
      <DemoCheckout />
    </Suspense>
  );
}
