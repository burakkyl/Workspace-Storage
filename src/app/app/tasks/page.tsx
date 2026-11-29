'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Trash2 } from 'lucide-react';
import {
  Avatar,
  btnPrimary,
  cardCls,
  Field,
  inputCls,
  Modal,
  PriorityPill,
  Spinner,
  StatusPill,
} from '@/components/ui';
import { ClientOnly } from '@/components/client-only';
import { useWorkspace } from '@/lib/store';
import type { TaskPriority, TaskStatus } from '@/lib/types';
import { cn, formatDay } from '@/lib/utils';

export default function TasksPage() {
  return (
    <ClientOnly
      fallback={
        <div className="mx-auto max-w-6xl py-10">
          <Spinner label="İşler yükleniyor…" />
        </div>
      }
    >
      <TasksInner />
    </ClientOnly>
  );
}

type FilterKey = 'mine' | 'created' | 'all';

const columns: { key: TaskStatus; label: string; tint: string }[] = [
  { key: 'todo', label: 'Bekliyor', tint: 'bg-slate-400' },
  { key: 'doing', label: 'Devam ediyor', tint: 'bg-amber-500' },
  { key: 'done', label: 'Tamamlandı', tint: 'bg-emerald-500' },
];

function TasksInner() {
  const {
    tasks,
    profiles,
    roles,
    me,
    myRole,
    createTask,
    setTaskStatus,
    deleteTask,
  } = useWorkspace();

  const [filter, setFilter] = useState<FilterKey>('mine');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    assigneeId: '',
    priority: 'normal' as TaskPriority,
    dueDate: '',
  });
  const [busy, setBusy] = useState(false);

  const roleById = useMemo(
    () => Object.fromEntries(roles.map((r) => [r.id, r])),
    [roles],
  );

  const filtered = useMemo(() => {
    if (filter === 'mine') return tasks.filter((t) => t.assignee_id === me?.id);
    if (filter === 'created') return tasks.filter((t) => t.created_by === me?.id);
    return tasks;
  }, [tasks, filter, me]);

  const byStatus = (s: TaskStatus) => filtered.filter((t) => t.status === s);

  const submit = async () => {
    if (!form.title.trim() || !me) return;
    setBusy(true);
    const ok = await createTask({
      title: form.title,
      description: form.description,
      assigneeId: form.assigneeId || me.id,
      priority: form.priority,
      dueDate: form.dueDate || null,
    });
    setBusy(false);
    if (ok) {
      setOpen(false);
      setForm({ title: '', description: '', assigneeId: '', priority: 'normal', dueDate: '' });
    }
  };

  const filters: { key: FilterKey; label: string }[] = [
    { key: 'mine', label: 'Bana atanan' },
    { key: 'created', label: 'Oluşturduğum' },
    { key: 'all', label: 'Tümü' },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">İşler</h1>
          <p className="mt-1 text-sm text-slate-500">
            Atanan görevleri takip edin, durumları güncelleyin.
          </p>
        </div>
        <button onClick={() => setOpen(true)} className={btnPrimary}>
          <Plus size={16} /> Yeni görev
        </button>
      </div>

      {/* filters */}
      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              'rounded-full border px-4 py-2 text-xs font-bold transition sm:text-sm',
              filter === f.key
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300',
            )}
          >
            {f.label}
            <span className="ml-1.5 opacity-70">
              {f.key === 'mine'
                ? tasks.filter((t) => t.assignee_id === me?.id).length
                : f.key === 'created'
                  ? tasks.filter((t) => t.created_by === me?.id).length
                  : tasks.length}
            </span>
          </button>
        ))}
      </div>

      {/* columns */}
      <div className="grid gap-4 lg:grid-cols-3">
        {columns.map((col) => {
          const items = byStatus(col.key);
          return (
            <section key={col.key} className="flex flex-col">
              <div className="mb-3 flex items-center gap-2 px-1">
                <span className={cn('h-2.5 w-2.5 rounded-full', col.tint)} />
                <h2 className="text-sm font-extrabold text-slate-700">{col.label}</h2>
                <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                  {items.length}
                </span>
              </div>
              <div className="space-y-3">
                {items.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-white/50 px-4 py-8 text-center text-xs font-semibold text-slate-400">
                    Görev yok
                  </div>
                ) : (
                  items.map((t) => {
                    const assignee = profiles.find((p) => p.id === t.assignee_id);
                    const creator = profiles.find((p) => p.id === t.created_by);
                    const canChange =
                      t.assignee_id === me?.id ||
                      t.created_by === me?.id ||
                      !!myRole?.is_admin;
                    const overdue =
                      t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done';
                    return (
                      <article key={t.id} className={cn(cardCls, 'p-4 transition hover:shadow-md')}>
                        <p
                          className={cn(
                            'text-sm font-bold leading-snug',
                            t.status === 'done' && 'text-slate-400 line-through',
                          )}
                        >
                          {t.title}
                        </p>
                        {t.description ? (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                            {t.description}
                          </p>
                        ) : null}
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <StatusPill status={t.status} />
                          <PriorityPill priority={t.priority} />
                          {t.due_date ? (
                            <span
                              className={cn(
                                'rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                                overdue
                                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                                  : 'border-slate-200 bg-slate-50 text-slate-500',
                              )}
                            >
                              {formatDay(t.due_date)}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                          {assignee ? (
                            <Link
                              href={`/app/m/${assignee.id}`}
                              className="flex min-w-0 items-center gap-2 text-left"
                            >
                              <Avatar
                                name={assignee.full_name}
                                color={assignee.avatar_color}
                                size={26}
                              />
                              <span className="min-w-0">
                                <span className="block truncate text-[11px] font-bold text-slate-700">
                                  {assignee.full_name}
                                </span>
                                <span className="block truncate text-[10px] text-slate-400">
                                  {creator && creator.id !== assignee.id
                                    ? `${creator.full_name} oluşturdu`
                                    : roleById[assignee.role_id]?.name ?? ''}
                                </span>
                              </span>
                            </Link>
                          ) : (
                            <span />
                          )}
                          <div className="flex shrink-0 items-center gap-1">
                            {canChange && t.status !== 'done' ? (
                              <button
                                onClick={() => setTaskStatus(t.id, 'done')}
                                className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100"
                              >
                                Bitir
                              </button>
                            ) : null}
                            {canChange && t.status !== 'doing' && t.status !== 'done' ? (
                              <button
                                onClick={() => setTaskStatus(t.id, 'doing')}
                                className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-700 transition hover:bg-amber-100"
                              >
                                Başla
                              </button>
                            ) : null}
                            {canChange && t.status === 'done' ? (
                              <button
                                onClick={() => setTaskStatus(t.id, 'todo')}
                                className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-200"
                              >
                                Yeniden aç
                              </button>
                            ) : null}
                            {t.created_by === me?.id || myRole?.is_admin ? (
                              <button
                                onClick={() => deleteTask(t.id)}
                                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                                aria-label="Görevi sil"
                              >
                                <Trash2 size={14} />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* new task modal */}
      <Modal open={open} onClose={() => setOpen(false)} title="Yeni görev">
        <div className="space-y-4">
          <Field label="Başlık">
            <input
              className={inputCls}
              placeholder="Örn. Ana sayfa taslağını onaya gönder"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <Field label="Açıklama">
            <textarea
              className={cn(inputCls, 'min-h-[80px] resize-y')}
              placeholder="Detaylar, kabul kriterleri…"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <Field label="Kime atanacak">
            <select
              className={inputCls}
              value={form.assigneeId || me?.id || ''}
              onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                  {p.id === me?.id ? ' (siz)' : ''}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Öncelik">
              <select
                className={inputCls}
                value={form.priority}
                onChange={(e) =>
                  setForm({ ...form, priority: e.target.value as TaskPriority })
                }
              >
                <option value="low">Düşük</option>
                <option value="normal">Normal</option>
                <option value="high">Yüksek</option>
              </select>
            </Field>
            <Field label="Son tarih">
              <input
                type="date"
                className={inputCls}
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </Field>
          </div>
          <button
            className={cn(btnPrimary, 'w-full')}
            disabled={busy || !form.title.trim()}
            onClick={submit}
          >
            {busy ? 'Oluşturuluyor…' : 'Görevi oluştur'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
