'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, UserPlus } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';
import { btnPrimary, Field, inputCls } from '@/components/ui';
import { useWorkspace } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

export default function SignupPage() {
  const router = useRouter();
  const { signUp, session, me, loading } = useWorkspace();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needsInvite, setNeedsInvite] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const meRef = useRef(me);
  meRef.current = me;

  useEffect(() => {
    // gerçek (demo olmayan) üye yoksa ilk yönetici kaydıdır
    supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .neq('is_demo', true)
      .then(({ count }) => setNeedsInvite((count ?? 0) > 0));
  }, []);

  useEffect(() => {
    if (!loading && session && me) router.replace('/app');
  }, [loading, session, me, router]);

  const waitForProfile = async (ms = 5000) => {
    const start = Date.now();
    while (Date.now() - start < ms) {
      if (meRef.current) return true;
      await new Promise((r) => setTimeout(r, 250));
    }
    return !!meRef.current;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (needsInvite && !code.trim()) {
      setError('Bu çalışma alanına katılmak için bir davet kodu gerekli.');
      return;
    }
    setBusy(true);
    const err = await signUp(email, password, fullName, needsInvite ? code : undefined);
    if (err) {
      setBusy(false);
      setError(err);
      return;
    }
    const ok = await waitForProfile();
    if (ok) {
      router.replace('/app');
      return;
    }
    // signup succeeded but no profile -> invite was invalid; reset so user can retry
    await supabase.auth.signOut();
    setBusy(false);
    setError(
      needsInvite
        ? 'Davet kodu geçersiz, kullanılmış veya süresi dolmuş. Yeni bir kod isteyin.'
        : 'Hesap oluşturulamadı, tekrar deneyin.',
    );
  };

  if (needsInvite === null) {
    return (
      <AuthShell title="Kontrol ediliyor…">
        <p className="py-6 text-center text-sm text-slate-500">
          Çalışma alanı durumu kontrol ediliyor…
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={needsInvite ? 'Davet koduyla katılın' : 'Çalışma alanını açın'}
      subtitle={
        needsInvite
          ? 'Bu alana katılmak için bir üyenin verdiği davet kodu gerekli.'
          : 'İlk yönetici kaydı, ekibinizin çalışma alanını otomatik olarak oluşturur.'
      }
      footer={
        <>
          Zaten üyesiniz mi?{' '}
          <Link href="/login" className="font-semibold text-indigo-600 hover:underline">
            Giriş yapın
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {needsInvite ? (
          <Field label="Davet kodu" hint="Örn. ABCD-1234">
            <input
              className={cn(inputCls, 'uppercase tracking-widest')}
              placeholder="XXXX-XXXX"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={9}
              required
            />
          </Field>
        ) : null}
        <Field label="Ad Soyad">
          <input
            required
            autoComplete="name"
            className={inputCls}
            placeholder="Ayşe Yılmaz"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </Field>
        <Field label="E-posta">
          <input
            type="email"
            required
            autoComplete="email"
            className={inputCls}
            placeholder="ornek@sirket.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Şifre" hint="En az 6 karakter">
          <input
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            className={inputCls}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        {error ? (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className={cn(btnPrimary, 'w-full')}>
          <UserPlus size={16} />
          {busy ? 'Oluşturuluyor…' : needsInvite ? 'Katıl' : 'Alanı oluştur'}
          {!busy ? <ArrowRight size={16} /> : null}
        </button>
      </form>
    </AuthShell>
  );
}
