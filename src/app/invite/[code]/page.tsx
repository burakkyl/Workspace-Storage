'use client';

import { Suspense, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Spinner } from '@/components/ui';

/** Davet linkleri giriş formundaki kodu doldurur. */
export default function InvitePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Spinner label="Yönlendiriliyor…" />
        </div>
      }
    >
      <InviteRedirect />
    </Suspense>
  );
}

function InviteRedirect() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = String(params.code ?? '');

  useEffect(() => {
    if (code) router.replace(`/?code=${encodeURIComponent(code)}`);
  }, [code, router]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner label="Yönlendiriliyor…" />
    </div>
  );
}
