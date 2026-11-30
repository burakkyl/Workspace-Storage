'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Megaphone, Search, Send } from 'lucide-react';
import {
  Avatar,
  Empty,
  PageHeader,
  inputCls,
} from '@/components/ui';
import { useWorkspace } from '@/lib/store';
import { cn, formatTime } from '@/lib/utils';

/** Genel (herkese açık) kanalın anahtarı */
const GENEL = '__genel__';
const READ_KEY = 'ortak-alan-msg-read';

export default function MessagesPage() {
  const { me, profiles, messages, online, sendMessage, toast } =
    useWorkspace();
  const [active, setActive] = useState<string | null>(GENEL);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [sending, setSending] = useState(false);
  const [readMap, setReadMap] = useState<Record<string, string>>({});
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // okunanlar (cihaz bazlı)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(READ_KEY);
      if (raw) setReadMap(JSON.parse(raw) as Record<string, string>);
    } catch {
      /* yoksay */
    }
  }, []);

  const markRead = (key: string, at: string) => {
    setReadMap((m) => {
      if (m[key] === at) return m;
      const next = { ...m, [key]: at };
      try {
        localStorage.setItem(READ_KEY, JSON.stringify(next));
      } catch {
        /* yoksay */
      }
      return next;
    });
  };

  const members = useMemo(
    () => profiles.filter((p) => p.id !== me?.id),
    [profiles, me?.id],
  );

  const genelMsgs = useMemo(
    () =>
      messages
        .filter((m) => m.recipient_id === null)
        .slice()
        .reverse(), // eskiden yeniye
    [messages],
  );

  const dmWith = (peerId: string) =>
    messages
      .filter(
        (m) =>
          (m.sender_id === me?.id && m.recipient_id === peerId) ||
          (m.sender_id === peerId && m.recipient_id === me?.id),
      )
      .slice()
      .reverse();

  const lastOf = (peerId: string | null) => {
    if (peerId === null) return genelMsgs[0];
    return messages.find(
      (m) =>
        (m.sender_id === me?.id && m.recipient_id === peerId) ||
        (m.sender_id === peerId && m.recipient_id === me?.id),
    );
  };

  const isUnread = (peerId: string | null) => {
    const key = peerId ?? GENEL;
    const last = lastOf(peerId);
    if (!last) return false;
    const seen = readMap[key];
    return !seen || new Date(last.created_at).getTime() > new Date(seen).getTime();
  };

  // liste sırası: en son hareket olan üstte
  const sortedMembers = useMemo(() => {
    return [...members].sort((a, b) => {
      const la = lastOf(a.id)?.created_at ?? a.created_at;
      const lb = lastOf(b.id)?.created_at ?? b.created_at;
      return new Date(lb).getTime() - new Date(la).getTime();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members, messages, me?.id]);

  const visibleMembers = sortedMembers.filter((p) =>
    p.full_name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const activePeer = active === GENEL ? null : active;
  const threadMsgs = activePeer === null ? genelMsgs : dmWith(activePeer);
  const activeProfile =
    activePeer === null ? null : members.find((p) => p.id === activePeer);

  // açık konuşturmaya yeni mesaj gelince "okundu" işaretle
  useEffect(() => {
    if (!active) return;
    const last = threadMsgs[threadMsgs.length - 1];
    if (last) markRead(active, last.created_at);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, threadMsgs.length]);

  // konuşturma sonuna kaydır
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [threadMsgs.length, active]);

  const send = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    const ok = await sendMessage(activePeer, draft);
    setSending(false);
    if (ok) {
      setDraft('');
      textareaRef.current?.focus();
    } else {
      toast('Mesaj gönderilemedi.', 'error');
    }
  };

  const previewOf = (peerId: string | null) => {
    const last = lastOf(peerId);
    if (!last) {
      return peerId === null ? 'İlk duyurunu sen yayınla' : 'Henüz mesaj yok';
    }
    return last.sender_id === me?.id ? `Sen: ${last.body}` : last.body;
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        title="Mesajlar"
        description="Ekibe açık duyurular ve birebir yazışmalar — hepsi tek yerde."
      />

      <div className="grid gap-4 md:grid-cols-[300px_1fr]">
        {/* ===== KONUŞMA LİSTESİ ===== */}
        <div
          className={cn(
            'flex h-[calc(100dvh-15rem)] min-h-[420px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white',
            active !== null && 'hidden md:flex',
          )}
        >
          {/* Genel */}
          <button
            onClick={() => setActive(GENEL)}
            className={cn(
              'flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 text-left transition',
              active === GENEL ? 'bg-indigo-50/70' : 'hover:bg-slate-50',
            )}
          >
            <span
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                active === GENEL
                  ? 'bg-indigo-600 text-white'
                  : 'bg-amber-50 text-amber-600',
              )}
            >
              <Megaphone size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-extrabold text-slate-900">
                  Genel Duyurular
                </span>
                {isUnread(null) ? (
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-500" />
                ) : null}
              </span>
              <span className="mt-0.5 block truncate text-xs text-slate-500">
                {previewOf(null)}
              </span>
            </span>
          </button>

          {/* arama */}
          <div className="border-b border-slate-100 px-3 py-2.5">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Üye ara…"
                className={cn(inputCls, 'py-2 pl-8 text-sm')}
              />
            </div>
          </div>

          {/* üyeler */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {visibleMembers.map((p) => {
              const isActive = active === p.id;
              const unread = isUnread(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => setActive(p.id)}
                  className={cn(
                    'flex w-full items-center gap-3 px-4 py-3 text-left transition',
                    isActive ? 'bg-indigo-50/70' : 'hover:bg-slate-50',
                  )}
                >
                  <span className="relative shrink-0">
                    <Avatar name={p.full_name} color={p.avatar_color} size={40} />
                    {online.includes(p.id) ? (
                      <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-slate-900">
                        {p.full_name}
                      </span>
                      {unread ? (
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-500" />
                      ) : null}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">
                      {previewOf(p.id)}
                    </span>
                  </span>
                </button>
              );
            })}
            {visibleMembers.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-400">
                Eşleşen üye yok.
              </p>
            ) : null}
          </div>
        </div>

        {/* ===== KONUŞMA ===== */}
        <div
          className={cn(
            'h-[calc(100dvh-15rem)] min-h-[420px] overflow-hidden rounded-3xl border border-slate-200 bg-white',
            active === null && 'hidden md:flex md:items-center md:justify-center',
            active !== null && 'flex flex-col',
          )}
        >
          {active === null ? (
            <div className="max-w-xs px-6 text-center">
              <Empty
                title="Bir konuşma seçin"
                hint="Soldan Genel Duyurular’ı veya bir ekip üyesini seçin."
              />
            </div>
          ) : (
            <>
              {/* başlık */}
              <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
                <button
                  onClick={() => setActive(null)}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 md:hidden"
                  aria-label="Listeye dön"
                >
                  <ArrowLeft size={18} />
                </button>
                {activePeer === null ? (
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <Megaphone size={17} />
                  </span>
                ) : (
                  <Avatar
                    name={activeProfile?.full_name ?? 'Üye'}
                    color={activeProfile?.avatar_color ?? '#4f46e5'}
                    size={36}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-slate-900">
                    {activePeer === null
                      ? 'Genel Duyurular'
                      : activeProfile?.full_name ?? 'Üye'}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-400">
                    {activePeer === null
                      ? 'Tüm ekip bu mesajı görür'
                      : activeProfile?.title ?? 'Özel mesaj'}
                  </p>
                </div>
              </div>

              {/* mesajlar */}
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50/60 px-4 py-4">
                {threadMsgs.length === 0 ? (
                  <div className="flex h-full items-center justify-center">
                    <p className="max-w-[240px] text-center text-xs leading-relaxed text-slate-400">
                      {activePeer === null
                        ? 'Henüz duyuru yok. İlk mesajı sen yayınla — tüm ekip görür.'
                        : 'Henüz mesaj yok. İlk mesajı sen yaz.'}
                    </p>
                  </div>
                ) : null}
                {threadMsgs.map((m) => {
                  const mine = m.sender_id === me?.id;
                  const sender = profiles.find((p) => p.id === m.sender_id);
                  return (
                    <div
                      key={m.id}
                      className={cn('flex', mine ? 'justify-end' : 'justify-start')}
                    >
                      <div
                        className={cn(
                          'max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-sm sm:max-w-[70%]',
                          mine
                            ? 'rounded-br-md bg-indigo-600 text-white'
                            : 'rounded-bl-md border border-slate-200 bg-white text-slate-800',
                        )}
                      >
                        {!mine && activePeer === null ? (
                          <p className="mb-0.5 text-[11px] font-extrabold text-indigo-600">
                            {sender?.full_name ?? 'Üye'}
                          </p>
                        ) : null}
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                          {m.body}
                        </p>
                        <p
                          className={cn(
                            'mt-1 text-right text-[10px]',
                            mine ? 'text-indigo-200' : 'text-slate-400',
                          )}
                        >
                          {formatTime(m.created_at)}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              {/* yazma alanı */}
              <div className="border-t border-slate-100 bg-white p-3">
                <div className="flex items-end gap-2">
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                    placeholder={
                      activePeer === null
                        ? 'Tüm ekibe açık mesaj yaz…'
                        : 'Mesaj yaz…'
                    }
                    className={cn(
                      inputCls,
                      'max-h-28 min-h-[42px] flex-1 resize-none py-2.5 text-sm',
                    )}
                  />
                  <button
                    onClick={() => void send()}
                    disabled={sending || !draft.trim()}
                    className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/25 transition hover:bg-indigo-500 disabled:opacity-40"
                    aria-label="Gönder"
                  >
                    <Send size={17} />
                  </button>
                </div>
                {activePeer === null ? (
                  <p className="mt-1.5 px-1 text-[10px] font-semibold text-slate-400">
                    📢 Bu mesaj <strong>herkese</strong> açık — ekip genelinde
                    yayınlanır.
                  </p>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
