'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  CalendarDays,
  FileText,
  FolderKanban,
  ListChecks,
  LogOut,
  MessageSquare,
  Plug,
  Search,
  ShieldHalf,
  Video,
} from 'lucide-react';
import { BrandMark } from '@/components/brand';
import { CommandMenu } from '@/components/command-menu';
import { OfflineBanner } from '@/components/offline-banner';
import { Avatar, RoleBadge, Spinner } from '@/components/ui';
import { useWorkspace } from '@/lib/store';
import { cn } from '@/lib/utils';

const navItems: {
  href: string;
  label: string;
  short?: string;
  icon: typeof Plug;
}[] = [
  { href: '/app', label: 'Projeler', icon: FolderKanban },
  { href: '/app/messages', label: 'Mesajlar', icon: MessageSquare },
  { href: '/app/tasks', label: 'İşler', icon: ListChecks },
  { href: '/app/agenda', label: 'Ajanda', icon: CalendarDays },
  { href: '/app/documents', label: 'Belgeler', icon: FileText },
  { href: '/app/meetings', label: 'Toplantı', icon: Video },
  { href: '/app/connections', label: 'Bağlantılar', short: 'Bağlantı', icon: Plug },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Spinner label="Yükleniyor…" />
        </div>
      }
    >
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}

function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { loading, session, me, myRole, online, profiles, meetings, signOut, isAdmin } =
    useWorkspace();

  useEffect(() => {
    if (!loading && !session) router.replace('/');
  }, [loading, session, router]);

  // Yeni kayıt/ katışımdan hemen sonra profil yüklenene kadar hata kartı GÖSTERME
  const [meGraceOver, setMeGraceOver] = useState(false);
  useEffect(() => {
    if (me) {
      setMeGraceOver(false);
      return;
    }
    if (loading || !session) {
      setMeGraceOver(false);
      return;
    }
    const t = setTimeout(() => setMeGraceOver(true), 5000);
    return () => clearTimeout(t);
  }, [me, session, loading]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Çalışma alanı yükleniyor…" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Yönlendiriliyorsunuz…" />
      </div>
    );
  }

  if (!me) {
    // Profil henüz yükleniyorsa kısa süre sadece spinner göster
    if (!meGraceOver) {
      return (
        <div className="flex min-h-screen items-center justify-center">
          <Spinner label="Profil hazırlanıyor…" />
        </div>
      );
    }
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
            <ShieldHalf size={26} />
          </span>
          <h1 className="mt-4 text-lg font-extrabold">Katılım bulunamadı</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            Bu cihazda çalışma alanına bağlı bir katılım yok. Ana sayfadan
            katılım koduyla girin ya da odayı açın.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <button
              onClick={() => router.replace('/')}
              className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand/90"
            >
              Ana sayfaya dön
            </button>
            <button
              onClick={async () => {
                await signOut();
                router.replace('/');
              }}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Çıkış yap
            </button>
          </div>
        </div>
      </div>
    );
  }

  const items = isAdmin
    ? [...navItems, { href: '/app/admin', label: 'Yönetim', icon: ShieldHalf }]
    : navItems;

  const isActive = (href: string) =>
    href === '/app' ? pathname === '/app' : pathname.startsWith(href);

  const onlineHere = online.filter((id) => profiles.some((p) => p.id === id));

  // canlı toplantı (son 2 dakikada ping almış, bitirilmemiş)
  const liveMeeting = meetings.find(
    (m) =>
      !m.ended_at &&
      Date.now() - new Date(m.last_ping).getTime() < 120_000,
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
          <BrandMark size={32} />
          <div className="leading-tight">
            <p className="text-[15px] font-extrabold tracking-tight">Ortak Alan</p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              çalışma alanı
            </p>
          </div>
        </div>

        <div className="px-3 pt-3">
          <CommandMenu />
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          <p className="px-3.5 pb-1.5 text-[10px] font-extrabold uppercase tracking-widest text-muted">
            Menü
          </p>
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition',
                isActive(item.href)
                  ? 'bg-brand font-bold text-white shadow-sm shadow-brand/30'
                  : 'font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )}
            >
              <item.icon size={18} />
              {item.label}
              {item.href === '/app' && onlineHere.length > 0 ? (
                <span
                  className={cn(
                    'ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold',
                    isActive(item.href)
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-100 text-emerald-700',
                  )}
                >
                  {onlineHere.length}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <Link
            href={`/app/m/${me.id}`}
            className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-slate-50"
          >
            <Avatar
              name={me.full_name}
              color={me.avatar_color}
              size={38}
              online={online.includes(me.id)}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-800">{me.full_name}</p>
              <div className="mt-0.5">
                <RoleBadge role={myRole} size="sm" />
              </div>
            </div>
          </Link>
          <button
            onClick={async () => {
              await signOut();
              router.replace('/');
            }}
            className="mt-2 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-rose-600"
          >
            <LogOut size={16} /> Çıkış yap
          </button>
        </div>
      </aside>

      {/* mobile header */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:hidden">
        <Link href="/app" className="flex items-center gap-2">
          <BrandMark size={28} />
          <span className="text-[15px] font-extrabold tracking-tight">Ortak Alan</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              // Mobilde arama: aynı palet, klavye kısayolu olmadan
              document.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }),
              );
            }}
            aria-label="Ara"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
          >
            <Search size={18} />
          </button>
          <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {onlineHere.length} çevrimiçi
          </span>
          <button
            onClick={async () => {
              await signOut();
              router.replace('/');
            }}
            aria-label="Çıkış yap"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      {/* main */}
      <main className="min-h-screen px-4 pt-20 pb-24 md:px-8 md:pt-8 md:pb-10 md:pl-72">
        <OfflineBanner />
        {liveMeeting ? (
          <Link
            href={`/app/meetings?room=${liveMeeting.id}`}
            className="mb-4 flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 transition hover:border-rose-300 hover:bg-rose-100"
          >
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold text-rose-800">
                Canlı toplantı: {liveMeeting.title}
              </p>
              <p className="text-xs font-semibold text-rose-600">
                Ekip bağlandı — sen de katıl
              </p>
            </div>
            <span className="shrink-0 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm">
              Katıl
            </span>
          </Link>
        ) : null}

        {children}
      </main>

      {/* mobile bottom nav — mobilde kendi hiyerarşisi: en sık 4 sekme */}
      <nav
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden',
          'pb-[env(safe-area-inset-bottom)]',
        )}
      >
        <div
          className="grid"
          style={{
            gridTemplateColumns: `repeat(${Math.min(items.length, 5)}, minmax(0,1fr))`,
          }}
        >
          {items.slice(0, 5).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center gap-0.5 px-1 py-2.5 text-[10px] font-bold transition',
                isActive(item.href)
                  ? 'text-brand'
                  : 'text-muted hover:text-slate-600',
              )}
            >
              <item.icon size={20} strokeWidth={isActive(item.href) ? 2.5 : 2} />
              {item.short ?? item.label}
              <span
                className={cn(
                  'mt-0.5 h-1 w-1 rounded-full',
                  isActive(item.href) ? 'bg-brand' : 'bg-transparent',
                )}
              />
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
