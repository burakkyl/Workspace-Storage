'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Copy, DoorOpen, Download, KeyRound, PartyPopper } from 'lucide-react';
import { btnPrimary, btnGhost, Field, inputCls, Spinner } from '@/components/ui';
import { useWorkspace } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { cn, randomInviteCode } from '@/lib/utils';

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

/** Oda açılınca bir "Yönetici kurtarma kodu" üretir (çıkış sonrası / yeni cihaz girişi için). */
async function mintRecoveryCode(uid: string): Promise<string | null> {
  try {
    const { data: role } = await supabase
      .from('roles')
      .select('id')
      .eq('is_admin', true)
      .limit(1)
      .maybeSingle();
    if (!role) return null;
    for (let i = 0; i < 4; i++) {
      const code = randomInviteCode();
      const { data: inv, error } = await supabase
        .from('invitations')
        .insert({
          code,
          role_id: role.id,
          invited_by: uid,
          note: 'Yönetici kurtarma kodu',
        })
        .select('code')
        .maybeSingle();
      if (!error && inv) return String(inv.code);
    }
  } catch {
    /* yoksay — kod üretilemezse panel yine açılır */
  }
  return null;
}

export function EntryForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCode = searchParams.get('code')?.trim().toUpperCase() ?? '';
  const { loading, session, me, signUp, signOut, toast } = useWorkspace();

  const [roomOpen, setRoomOpen] = useState<boolean | null>(null);
  const [tab, setTab] = useState<'open' | 'join'>(
    initialCode ? 'join' : 'open',
  );
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState('');
  const [roleHint, setRoleHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const openingRef = useRef(false);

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
      const has = Boolean(data && (data as RoomStatus).has_members);
      setRoomOpen(has);
      // varsayılan sekme her zaman "Odayı aç" (kodsuz giriş) — join, initialCode ile açılır
    })();
    return () => {
      alive = false;
    };
  }, [initialCode]);

  // Girişli ve profilli ise doğrudan uygulamaya git
  // (oda açma akışı sırasında onay paneli gösterileceği için bu yönlendirme ertelenir)
  useEffect(() => {
    if (opened) return;
    if (openingRef.current) return;
    if (!loading && session && me) router.replace('/app');
  }, [loading, session, me, opened, router]);

  // Kod yazılınca rol ipucu (yalnız "Kodla gir" sekmesi)
  useEffect(() => {
    if (tab !== 'join' || code.trim().length < 4) {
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
    }, [code, tab]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return;
    setBusy(true);
    try {
      // Önceden profilesuz oturum kaldıysa temizle
      if (session && !me) await signOut();

      const creds = randomCreds();

      if (tab === 'join') {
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
        // ---- ODAYI AÇ / ODAYA KATIL (kodsuz) ----
        const wasOpen = Boolean(roomOpen);
        openingRef.current = true;
        const err = await signUp(creds.email, creds.password, name);
        if (err) {
          setError(err);
          openingRef.current = false;
          return;
        }
        localStorage.setItem(DEVICE_KEY, JSON.stringify(creds));
        const ok = await waitForProfile();
        if (!ok) {
          // Profil gerçekten oluşmuşsa (gecikmeli/oturum hatası) cihaz kaydını
          // koru; kullanıcı sayfayı yenileyince otomatik girecek.
          const { data: rs } = await supabase.rpc('room_status');
          if (rs && (rs as RoomStatus).has_members) {
            setError(
              'Oda açıldı ama oturum doğrulanamadı. Sayfayı yenileyin — bu cihaz otomatik olarak girecek.',
            );
            return;
          }
          localStorage.removeItem(DEVICE_KEY);
          await signOut();
          openingRef.current = false;
          setError('Odaya katılınamadı. Sayfayı yenileyip tekrar deneyin.');
          return;
        }
        if (wasOpen) {
          // odaya katıldı → doğrudan uygulamaya git
          // (kurtarma kodu yalnızca odayı KURAN kişiye gösterilir)
          openingRef.current = false;
          router.replace('/app');
          return;
        }
        const { data: ud } = await supabase.auth.getUser();
        const uid = ud.user?.id;
        const recovery = uid ? await mintRecoveryCode(uid) : null;
        setRecoveryCode(recovery);
        setOpened(true);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Beklenmeyen bir hata oluştu.',
      );
      openingRef.current = false;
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
          Oda açıldı — hoş geldin!
        </h3>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-500">
          Aşağıdaki <strong>kurtarma kodunu şimdi kaydet</strong>. Ekip üyeleri
          adıyla katılır; sen bu kodla yönetici olarak girersin.
        </p>

        {recoveryCode ? (
          <div className="mt-4 rounded-2xl border-2 border-indigo-300 bg-indigo-50 p-4 text-left shadow-sm">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">
              🔑 Kurtarma kodunu kaydet — bu ekranı bir daha göremezsin
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 rounded-xl bg-white px-3 py-3 text-center font-mono text-xl font-extrabold tracking-[0.2em] text-slate-900 shadow">
                {recoveryCode}
              </code>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(recoveryCode);
                    toast('Kod kopyalandı.');
                  } catch {
                    toast('Kopyalanamadı, kodu indir veya elle not al.', 'error');
                  }
                }}
                className={cn(btnGhost, 'shrink-0 bg-white')}
                aria-label="Kodu kopyala"
              >
                <Copy size={15} />
              </button>
              <button
                onClick={() => {
                  try {
                    const blob = new Blob(
                      [`Ortak Alan — yönetici kurtarma kodu: ${recoveryCode}\n`],
                      { type: 'text/plain' },
                    );
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = 'ortak-alan-kurtarma-kodu.txt';
                    a.click();
                    URL.revokeObjectURL(a.href);
                    toast('Kod dosyası indirildi.');
                  } catch {
                    toast('İndirilemedi — kodu elle not al.', 'error');
                  }
                }}
                className={cn(btnGhost, 'shrink-0 bg-white')}
                aria-label="Kodu indir"
              >
                <Download size={15} />
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              Bu kod senin <strong>yönetici kurtarma kodundur</strong>: çıkış
              yaptığında veya yeni bir cihazdan gireceksen “Kodla gir”
              bölümünde kullanırsın. Yönetim → Davetler’de de görünür.
            </p>
          </div>
        ) : (
          <p className="mt-4 rounded-2xl bg-amber-50 px-3 py-2.5 text-[11px] font-semibold text-amber-700">
            Kurtarma kodu üretilemedi — gerektiğinde Yönetim → Davetler’den
            “Yönetici” rolüyle yeni kod üretebilirsin.
          </p>
        )}

        <button
          onClick={() => router.replace('/app')}
          className={cn(btnPrimary, 'mt-5 w-full')}
        >
          Projelerime git <ArrowRight size={16} />
        </button>
      </div>
    );
  }

  if (roomOpen === null) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
        <Spinner label="Oda durumu kontrol ediliyor…" />
      </div>
    );
  }

  const codeVisible = tab === 'join';

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
      {/* her iki seçenek de hep görünür */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => {
            setTab('open');
            setError(null);
          }}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm transition',
            tab === 'open'
              ? 'bg-white font-bold text-indigo-700 shadow-sm'
              : 'font-semibold text-slate-500 hover:text-slate-700',
          )}
        >
          <DoorOpen size={15} /> Odayı aç
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('join');
            setError(null);
          }}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm transition',
            tab === 'join'
              ? 'bg-white font-bold text-indigo-700 shadow-sm'
              : 'font-semibold text-slate-500 hover:text-slate-700',
          )}
        >
          <KeyRound size={15} /> Kodla gir
        </button>
      </div>

      {tab === 'open' ? (
        <div className="mt-4 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <DoorOpen size={20} />
          </span>
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {roomOpen ? 'Odaya katıl' : 'Odayı aç'}
            </h3>
            <p className="text-xs text-slate-500">
              {roomOpen
                ? 'Oda açık — adını yaz, içeri gir. Kod gerekmez.'
                : 'İlk yönetici sensin — sadece adını yaz.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <KeyRound size={20} />
          </span>
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Kodla gir
            </h3>
            <p className="text-xs text-slate-500">
              {roomOpen
                ? 'Yöneticinin verdiği katılım kodunu ve adını yaz.'
                : 'Oda henüz açılmadı — önce “Odayı aç” ile başlayın.'}
            </p>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="mt-5 space-y-4">
        {codeVisible ? (
          <Field label="Katılım kodu">
            <input
              className={cn(
                inputCls,
                'text-center font-mono tracking-[0.25em] uppercase',
              )}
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
        {codeVisible && roleHint ? (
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
            autoFocus={Boolean(initialCode) || tab === 'open'}
            autoComplete="name"
          />
        </Field>
        {tab === 'open' && roomOpen ? (
          <p className="rounded-xl bg-slate-50 px-3 py-2 text-center text-[11px] leading-relaxed text-slate-500">
            <strong>Yönetici misin?</strong> Kurtarma kodunla girmek için{' '}
            <button
              type="button"
              onClick={() => {
                setTab('join');
                setError(null);
              }}
              className="font-extrabold text-indigo-600 underline"
            >
              Kodla gir
            </button>{' '}
            sekmesine geç.
          </p>
        ) : null}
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
            : tab === 'open'
              ? roomOpen
                ? 'Odaya katıl'
                : 'Odayı aç'
              : 'Gir ve başla'}
          {!busy ? <ArrowRight size={16} /> : null}
        </button>
      </form>

      <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
        E-posta istenmez. Bu cihazda otomatik açık tutulur; dilediğin an
        çıkış yapabilirsin (çıkışta kurtarma kodunla geri girersin).
      </p>
    </div>
  );
}
