'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';
import { btnPrimary, Field, inputCls } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useWorkspace } from '@/lib/store';

/**
 * Sıfırlama bağlantısından dönüş: Supabase oturumu `detectSessionInUrl` ile
 * kurar, burada yalnızca yeni şifre belirlenir.
 */
export default function ResetPasswordPage() {
  const router = useRouter();
  const { updatePassword, toast } = useWorkspace();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== again) {
      setError('Şifreler birbiriyle uyuşmuyor.');
      return;
    }
    setBusy(true);
    const err = await updatePassword(password);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    toast('Şifren güncellendi. Giriş yapabilirsin.');
    router.replace('/');
  };

  if (!ready) {
    return (
      <AuthShell
        title="Bağlantı doğrulanıyor"
        subtitle="Sıfırlama bağlantısı geçersiz veya süresi dolmuş olabilir. Yeni bir bağlantı isteyebilirsin."
        footer={
          <Link href="/sifre-sifirla" className="font-semibold text-brand hover:underline">
            Yeni bağlantı iste
          </Link>
        }
      >
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-muted">
          Bağlantı işleniyor…
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Yeni şifre belirle" subtitle="En az 8 karakter kullan.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Yeni şifre">
          <input
            type="password"
            className={inputCls}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Field>
        <Field label="Yeni şifre (tekrar)">
          <input
            type="password"
            className={inputCls}
            value={again}
            onChange={(e) => setAgain(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </Field>
        {error ? (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
          <KeyRound size={15} />
          {busy ? 'Kaydediliyor…' : 'Şifreyi güncelle'}
        </button>
      </form>
    </AuthShell>
  );
}
