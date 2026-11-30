'use client';

import { useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

/**
 * Uygulama içi hata sınırı: bir sayfa çökerse kabuk (menü, oturum) ayakta kalır.
 * Üretimde buradan Sentry'ye `captureException` bağlanabilir.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[app] hata:', error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
        <AlertTriangle size={26} />
      </span>
      <h1 className="mt-4 text-lg font-extrabold text-ink">Bu bölüm yüklenemedi</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Beklenmeyen bir hata oluştu. Tekrar deneyebilirsin; sorun sürerse sayfayı
        yenile. {error.digest ? <span className="font-mono text-[11px]">({error.digest})</span> : null}
      </p>
      <button
        onClick={reset}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white transition hover:bg-brand/90"
      >
        <RotateCcw size={15} /> Tekrar dene
      </button>
    </div>
  );
}
