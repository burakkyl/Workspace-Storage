'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  Megaphone,
  Paperclip,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  Avatar,
  Empty,
  Modal,
  PageHeader,
  inputCls,
} from '@/components/ui';
import { useWorkspace } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import type { DocMeta } from '@/lib/types';
import { cn, formatTime } from '@/lib/utils';

/** Genel (herkese açık) kanalın anahtarı */
const GENEL = '__genel__';
const READ_KEY = 'ortak-alan-msg-read';

export default function MessagesPage() {
  const {
    me,
    profiles,
    messages,
    messageReads,
    online,
    documents,
    sendMessage,
    markThreadRead,
    toast,
  } = useWorkspace();
  const [active, setActive] = useState<string | null>(GENEL);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [sending, setSending] = useState(false);
  const [readMap, setReadMap] = useState<Record<string, string>>({});
  const [attachment, setAttachment] = useState<DocMeta | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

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

  // "Görüldü" bilgisi: karşı tarafın bu yazışmayı en son ne zaman açtığı
  const lastReadAt = activePeer
    ? (messageReads.find((r) => r.member_id === activePeer && r.peer_id === me?.id)
        ?.last_read_at ?? null)
    : null;

  // açık konuşturmaya yeni mesaj gelince "okundu" işaretle (cihaz + sunucu)
  useEffect(() => {
    if (!active) return;
    const last = threadMsgs[threadMsgs.length - 1];
    if (last) markRead(active, last.created_at);
    void markThreadRead(activePeer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, threadMsgs.length]);

  // konuşturma sonuna kaydır
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [threadMsgs.length, active]);

  const send = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    const ok = await sendMessage(activePeer, draft, attachment?.id ?? null);
    setSending(false);
    if (ok) {
      setDraft('');
      setAttachment(null);
      textareaRef.current?.focus();
    } else {
      toast('Mesaj gönderilemedi.', 'error');
    }
  };

  // "yazıyor…" göstergesi: birebir yazışmalarda presence/typing kanalı
  useEffect(() => {
    if (!me || !activePeer) {
      setPeerTyping(false);
      return;
    }
    const channel = supabase.channel(`typing-${[me.id, activePeer].sort().join('-')}`, {
      config: { presence: { key: me.id } },
    });
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<{ user_id: string; typing?: boolean }>();
        const someone = Object.values(state)
          .flat()
          .some((p) => p.user_id === activePeer && p.typing);
        setPeerTyping(Boolean(someone));
      })
      .subscribe();
    typingChannelRef.current = channel;
    return () => {
      typingChannelRef.current = null;
      setPeerTyping(false);
      supabase.removeChannel(channel);
    };
  }, [me, activePeer]);

  // Yazarken presence durumunu güncelle (1 sn debounce)
  useEffect(() => {
    const channel = typingChannelRef.current;
    if (!channel || !me || !activePeer) return;
    const typing = draft.trim().length > 0;
    const t = setTimeout(() => {
      void channel.track({ user_id: me.id, typing });
    }, 700);
    return () => clearTimeout(t);
  }, [draft, me, activePeer]);

  const attachments = useMemo(
    () => documents.filter((d) => !d.trashed_at).slice(0, 60),
    [documents],
  );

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
              active === GENEL ? 'bg-brand-soft/70' : 'hover:bg-slate-50',
            )}
          >
            <span
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                active === GENEL
                  ? 'bg-brand text-white'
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
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand/90" />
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
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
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
                    isActive ? 'bg-brand-soft/70' : 'hover:bg-slate-50',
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
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand/90" />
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
              <p className="px-4 py-6 text-center text-xs text-muted">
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
                  <p className="text-[11px] font-semibold text-muted">
                    {activePeer === null
                      ? 'Tüm ekip bu mesajı görür'
                      : activeProfile?.title ?? 'Özel mesaj'}
                  </p>
                </div>
              </div>

              {peerTyping ? (
                <p className="border-b border-slate-100 px-4 py-1.5 text-[11px] font-semibold text-muted">
                  {activeProfile?.full_name ?? 'Karşı taraf'} yazıyor…
                </p>
              ) : null}

              {/* mesajlar */}
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50/60 px-4 py-4">
                {threadMsgs.length === 0 ? (
                  <div className="flex h-full items-center justify-center">
                    <p className="max-w-[240px] text-center text-xs leading-relaxed text-muted">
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
                            ? 'rounded-br-md bg-brand text-white'
                            : 'rounded-bl-md border border-slate-200 bg-white text-slate-800',
                        )}
                      >
                        {!mine && activePeer === null ? (
                          <p className="mb-0.5 text-[11px] font-extrabold text-brand">
                            {sender?.full_name ?? 'Üye'}
                          </p>
                        ) : null}
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                          {m.body}
                        </p>
                        {m.attachment_doc_id ? (
                          <AttachmentChip
                            docId={m.attachment_doc_id}
                            doc={documents.find((d) => d.id === m.attachment_doc_id)}
                            mine={mine}
                          />
                        ) : null}
                        <p
                          className={cn(
                            'mt-1 flex items-center justify-end gap-1 text-[10px]',
                            mine ? 'text-white/80' : 'text-muted',
                          )}
                        >
                          {formatTime(m.created_at)}
                          {mine && activePeer !== null ? (
                            <span
                              title={
                                lastReadAt && new Date(lastReadAt) >= new Date(m.created_at)
                                  ? 'Görüldü'
                                  : 'İletildi'
                              }
                              className="inline-flex"
                            >
                              <CheckCheck
                                size={12}
                                className={
                                  lastReadAt && new Date(lastReadAt) >= new Date(m.created_at)
                                    ? 'opacity-100'
                                    : 'opacity-50'
                                }
                              />
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              {/* yazma alanı */}
              <div className="border-t border-slate-100 bg-white p-3">
                {attachment ? (
                  <div className="mb-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                    <Paperclip size={14} className="shrink-0 text-muted" />
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700">
                      {attachment.name}
                    </span>
                    <button
                      onClick={() => setAttachment(null)}
                      aria-label="Eki kaldır"
                      className="rounded-full p-0.5 text-muted transition hover:bg-slate-200 hover:text-ink"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : null}
                <div className="flex items-end gap-2">
                  <button
                    onClick={() => setAttachOpen(true)}
                    aria-label="Belge ekle"
                    className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <Paperclip size={16} />
                  </button>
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
                    disabled={sending || (!draft.trim() && !attachment)}
                    className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-sm shadow-brand/25 transition hover:bg-brand/90 disabled:opacity-40"
                    aria-label="Gönder"
                  >
                    <Send size={17} />
                  </button>
                </div>
                {activePeer === null ? (
                  <p className="mt-1.5 px-1 text-[10px] font-semibold text-muted">
                    📢 Bu mesaj <strong>herkese</strong> açık — ekip genelinde
                    yayınlanır.
                  </p>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Belge seçici */}
      <Modal open={attachOpen} onClose={() => setAttachOpen(false)} title="Belge ekle">
        {attachments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-white px-3.5 py-6 text-center text-xs text-muted">
            Önce Belgeler sayfasından bir dosya yükle.
          </p>
        ) : (
          <ul className="max-h-80 space-y-1 overflow-y-auto">
            {attachments.map((d) => (
              <li key={d.id}>
                <button
                  onClick={() => {
                    setAttachment(d);
                    setAttachOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-50"
                >
                  <Paperclip size={15} className="shrink-0 text-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{d.name}</span>
                    <span className="block text-[11px] text-muted">
                      {d.kind === 'note' ? 'Not' : 'Dosya'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}

/** Mesaja eklenen belgeyi gösteren küçük kart. */
function AttachmentChip({
  docId,
  doc,
  mine,
}: {
  docId: string;
  doc?: DocMeta;
  mine: boolean;
}) {
  const label = doc?.name ?? 'Belge';
  return (
    <a
      href={`/app/documents?doc=${docId}`}
      className={cn(
        'mt-1.5 flex items-center gap-2 rounded-xl px-2.5 py-2 text-[11px] font-semibold transition',
        mine
          ? 'bg-white/15 text-white hover:bg-white/25'
          : 'bg-slate-50 text-slate-700 hover:bg-slate-100',
      )}
    >
      <Paperclip size={13} className="shrink-0" />
      <span className="truncate">{label}</span>
    </a>
  );
}
