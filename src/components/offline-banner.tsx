'use client';

import { useCallback, useEffect, useState } from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';
import { useWorkspace } from '@/lib/store';
import { flushQueue, queueSize, type QueuedOp } from '@/lib/offline-queue';
import { cn } from '@/lib/utils';

/**
 * Çevrimdışı durum bandı + bekleme kuyruğu göstergesi.
 *
 * Bağlantı yokken yapılan yazmalar `offline-queue` içinde bekler; çevrimiçi
 * olunca otomatik gönderilir. Kullanıcı elle de deneyebilir.
 */
export function OfflineBanner() {
  const { createTask, sendMessage, addTodo, toast, me } = useWorkspace();
  const [offline, setOffline] = useState(false);
  const [pending, setPending] = useState(0);
  const [flushing, setFlushing] = useState(false);

  const refreshCount = useCallback(async () => {
    try {
      setPending(await queueSize());
    } catch {
      setPending(0);
    }
  }, []);

  const flush = useCallback(async () => {
    if (!me || flushing) return;
    setFlushing(true);
    const send = async (op: QueuedOp): Promise<boolean> => {
      if (op.kind === 'task.create') {
        return createTask({
          title: op.payload.title,
          description: op.payload.description,
          assigneeId: me.id,
          priority: (op.payload.priority as 'low' | 'normal' | 'high') ?? 'normal',
          dueDate: op.payload.dueDate ?? null,
        });
      }
      if (op.kind === 'message.send') {
        return sendMessage(op.payload.recipientId, op.payload.body);
      }
      if (op.kind === 'todo.add') {
        await addTodo(op.payload.title, op.payload.dueDate ?? null);
        return true;
      }
      return true;
    };
    const { sent, remaining } = await flushQueue(send);
    setFlushing(false);
    setPending(remaining);
    if (sent > 0) toast(`${sent} bekleyen işlem gönderildi.`);
  }, [me, flushing, createTask, sendMessage, addTodo, toast]);

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    void refreshCount();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, [refreshCount]);

  // Çevrimiçi olunca kuyruğu otomatik boşalt
  useEffect(() => {
    if (!offline && pending > 0) void flush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offline]);

  // Farklı sekmelerde kuyruk değişirse sayacı tazele
  useEffect(() => {
    const t = setInterval(refreshCount, 15_000);
    return () => clearInterval(t);
  }, [refreshCount]);

  if (!offline && pending === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'mx-auto mb-3 flex max-w-6xl flex-wrap items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold',
        offline
          ? 'border-amber-200 bg-amber-50 text-amber-900'
          : 'border-slate-200 bg-slate-50 text-slate-700',
      )}
    >
      <CloudOff size={14} className="shrink-0" />
      <span className="min-w-0 flex-1">
        {offline
          ? 'Çevrimdışısın — yaptığın değişiklikler bağlantı gelince gönderilecek.'
          : `${pending} işlem gönderilmeyi bekliyor.`}
      </span>
      {pending > 0 ? (
        <button
          onClick={() => void flush()}
          disabled={flushing || offline}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={12} className={flushing ? 'animate-spin' : undefined} />
          {flushing ? 'Gönderiliyor…' : 'Şimdi gönder'}
        </button>
      ) : null}
    </div>
  );
}
