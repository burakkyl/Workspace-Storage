'use client';

import { useEffect } from 'react';

/**
 * Kök hata sınırı: layout dahil her şey çökerse gösterilir.
 * Kendi <html>/<body> etiketlerini sağlamak zorundadır.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[global] hata:', error);
  }, [error]);

  return (
    <html lang="tr">
      <body style={{ margin: 0, background: '#f8fafc', color: '#0f172a', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ maxWidth: 420, margin: '0 auto', padding: '96px 20px', textAlign: 'center' }}>
          <h1 style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>Bir şeyler ters gitti</h1>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: '#64748b', marginBottom: 24 }}>
            Uygulama yüklenirken beklenmeyen bir hata oluştu. Sayfayı yenilemek
            genellikle sorunu çözer.
          </p>
          <button
            onClick={reset}
            style={{
              background: '#334155',
              color: '#fff',
              border: 0,
              borderRadius: 12,
              padding: '10px 18px',
              fontSize: 14,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Tekrar dene
          </button>
        </div>
      </body>
    </html>
  );
}
