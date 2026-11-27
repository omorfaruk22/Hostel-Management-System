'use client';

import { AuthProvider } from '@/lib/auth';
import { LocaleProvider } from '@/lib/locale';
import { ToastProvider } from '@/components/ui/toast';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <LocaleProvider>
      <ToastProvider>
        <AuthProvider>{children}</AuthProvider>
      </ToastProvider>
    </LocaleProvider>
  );
}
