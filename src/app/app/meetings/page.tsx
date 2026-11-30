'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Link2, Play, Users, Video } from 'lucide-react';
import { CallRoom } from '@/components/call-room';
import {
  Empty,
  PageHeader,
  Section,
  Spinner,
  btnPrimary,
  inputCls,
} from '@/components/ui';
import { useWorkspace } from '@/lib/store';
import { cn, relativeTime } from '@/lib/utils';

const LIVE_WINDOW_MS = 120_000;

function isLive(lastPing: string, endedAt: string | null) {
  if (endedAt) return false;
  return Date.now() - new Date(lastPing).getTime() < LIVE_WINDOW_MS;
}

function Lobby() {
  const { meetings, profiles, startMeeting, toast } = useWorkspace();
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);

  const live = meetings.filter((m) => isLive(m.last_ping, m.ended_at));

  const start = async () => {
    if (busy) return;
    setBusy(true);
    const id = await startMeeting(title);
    setBusy(false);
    if (id) {
      setTitle('');
      router.push(`/app/meetings?room=${id}`);
    } else {
      toast('Toplantı başlatılamadı.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <PageHeader
        title="Toplantılar"
        description="Ekiple canlı görüşme — kamera ve mikrofon tarayıcıdan açılır, uygulama içinde izlenir."
      />

      {/* başlat */}
      <Section title="Yeni toplantı">
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void start();
            }}
            placeholder="Toplantı başlığı (örn. Beton Onayı)"
            className={cn(inputCls, 'flex-1')}
          />
          <button
            onClick={() => void start()}
            disabled={busy}
            className={cn(btnPrimary, 'shrink-0 justify-center')}
          >
            <Play size={16} />
            {busy ? 'Başlatılıyor…' : 'Toplantı başlat'}
          </button>
        </div>
        <p className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-500">
          <Link2 size={13} className="text-indigo-500" />
          Başlatınca ekip üyelerinin tümüne kırmızı “Canlı toplantı” bandı
          düşer; sayfayı açtıklarında katılırlar.
        </p>
      </Section>

      {/* canlı */}
      <Section title={`Canlı toplantılar (${live.length})`}>
        {live.length === 0 ? (
          <Empty
            title="Şu an canlı toplantı yok"
            hint="Yukarıdan başlat — ekiple hemen görüş."
          />
        ) : (
          <div className="space-y-3">
            {live.map((m) => {
              const starter = profiles.find((p) => p.id === m.started_by);
              return (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-100 bg-rose-50/60 p-4"
                >
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-slate-900">
                      {m.title}
                    </p>
                    <p className="text-xs font-semibold text-slate-500">
                      {starter ? `${starter.full_name} başlattı · ` : ''}
                      {relativeTime(m.created_at)}
                    </p>
                  </div>
                  <button
                    onClick={() => router.push(`/app/meetings?room=${m.id}`)}
                    className="shrink-0 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white shadow-sm shadow-rose-600/25 transition hover:bg-rose-500"
                  >
                    Katıl
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      {/* bilgi */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
        <strong className="text-slate-800">Nasıl çalışır:</strong> Toplantı
        doğrudan tarayıcılar arası (WebRTC) bağlanır — görüntü ve ses sunucuya
        kaydedilmez. Aynı ağda/izinde sorun yaşayan bağlantılarda VPN veya farklı
        ağ deneyin. Toplantıyı son kişi kapattığında otomatik biter.
      </div>
    </div>
  );
}

function RoomView({ id }: { id: string }) {
  const { meetings, profiles, me } = useWorkspace();
  const router = useRouter();
  const meeting = meetings.find((m) => m.id === id);
  const live = meeting ? isLive(meeting.last_ping, meeting.ended_at) : false;

  if (!meeting || (!live && meeting.started_by !== me?.id)) {
    return (
      <div className="mx-auto max-w-md pt-10">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <Video size={26} />
          </span>
          <h3 className="mt-4 text-lg font-extrabold text-slate-900">
            Toplantı bulunamadı
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            Bu toplantı bitmiş olabilir. Yeni bir toplantı başlatıp ekibi
            davet edebilirsin.
          </p>
          <button
            onClick={() => router.replace('/app/meetings')}
            className={cn(btnPrimary, 'mt-5 w-full justify-center')}
          >
            Toplantılara dön
          </button>
        </div>
      </div>
    );
  }

  const starter = profiles.find((p) => p.id === meeting.started_by);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-600">
            <Users size={13} /> Canlı toplantı
            {starter ? ` · ${starter.full_name} başlattı` : ''}
          </p>
        </div>
        <button
          onClick={() => router.replace('/app/meetings')}
          className="text-xs font-bold text-slate-500 transition hover:text-slate-800"
        >
          ← Lobiye dön
        </button>
      </div>
      <CallRoom
        roomId={meeting.id}
        title={meeting.title}
        onLeave={() => router.replace('/app/meetings')}
      />
    </div>
  );
}

function Inner() {
  const searchParams = useSearchParams();
  const room = searchParams.get('room')?.trim();
  if (room) return <RoomView id={room} />;
  return <Lobby />;
}

export default function MeetingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center pt-16">
          <Spinner label="Toplantılar yükleniyor…" />
        </div>
      }
    >
      <Inner />
    </Suspense>
  );
}
