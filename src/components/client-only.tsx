'use client';

import { useEffect, useState } from 'react';
import { Spinner } from '@/components/ui';

/**
 * Renders children only after mount (client-side).
 * Keeps build-time prerender from executing time-dependent UI code.
 */
export function ClientOnly({
  children,
  fallback,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return <>{fallback ?? <div className="py-16"><Spinner /></div>}</>;
  }
  return <>{children}</>;
}
