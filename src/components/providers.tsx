'use client';

import { useEffect } from 'react';
import { WorkspaceProvider } from '@/lib/store';
import { ToastHost } from '@/components/ui';

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  return (
    <WorkspaceProvider>
      {children}
      <ToastHost />
    </WorkspaceProvider>
  );
}
