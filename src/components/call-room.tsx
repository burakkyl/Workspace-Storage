'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  ScreenShareOff,
  Users,
  Video,
  VideoOff,
} from 'lucide-react';
import { useWorkspace } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

/**
 * Canlı toplantı odası — WebRTC mesh + Supabase Realtime broadcast sinyalleşme.
 * Kural: kimliği sözlük olarak küçük olan taraf teklif (offer) gönderir;
 * böylece eşzamanlı katılımda çakışma (glare) olmaz.
 */

type Signal =
  | { type: 'hello'; from: string }
  | { type: 'offer'; from: string; to: string; sdp: string }
  | { type: 'answer'; from: string; to: string; sdp: string }
  | { type: 'ice'; from: string; to: string; candidate: RTCIceCandidateInit };

type RemoteRow = { id: string; stream: MediaStream; name: string; color: string };

/**
 * ICE yapılandırması.
 *
 * Yalnızca STUN ile simetrik NAT / kurumsal ağ arkasındaki iki istemci
 * birbirine bağlanamaz. TURN sunucusu ortam değişkenleriyle verilebilir:
 *   NEXT_PUBLIC_TURN_URL=turn:turn.example.com:3478
 *   NEXT_PUBLIC_TURN_USERNAME=...
 *   NEXT_PUBLIC_TURN_CREDENTIAL=...
 */
const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    ...(process.env.NEXT_PUBLIC_TURN_URL
      ? [
          {
            urls: process.env.NEXT_PUBLIC_TURN_URL,
            username: process.env.NEXT_PUBLIC_TURN_USERNAME,
            credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
          },
        ]
      : []),
  ],
};

/** Ekran paylaşımı izlerini ayırt etmek için kimlik kümesi. */
const screenTracks = new WeakSet<MediaStreamTrack>();

function randomPeerId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function CallRoom({
  roomId,
  title,
  onLeave,
}: {
  roomId: string;
  title: string;
  onLeave: () => void;
}) {
  const { me, pingMeeting, endMeeting, toast } = useWorkspace();
  const peerIdRef = useRef('');
  if (!peerIdRef.current) peerIdRef.current = randomPeerId();

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef(new Map<string, RTCPeerConnection>());
  const pendingIceRef = useRef(new Map<string, RTCIceCandidateInit[]>());
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const leftRef = useRef(false);

  const [remotes, setRemotes] = useState<RemoteRow[]>([]);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [localReady, setLocalReady] = useState(false);
  const [status, setStatus] = useState('Bağlanıyor…');
  const [sharing, setSharing] = useState(false);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  /** Sinyal gönderme kısayolu (kanal kurulunca atanır) — ekran paylaşımı da kullanır. */
  const sendRef = useRef<(payload: Signal) => void>(() => undefined);

  // toplantı canlılığını koru (30 sn'de bir ping)
  useEffect(() => {
    if (!roomId) return;
    void pingMeeting(roomId);
    const t = setInterval(() => void pingMeeting(roomId), 30_000);
    return () => clearInterval(t);
  }, [roomId, pingMeeting]);

  // WebRTC kurulumu
  useEffect(() => {
    if (!me) return;
    let dead = false;
    const myId = peerIdRef.current;
    const myName = me.full_name;
    const myColor = me.avatar_color;

    const channel = supabase.channel(`call-${roomId}`, {
      config: {
        presence: { key: myId },
        broadcast: { self: false },
      },
    });
    channelRef.current = channel;

    const send = (payload: Signal) => {
      void channel.send({ type: 'broadcast', event: 'signal', payload });
    };
    sendRef.current = send;

    const closePeer = (id: string) => {
      const pc = pcsRef.current.get(id);
      if (pc) {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
        pc.close();
        pcsRef.current.delete(id);
      }
      pendingIceRef.current.delete(id);
      setRemotes((r) => r.filter((x) => x.id !== id));
    };

    const ensurePeer = (id: string, initiator: boolean): RTCPeerConnection | null => {
      if (dead || id === myId) return null;
      let pc = pcsRef.current.get(id);
      if (pc) return pc;
      pc = new RTCPeerConnection(ICE_CONFIG);
      pcsRef.current.set(id, pc);
      const local = localStreamRef.current;
      if (local) {
        for (const track of local.getTracks()) pc.addTrack(track, local);
      }
      pc.onicecandidate = (e) => {
        if (e.candidate) {
          send({
            type: 'ice',
            from: myId,
            to: id,
            candidate: e.candidate.toJSON(),
          });
        }
      };
      pc.ontrack = (e) => {
        const stream = e.streams[0] ?? new MediaStream([e.track]);
        setRemotes((r) =>
          r.find((x) => x.id === id)
            ? r.map((x) => (x.id === id ? { ...x, stream } : x))
            : [...r, { id, stream, name: '', color: '#4f46e5' }],
        );
      };
      pc.onconnectionstatechange = () => {
        const st = pc?.connectionState;
        if (st === 'failed' || st === 'closed') closePeer(id);
        if (st === 'connected') setStatus('Canlı');
      };
      if (initiator) {
        void pc
          .createOffer()
          .then(async (offer) => {
            if (!pc || dead) return;
            await pc.setLocalDescription(offer);
            send({ type: 'offer', from: myId, to: id, sdp: offer.sdp ?? '' });
          })
          .catch(() => undefined);
      }
      return pc;
    };

    const flushIce = async (id: string, pc: RTCPeerConnection) => {
      const pend = pendingIceRef.current.get(id) ?? [];
      pendingIceRef.current.delete(id);
      for (const c of pend) {
        await pc.addIceCandidate(c).catch(() => undefined);
      }
    };

    const handleSignal = async (p: Signal) => {
      if (dead || !p || typeof p !== 'object') return;
      if (p.from === myId) return;
      if ('to' in p && p.to !== myId) return;

      if (p.type === 'hello') {
        if (myId < p.from && !pcsRef.current.has(p.from)) {
          ensurePeer(p.from, true);
        }
        return;
      }

      if (p.type === 'offer') {
        if (myId < p.from) return; // teklifi ben göndermeliydim — çakışma yok say
        const pc = ensurePeer(p.from, false);
        if (!pc) return;
        try {
          await pc.setRemoteDescription({ type: 'offer', sdp: p.sdp });
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          send({ type: 'answer', from: myId, to: p.from, sdp: answer.sdp ?? '' });
          await flushIce(p.from, pc);
        } catch {
          /* yoksay */
        }
        return;
      }

      if (p.type === 'answer') {
        const pc = pcsRef.current.get(p.from);
        if (!pc) return;
        try {
          await pc.setRemoteDescription({ type: 'answer', sdp: p.sdp });
          await flushIce(p.from, pc);
        } catch {
          /* yoksay */
        }
        return;
      }

      if (p.type === 'ice') {
        const pc = pcsRef.current.get(p.from);
        if (pc?.remoteDescription) {
          await pc.addIceCandidate(p.candidate).catch(() => undefined);
        } else {
          const arr = pendingIceRef.current.get(p.from) ?? [];
          arr.push(p.candidate);
          pendingIceRef.current.set(p.from, arr);
        }
      }
    };

    const processPresence = () => {
      const state = channel.presenceState() as Record<
        string,
        Array<{ presence_ref: string; user_id?: string; name?: string; color?: string }>
      >;
      const ids = new Set(Object.keys(state));
      // ayrilanlar
      for (const id of [...pcsRef.current.keys()]) {
        if (!ids.has(id)) closePeer(id);
      }
      // isimler
      setRemotes((rows) =>
        rows.map((row) => {
          const meta = state[row.id]?.[0];
          return meta?.name
            ? { ...row, name: meta.name, color: meta.color ?? row.color }
            : row;
        }),
      );
      // kural: kimligi kucuk olan teklif eder
      for (const pid of ids) {
        if (pid !== myId && myId < pid && !pcsRef.current.has(pid)) {
          ensurePeer(pid, true);
        }
      }
    };

    const start = async () => {
      // 1) medya
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: true,
        });
        if (dead) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
        setLocalReady(true);
      } catch {
        toast('Kamera/mikrofon açılamadı — yalnız dinleyici olarak giriyorsun.', 'error');
      }
      if (dead) return;

      // 2) kanal
      channel
        .on('broadcast', { event: 'signal' }, ({ payload }) => {
          void handleSignal(payload as Signal);
        })
        .on('presence', { event: 'sync' }, () => {
          processPresence();
        })
        .subscribe(async (st) => {
          if (st === 'SUBSCRIBED') {
            await channel.track({
              user_id: myId,
              name: myName,
              color: myColor,
            });
            send({ type: 'hello', from: myId });
            setStatus('Katılımcılar bekleniyor…');
          }
        });
    };

    void start();

    return () => {
      dead = true;
      for (const id of [...pcsRef.current.keys()]) closePeer(id);
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, me?.id]);

  const toggleMic = () => {
    const next = !micOn;
    localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = next));
    setMicOn(next);
  };

  const toggleCam = () => {
    const next = !camOn;
    localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = next));
    setCamOn(next);
    // yerel video elementi goruntuyu kapaliyken donmeyebilir — kapat/ac
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  };

  /** Tüm eşlere ekran akışını ekler/çıkarır (renegotiation ile). */
  const applyScreenTracks = async (stream: MediaStream | null) => {
    for (const [peerId, pc] of pcsRef.current) {
      const senders = pc.getSenders().filter((sn) => sn.track?.kind === 'video');
      // Kamera izini koruyup ekran izini ayrı sender olarak ekle
      const screenTrack = stream?.getVideoTracks()[0] ?? null;
      const existing = senders.find(
        (sn) => sn.track && screenTracks.has(sn.track as MediaStreamTrack),
      );

      if (screenTrack && !existing) {
        pc.addTrack(screenTrack, stream!);
      } else if (!screenTrack && existing) {
        pc.removeTrack(existing);
      }

      // Yeniden teklif (offer) — küçük kimlikli taraf başlatır
      if (peerIdRef.current < peerId) {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendRef.current({
          type: 'offer',
          from: peerIdRef.current,
          to: peerId,
          sdp: offer.sdp ?? '',
        });
      }
    }
  };

  const toggleScreen = async () => {
    if (sharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setSharing(false);
      if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
      void channelRef.current?.send({
        type: 'broadcast',
        event: 'screen',
        payload: { from: peerIdRef.current, on: false },
      });
      await applyScreenTracks(null);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      // Ekran izlerini işaretle (ayırt edilebilsin) — etiket salt okunur,
      // bu yüzden kimlik kümesi kullanıyoruz.
      stream.getVideoTracks().forEach((t) => {
        screenTracks.add(t);
        t.onended = () => void toggleScreen();
      });
      screenStreamRef.current = stream;
      setSharing(true);
      if (screenVideoRef.current) screenVideoRef.current.srcObject = stream;
      void channelRef.current?.send({
        type: 'broadcast',
        event: 'screen',
        payload: { from: peerIdRef.current, on: true },
      });
      await applyScreenTracks(stream);
    } catch {
      toast('Ekran paylaşımı başlatılamadı (izin verilmedi olabilir).', 'error');
    }
  };

  const leave = async () => {
    if (leftRef.current) return;
    leftRef.current = true;
    const ch = channelRef.current;
    const others = ch
      ? Object.keys(ch.presenceState()).filter((id) => id !== peerIdRef.current)
      : [];
    // son kisi ayriliyorsa toplantiyi bitir
    if (others.length === 0) await endMeeting(roomId);
    onLeave();
  };

  const total = 1 + remotes.length;
  const cols = total <= 1 ? 1 : total <= 4 ? 2 : total <= 9 ? 3 : 4;

  return (
    <div className="flex h-[calc(100dvh-13rem)] min-h-[480px] flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 shadow-xl">
      {/* başlık */}
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
        <span className="flex h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-rose-500" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold text-white">{title}</p>
          <p className="text-[11px] font-semibold text-muted">
            {status} · {total} kişi
          </p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-slate-300">
          <Users size={12} /> {total}
        </span>
      </div>

      {/* videolar */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <div
          className="grid gap-3"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          }}
        >
          {/* yerel */}
          <div className="relative aspect-video overflow-hidden rounded-2xl bg-ink ring-1 ring-white/10">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full scale-x-[-1] object-cover"
            />
            {!camOn || !localReady ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink/90">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-slate-300">
                  <VideoOff size={22} />
                </span>
                <p className="text-xs font-bold text-muted">
                  {localReady ? 'Kamera kapalı' : 'Kamera açılıyor…'}
                </p>
              </div>
            ) : null}
            <span className="absolute bottom-2 left-2 rounded-lg bg-black/55 px-2 py-1 text-[11px] font-bold text-white backdrop-blur">
              Sen {!micOn ? '· 🔇' : ''}
            </span>
          </div>

          {/* ekran paylaşımı önizlemesi */}
          {sharing ? (
            <div className="relative col-span-full aspect-video overflow-hidden rounded-2xl bg-ink ring-2 ring-emerald-400/50">
              <video
                ref={screenVideoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-contain"
              />
              <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-lg bg-black/55 px-2 py-1 text-[11px] font-bold text-white backdrop-blur">
                <MonitorUp size={12} /> Ekranını paylaşıyorsun
              </span>
            </div>
          ) : null}

          {/* uzak */}
          {remotes.map((r) => (
            <div
              key={r.id}
              className="relative aspect-video overflow-hidden rounded-2xl bg-ink ring-1 ring-white/10"
            >
              <video
                autoPlay
                playsInline
                ref={(el) => {
                  if (el && el.srcObject !== r.stream) el.srcObject = r.stream;
                }}
                className="h-full w-full scale-x-[-1] object-cover"
              />
              <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-lg bg-black/55 px-2 py-1 text-[11px] font-bold text-white backdrop-blur">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: r.color }}
                />
                {r.name || 'Üye'}
              </span>
            </div>
          ))}
        </div>

        {total === 1 ? (
          <p className="mx-auto mt-6 max-w-sm rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center text-xs leading-relaxed text-muted">
            Odadasın. Ekip üyelerine bağlantı paylaş — sayfayı açtıklarında
            otomatik katılırlar. Canlı toplantı olduğunu herkesin ekranındaki
            kırmızı banttan görür.
          </p>
        ) : null}
      </div>

      {/* kontroller */}
      <div className="flex items-center justify-center gap-3 border-t border-white/10 bg-slate-950/80 px-4 py-3.5">
        <button
          onClick={toggleMic}
          className={cn(
            'flex h-12 w-12 items-center justify-center rounded-full transition',
            micOn
              ? 'bg-white/10 text-white hover:bg-white/20'
              : 'bg-rose-500/90 text-white hover:bg-rose-500',
          )}
          aria-label={micOn ? 'Mikrofonu kapat' : 'Mikrofonu aç'}
        >
          {micOn ? <Mic size={20} /> : <MicOff size={20} />}
        </button>
        <button
          onClick={toggleCam}
          className={cn(
            'flex h-12 w-12 items-center justify-center rounded-full transition',
            camOn
              ? 'bg-white/10 text-white hover:bg-white/20'
              : 'bg-rose-500/90 text-white hover:bg-rose-500',
          )}
          aria-label={camOn ? 'Kamerayı kapat' : 'Kamerayı aç'}
        >
          {camOn ? <Video size={20} /> : <VideoOff size={20} />}
        </button>
        <button
          onClick={() => void toggleScreen()}
          className={cn(
            'flex h-12 w-12 items-center justify-center rounded-full transition',
            sharing
              ? 'bg-emerald-500 text-white hover:bg-emerald-400'
              : 'bg-white/10 text-white hover:bg-white/20',
          )}
          aria-label={sharing ? 'Ekran paylaşımını durdur' : 'Ekranını paylaş'}
          title={sharing ? 'Ekran paylaşımını durdur' : 'Ekranını paylaş'}
        >
          {sharing ? <ScreenShareOff size={20} /> : <MonitorUp size={20} />}
        </button>
        <button
          onClick={() => void leave()}
          className="flex h-12 items-center gap-2 rounded-full bg-rose-600 px-6 text-sm font-extrabold text-white shadow-lg shadow-rose-600/30 transition hover:bg-rose-500"
        >
          <PhoneOff size={18} /> Ayrıl
        </button>
      </div>
    </div>
  );
}
