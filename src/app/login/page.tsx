'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, KeyRound, LogIn } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';
import { btnPrimary, btnGhost, Field, inputCls } from '@/components/ui';
import { useWorkspace } from '@/lib/store';
import { cn } from '@/lib/utils';

export default function LoginPage() {
  const router = useRouter();
  const { signIn, session, me, loading } = useWorkspace();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [inviteCode, setInviteCode] = useState('');

  useEffect(() => {
    if (!loading && session && me) router.replace('/app');
  }, [loading, session, me, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const err = await signIn(email, password);
    setBusy(false);
    if (err) setError(err);
    else router.replace('/app');
  };

  return (
    <AuthShell
      title="Tekrar hoş geldiniz"
      subtitle="Çalışma alanınıza giriş yapın."
      footer={
        <>
          Henüz üye değil misiniz?{' '}
          <Link href="/signup" className="font-semibold text-indigo-600 hover:underline">
            Davet koduyla katılın
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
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
        <Field label="Şifre">
          <input
            type="password"
            required
            autoComplete="current-password"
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
          <LogIn size={16} />
          {busy ? 'Giriş yapılıyor…' : 'Giriş yap'}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs font-semibold text-slate-400">
        <span className="h-px flex-1 bg-slate-200" /> VEYA <span className="h-px flex-1 bg-slate-200" />
      </div>

      <div className="space-y-3">
        <div className="flex gap-2">
          <input
            className={cn(inputCls, 'uppercase tracking-widest')}
            placeholder="DAVET KODU"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
            maxLength={9}
          />
          <Link
            href={inviteCode ? `/invite/${encodeURIComponent(inviteCode)}` : '/signup'}
            className={cn(btnGhost, 'shrink-0')}
          >
            <KeyRound size={16} /> Kodla git
          </Link>
        </div>
        <Link href="/signup" className={cn(btnPrimary, 'w-full')}>
          Yeni çalışma alanı aç <ArrowRight size={16} />
        </Link>
      </div>
    </AuthShell>
  );
}
