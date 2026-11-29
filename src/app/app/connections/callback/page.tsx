'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plug, X } from 'lucide-react';
import { btnPrimary, Spinner } from '@/components/ui';
import { msHandleCallback } from '@/lib/microsoft';

export default function CallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Spinner label="Microsoft bağlanıyor…" />
        </div>
      }
    >
      <CallbackInner />
    </Suspense>
  );
}

function CallbackInner() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const result = await msHandleCallback();
      if (!alive) return;
      if (result.ok) {
        router.replace('/app/connections');
      } else {
        setError(result.error);
      }
    })();
    return () => {
      alive = false;
    };
  }, [router]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
            <X size={26} />
          </span>
          <h1 className="mt-4 text-lg font-extrabold">Bağlantı kurulamadı</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">{error}</p>
          <Link href="/app/connections" className={btnPrimary}>
            Tekrar dene
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
          <Plug size={22} />
        </span>
        <Spinner label="Microsoft bağlanıyor…" />
      </div>
    </div>
  );
}
