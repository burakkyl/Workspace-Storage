'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowRight, PartyPopper, ShieldCheck } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';
import { Avatar, btnPrimary, Empty, Field, inputCls, RoleBadge, Spinner } from '@/components/ui';
import { useWorkspace } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import type { Invitation, Profile, Role } from '@/lib/types';
import { cn } from '@/lib/utils';

type InviteInfo = {
  invitation: Invitation;
  role: Role | null;
  inviter: Profile | null;
};

export default function InvitePage() {
  return (
    <Suspense
      fallback={
        <AuthShell title="Davet kontrol ediliyor…">
          <Spinner label="Kod doğrulanıyor" />
        </AuthShell>
      }
    >
      <InvitePageInner />
    </Suspense>
  );
}

function InvitePageInner() {
  const params = useParams<{ code: string }>();
  const code = String(params.code ?? '').toUpperCase();
  const router = useRouter();
  const { session, me, loading, claimInvite, signUp } = useWorkspace();

  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [state, setState] = useState<'loading' | 'valid' | 'invalid'>('loading');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState(false);

  const load = useCallback(async () => {
    setState('loading');
    const { data: inv, error } = await supabase
      .from('invitations')
      .select('*')
      .eq('code', code)
      .maybeSingle();
    if (error || !inv) {
      setState('invalid');
      return;
    }
    const [roleRes, inviterRes] = await Promise.all([
      supabase.from('roles').select('*').eq('id', (inv as Invitation).role_id).maybeSingle(),
      (inv as Invitation).invited_by
        ? supabase
            .from('profiles')
            .select('*')
            .eq('id', (inv as Invitation).invited_by as string)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    if ((inv as Invitation).used_by) {
      setState('invalid');
      return;
    }
    setInfo({
      invitation: inv as Invitation,
      role: (roleRes.data as Role | null) ?? null,
      inviter: (inviterRes.data as Profile | null) ?? null,
    });
    setState('valid');
  }, [code]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (session?.user?.email && !email) {
      setEmail(session.user.email);
      const meta = session.user.user_metadata as { full_name?: string } | undefined;
      if (meta?.full_name) setFullName(meta.full_name);
    }
  }, [session, email]);

  useEffect(() => {
    if (joined && !loading && session && me) router.replace('/app');
  }, [joined, loading, session, me, router]);

  if (state === 'loading') {
    return (
      <AuthShell title="Davet kontrol ediliyor…">
        <Spinner label="Kod doğrulanıyor" />
      </AuthShell>
    );
  }

  if (state === 'invalid' || !info) {
    return (
      <AuthShell
        title="Davet bulunamadı"
        subtitle="Bu davet kodu geçersiz, kullanılmış ya da süresi dolmuş olabilir."
        footer={
          <Link href="/" className="font-semibold text-indigo-600 hover:underline">
            Ana sayfaya dön
          </Link>
        }
      >
        <Empty
          title="Kod geçersiz"
          hint="Yeni bir davet kodu istemek için çalışma alanını davet eden kişiyle iletişime geçin."
        />
      </AuthShell>
    );
  }

  const { role, inviter } = info;

  // already a member
  if (session && me) {
    return (
      <AuthShell
        title="Zaten üyesiniz"
        subtitle={`${me.full_name} olarak bu çalışma alanına zaten katıldınız.`}
      >
        <div className="flex flex-col items-center gap-4 py-2">
          <Avatar name={me.full_name} color={me.avatar_color} size={64} />
          <RoleBadge role={role} />
          <button onClick={() => router.replace('/app')} className={cn(btnPrimary, 'w-full')}>
            Çalışma alanına git <ArrowRight size={16} />
          </button>
        </div>
      </AuthShell>
    );
  }

  // signed in but no profile yet -> claim
  if (session && !me) {
    return (
      <AuthShell
        title="Davetle katılın"
        subtitle={`Bu davet sizi “${role?.name ?? 'üye'}” rolüyle ekibe alacak.`}
      >
        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
          <ShieldCheck className="shrink-0 text-indigo-600" size={20} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-800">
              {info.invitation.note || 'Sizi ekibe davet etti'}
            </p>
            {inviter ? (
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <Avatar name={inviter.full_name} color={inviter.avatar_color} size={16} />{' '}
                {inviter.full_name}
              </p>
            ) : null}
          </div>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            const err = await claimInvite(code, fullName);
            setBusy(false);
            if (err) setError(err);
            else {
              setJoined(true);
              router.replace('/app');
            }
          }}
          className="space-y-4"
        >
          <Field label="Ad Soyad">
            <input
              required
              className={inputCls}
              placeholder="Adınız Soyadınız"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </Field>
          {error ? (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={busy} className={cn(btnPrimary, 'w-full')}>
            <PartyPopper size={16} />
            {busy ? 'Katılıyor…' : 'Ekibe katıl'}
          </button>
        </form>
      </AuthShell>
    );
  }

  // guest -> sign up with this invite
  return (
    <AuthShell
      title="Ekibe katılın"
      subtitle={
        inviter
          ? `${inviter.full_name} sizi “${role?.name ?? 'üye'}” rolüyle davet ediyor.`
          : `Bu davet sizi “${role?.name ?? 'üye'}” rolüyle ekibe alacak.`
      }
      footer={
        <>
          Zaten üye misiniz?{' '}
          <Link href="/login" className="font-semibold text-indigo-600 hover:underline">
            Giriş yapın
          </Link>
        </>
      }
    >
      <div className="mb-5 flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
        <span className="text-xs font-semibold text-slate-500">Davet kodu</span>
        <span className="font-mono text-sm font-bold tracking-widest text-slate-800">
          {code}
        </span>
        {role ? <RoleBadge role={role} size="sm" /> : null}
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const err = await signUp(email, password, fullName, code);
          if (err) {
            setBusy(false);
            setError(err);
            return;
          }
          setJoined(true);
          // profile is created by the invite trigger; redirect happens in effect
        }}
        className="space-y-4"
      >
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
          <PartyPopper size={16} />
          {busy ? 'Hesap oluşturuluyor…' : 'Katıl ve çalışma alanına gir'}
        </button>
      </form>
    </AuthShell>
  );
}
