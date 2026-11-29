'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, DoorOpen, KeyRound, PartyPopper } from 'lucide-react';
import { btnPrimary, Field, inputCls, Spinner } from '@/components/ui';
import { useWorkspace } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

const DEVICE_KEY = 'ortak-alan-device';

type RoomStatus = { has_members: boolean };
type CodeCheck = { valid: boolean; role: string; note: string };

function randomId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return (
    Math.random().toString(36).slice(2) + Date.now().toString(36)
  ).toUpperCase();
}

/** E-posta istemeden hesap: rastgele gizli kimlik, kullanıcıya hiçbir şey gösterilmez. */
function randomCreds() {
  return {
    email: `${randomId()}@ortak-alan.app`,
    password: randomId().replace(/-/g, '') + randomId().replace(/-/g, ''),
  };
}

async function waitForProfile(): Promise<boolean> {
  for (let i = 0; i < 20; i++) {
    const { data: ud } = await supabase.auth.getUser();
    const uid = ud.user?.id;
    if (uid) {
      const { data: p } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', uid)
        .maybeSingle();
      if (p) return true;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

export function EntryForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCode = searchParams.get('code')?.trim().toUpperCase() ?? '';
  const { loading, session, me, signUp, signOut } = useWorkspace();

  const [mode, setMode] = useState<'loading' | 'open' | 'join'>('loading');
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState('');
  const [roleHint, setRoleHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState(false);

  // Cihaz hatırlaması (sessiz giriş) + oda durumu
  useEffect(() => {
    let alive = true;
    (async () => {
      const raw = localStorage.getItem(DEVICE_KEY);
      if (raw) {
        try {
          const { email, password } = JSON.parse(raw) as {
            email: string;
            password: string;
          };
          const { error: sErr } = await supabase.auth.signInWithPassword({
            email,
            password,
          });
          if (sErr) localStorage.removeItem(DEVICE_KEY);
        } catch {
          localStorage.removeItem(DEVICE_KEY);
        }
      }
      const { data } = await supabase.rpc('room_status');
      if (!alive) return;
      setMode(
        data && (data as RoomStatus).has_members ? 'join' : 'open',
      );
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Girişli ve profilli ise doğrudan uygulamaya git
  useEffect(() => {
    if (!loading && session && me) router.replace('/app');
  }, [loading, session, me, router]);

  // Kod yazılınca rol ipucu
  useEffect(() => {
    if (mode !== 'join' || code.trim().length < 4) {
      setRoleHint(null);
      return;
    }
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc('check_invite_code', {
        p_code: code,
      });
      const d = data as CodeCheck | null;
      if (!d) return;
      setRoleHint(
        d.valid
          ? d.role
            ? `${d.role} rolüyle katılacaksın`
            : 'Geçerli kod'
          : 'Bu kod geçersiz veya kullanılmış',
      );
    }, 350);
    return () => clearTimeout(t);
  }, [code, mode]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return;
    setBusy(true);
    try {
      // Önceki denemeden profilesuz oturum kaldıysa temizle
      if (session && !me) await signOut();

      const creds = randomCreds();

      if (mode === 'join') {
        const c = code.trim().toUpperCase();
        if (!c) {
          setError('Katılım kodunu girin.');
          return;
        }
        const { data: chk } = await supabase.rpc('check_invite_code', {
          p_code: c,
        });
        if (!(chk as CodeCheck | null)?.valid) {
          setError('Bu kod geçersiz, kullanılmış veya süresi dolmuş.');
          return;
        }
        const err = await signUp(creds.email, creds.password, name, c);
        if (err) {
          setError(err);
          return;
        }
        localStorage.setItem(DEVICE_KEY, JSON.stringify(creds));
        const ok = await waitForProfile();
        if (!ok) {
          localStorage.removeItem(DEVICE_KEY);
          await signOut();
          setError('Katılım tamamlanamadı. Lütfen tekrar deneyin.');
          return;
        }
        router.replace('/app');
      } else {
        const err = await signUp(creds.email, creds.password, name);
        if (err) {
          setError(err);
          return;
        }
        localStorage.setItem(DEVICE_KEY, JSON.stringify(creds));
        const ok = await waitForProfile();
        if (!ok) {
          localStorage.removeItem(DEVICE_KEY);
          await signOut();
          setError('Oda açılamadı. Sayfayı yenileyip tekrar deneyin.');
          return;
        }
        setOpened(true);
      }
    } finally {
      setBusy(false);
    }
  };

  if (opened) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-xl">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          <PartyPopper size={26} />
        </span>
        <h3 className="mt-4 text-lg font-extrabold text-slate-900">
          Oda açıldı, hoş geldin!
        </h3>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-500">
          Şimdi projelerini oluşturan. Ekibini katmak için sağ üstteki
          <strong> “Davet kodu”</strong> ile katılım kodu üret, kodu onlara
          ver — kodla girerler.
        </p>
        <button
          onClick={() => router.replace('/app')}
          className={cn(btnPrimary, 'mt-5 w-full')}
        >
          Projelerime git <ArrowRight size={16} />
        </button>
      </div>
    );
  }

  if (mode === 'loading') {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
        <Spinner label="Oda durumu kontrol ediliyor…" />
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
      {mode === 'open' ? (
        <>
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <DoorOpen size={20} />
            </span>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Odayı aç
              </h3>
              <p className="text-xs text-slate-500">
                İlk yönetici sensin — sadece adını yaz.
              </p>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <KeyRound size={20} />
            </span>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Kodla gir
              </h3>
              <p className="text-xs text-slate-500">
                Yöneticinin verdiği katılım kodunu ve adını yaz.
              </p>
            </div>
          </div>
        </>
      )}

      <form onSubmit={submit} className="mt-5 space-y-4">
        {mode === 'join' ? (
          <Field label="Katılım kodu">
            <input
              className={cn(inputCls, 'text-center font-mono tracking-[0.25em] uppercase')}
              placeholder="K7X2M9"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              autoFocus={!initialCode}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
        ) : null}
        {mode === 'join' && roleHint ? (
          <p
            className={cn(
              'text-center text-xs font-bold',
              roleHint.includes('geçersiz') || roleHint.includes('kullanılmış')
                ? 'text-rose-600'
                : 'text-emerald-600',
            )}
          >
            {roleHint}
          </p>
        ) : null}
        <Field label="Ad Soyad">
          <input
            required
            className={inputCls}
            placeholder="Adınız Soyadınız"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus={Boolean(initialCode) || mode === 'open'}
            autoComplete="name"
          />
        </Field>
        {error ? (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className={cn(btnPrimary, 'w-full')}
        >
          {busy
            ? 'Giriliyor…'
            : mode === 'open'
              ? 'Odayı aç'
              : 'Gir ve başla'}
          {!busy ? <ArrowRight size={16} /> : null}
        </button>
      </form>

      <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
        E-posta istenmez. Bu cihazda otomatik açık tutulur; dilediğin an
        çıkış yapabilirsin.
      </p>
    </div>
  );
}
