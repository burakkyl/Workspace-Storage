'use client';

import { Suspense, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  CalendarDays,
  CheckSquare,
  CircleDot,
  FileLock2,
  FileText,
  ListChecks,
  Lock,
  LockOpen,
  MessageSquarePlus,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Avatar,
  btnPrimary,
  cardCls,
  Empty,
  Field,
  inputCls,
  Modal,
  PriorityPill,
  RoleBadge,
  Spinner,
  StatusPill,
} from '@/components/ui';
import { DocViewer } from '@/components/doc-viewer';
import { ClientOnly } from '@/components/client-only';
import { canViewDoc, useWorkspace } from '@/lib/store';
import type { AgendaEvent, DocMeta } from '@/lib/types';
import {
  cn,
  dateForInput,
  formatDay,
  formatTime,
  isToday,
} from '@/lib/utils';

type TabKey = 'today' | 'tasks' | 'todos' | 'agenda' | 'docs';

const tabs: { key: TabKey; label: string; icon: typeof Sparkles }[] = [
  { key: 'today', label: 'Bugün', icon: Sparkles },
  { key: 'tasks', label: 'İşler', icon: CheckSquare },
  { key: 'todos', label: 'Yapılacaklar', icon: ListChecks },
  { key: 'agenda', label: 'Ajanda', icon: CalendarDays },
  { key: 'docs', label: 'Dosyaları', icon: FileText },
];

export default function MemberPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl">
          <Spinner label="Üye alanı yükleniyor…" />
        </div>
      }
    >
      <ClientOnly
        fallback={
          <div className="mx-auto max-w-4xl">
            <Spinner label="Üye alanı yükleniyor…" />
          </div>
        }
      >
        <MemberPageInner />
      </ClientOnly>
    </Suspense>
  );
}

function MemberPageInner() {
  const params = useParams<{ id: string }>();
  const id = String(params.id);
  const {
    profiles,
    roles,
    tasks,
    todos,
    activities,
    events,
    documents,
    projects,
    online,
    me,
    myRole,
    addActivity,
    addTodo,
    toggleTodo,
    deleteTodo,
    setTaskStatus,
    addEvent,
    deleteEvent,
    toast,
  } = useWorkspace();

  const [tab, setTab] = useState<TabKey>('today');
  const [note, setNote] = useState('');
  const [newTodo, setNewTodo] = useState('');
  const [eventOpen, setEventOpen] = useState(false);
  const [viewDoc, setViewDoc] = useState<DocMeta | null>(null);
  const [eventForm, setEventForm] = useState({
    title: '',
    date: dateForInput(new Date()),
    start: '09:00',
    end: '10:00',
    location: '',
    kind: 'meeting' as AgendaEvent['kind'],
  });

  const member = profiles.find((p) => p.id === id);
  const role = roles.find((r) => r.id === member?.role_id) ?? null;
  const isSelf = me?.id === id;
  const isOnline = online.includes(id);

  const memberTasks = useMemo(
    () => tasks.filter((t) => t.assignee_id === id),
    [tasks, id],
  );
  const memberTodos = useMemo(
    () => todos.filter((t) => t.member_id === id),
    [todos, id],
  );
  const todayActivities = useMemo(
    () => activities.filter((a) => a.member_id === id && isToday(a.created_at)),
    [activities, id],
  );
  const memberEvents = useMemo(
    () =>
      events
        .filter((e) => e.member_id === id || e.member_id === null)
        .sort((a, b) => +new Date(a.start_at) - +new Date(b.start_at)),
    [events, id],
  );
  const memberDocs = useMemo(
    () => documents.filter((d) => d.owner_id === id),
    [documents, id],
  );

  if (!member) {
    return (
      <div className="mx-auto max-w-4xl">
        <Empty title="Üye bulunamadı" hint="Bu üye çalışma alanından çıkarılmış olabilir." />
      </div>
    );
  }

  const openTaskCount = memberTasks.filter((t) => t.status !== 'done').length;
  const upcomingCount = memberEvents.filter(
    (e) => +new Date(e.start_at) >= Date.now(),
  ).length;
  const lockedCount = memberDocs.filter((d) => !canViewDoc(d, me, myRole)).length;

  const submitNote = async () => {
    if (!note.trim()) return;
    await addActivity(note.trim());
    setNote('');
    toast('Bugünün notu eklendi.');
  };

  const submitTodo = async () => {
    if (!newTodo.trim()) return;
    await addTodo(newTodo.trim());
    setNewTodo('');
  };

  const submitEvent = async () => {
    if (!eventForm.title.trim()) return;
    const start = new Date(`${eventForm.date}T${eventForm.start}`);
    const end = new Date(`${eventForm.date}T${eventForm.end}`);
    await addEvent({
      title: eventForm.title,
      startAt: start.toISOString(),
      endAt: end > start ? end.toISOString() : null,
      location: eventForm.location,
      kind: eventForm.kind,
    });
    setEventOpen(false);
    setEventForm({ ...eventForm, title: '', location: '' });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* profile header */}
      <section className={cn(cardCls, 'overflow-hidden')}>
        <div className="h-16 bg-gradient-to-r from-indigo-600 via-indigo-500 to-violet-600" />
        <div className="-mt-8 px-5 pb-5">
          <div className="flex flex-wrap items-end gap-4">
            <span className="ring-4 ring-white rounded-full">
              <Avatar name={member.full_name} color={member.avatar_color} size={72} online={isOnline} />
            </span>
            <div className="min-w-0 flex-1 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  {member.full_name}
                </h1>
                <RoleBadge role={role} />
                {member.is_demo ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                    Demo üye
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-sm text-slate-500">
                {member.title}
                {' · '}
                <span className={cn(isOnline ? 'text-emerald-600 font-semibold' : 'text-slate-400')}>
                  {isOnline
                    ? 'çevrimiçi'
                    : `son görülme ${formatDay(member.last_seen)}`}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Açık iş', value: openTaskCount, icon: CheckSquare, tint: 'bg-amber-50 text-amber-600' },
              { label: 'Bugün yaptıkları', value: todayActivities.length, icon: Sparkles, tint: 'bg-emerald-50 text-emerald-600' },
              { label: 'Yaklaşan ajanda', value: upcomingCount, icon: CalendarDays, tint: 'bg-sky-50 text-sky-600' },
              {
                label: 'Belge',
                value: memberDocs.length,
                icon: lockedCount ? Lock : FileText,
                tint: lockedCount ? 'bg-rose-50 text-rose-600' : 'bg-indigo-50 text-indigo-600',
              },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
                <span className={cn('inline-flex rounded-lg p-1.5', s.tint)}>
                  <s.icon size={13} />
                </span>
                <p className="mt-1 text-lg font-extrabold">{s.value}</p>
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* tabs */}
      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <div className="flex min-w-max gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm',
                tab === t.key
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-500 hover:bg-slate-50',
              )}
            >
              <t.icon size={15} /> {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TODAY */}
      {tab === 'today' ? (
        <section className="space-y-4">
          {isSelf ? (
            <div className={cn(cardCls, 'p-4')}>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-400">
                <MessageSquarePlus size={13} /> Bugün ne yaptın?
              </p>
              <div className="flex gap-2">
                <input
                  className={inputCls}
                  placeholder="Örn. Tasarım toplantısını tamamladım…"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submitNote()}
                />
                <button onClick={submitNote} className={cn(btnPrimary, 'shrink-0')}>
                  Ekle
                </button>
              </div>
            </div>
          ) : null}

          {todayActivities.length === 0 ? (
            <Empty
              title="Bugün henüz kayıt yok"
              hint={
                isSelf
                  ? 'Yukarıya bugün yaptığınızı yazın; ekip görünür.'
                  : `${member.full_name} bugün henüz bir hareket kaydetmedi.`
              }
            />
          ) : (
            <div className={cn(cardCls, 'divide-y divide-slate-100 p-1')}>
              {todayActivities.map((a) => (
                <div key={a.id} className="flex items-start gap-3 px-4 py-3.5">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-500" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-relaxed text-slate-700">{a.text}</p>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
                        {formatTime(a.created_at)}
                      </p>
                    </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {/* TASKS */}
      {tab === 'tasks' ? (
        <section>
          {memberTasks.length === 0 ? (
            <Empty title="Atanmış iş yok" hint="Bu üyeye henüz görev atanmamış." />
          ) : (
            <div className="space-y-2.5">
              {memberTasks.map((t) => {
                const canChange =
                  isSelf || t.created_by === me?.id || !!myRole?.is_admin;
                return (
                  <div key={t.id} className={cn(cardCls, 'p-4')}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            'text-sm font-bold',
                            t.status === 'done' && 'text-slate-400 line-through',
                          )}
                        >
                          {t.title}
                        </p>
                        {t.description ? (
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">
                            {t.description}
                          </p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <StatusPill status={t.status} />
                          <PriorityPill priority={t.priority} />
                          {t.due_date ? (
                            <span
                              className={cn(
                                'rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                                new Date(t.due_date) < new Date() && t.status !== 'done'
                                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                                  : 'border-slate-200 bg-slate-50 text-slate-500',
                              )}
                            >
                              {formatDay(t.due_date)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      {canChange ? (
                        <div className="flex items-center gap-1.5">
                          {(['todo', 'doing', 'done'] as const)
                            .filter((s) => s !== t.status)
                            .map((s) => (
                              <button
                                key={s}
                                onClick={() => setTaskStatus(t.id, s)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50"
                              >
                                {s === 'todo' ? 'Beklet' : s === 'doing' ? 'Başla' : 'Bitir'}
                              </button>
                            ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* TODOS */}
      {tab === 'todos' ? (
        <section className="space-y-4">
          {isSelf ? (
            <div className="flex gap-2">
              <input
                className={inputCls}
                placeholder="Yapılması gerekeni ekle…"
                value={newTodo}
                onChange={(e) => setNewTodo(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submitTodo()}
              />
              <button onClick={submitTodo} className={cn(btnPrimary, 'shrink-0')}>
                <Plus size={16} />
              </button>
            </div>
          ) : null}
          {memberTodos.length === 0 ? (
            <Empty
              title="Liste boş"
              hint={isSelf ? 'Bugün yapacaklarınızı buraya ekleyin.' : 'Bu üyenin yapılacaklar listesi boş.'}
            />
          ) : (
            <div className={cn(cardCls, 'divide-y divide-slate-100 p-1')}>
              {memberTodos.map((t) => (
                <div key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <button
                    disabled={!isSelf}
                    onClick={() => toggleTodo(t.id, !t.done)}
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition',
                      t.done
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-slate-300 bg-white hover:border-indigo-400',
                      !isSelf && 'cursor-default',
                    )}
                    aria-label={t.done ? 'Tamamlanmadı yap' : 'Tamamlandı yap'}
                  >
                    {t.done ? (
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                        <path d="M2.5 6.5L5 9L9.5 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : null}
                  </button>
                  <span
                    className={cn(
                      'min-w-0 flex-1 text-sm',
                      t.done ? 'text-slate-400 line-through' : 'text-slate-700',
                    )}
                  >
                    {t.title}
                  </span>
                  {t.due_date && !t.done ? (
                    <span className="shrink-0 text-[11px] font-semibold text-slate-400">
                      {formatDay(t.due_date)}
                    </span>
                  ) : null}
                  {isSelf ? (
                    <button
                      onClick={() => deleteTodo(t.id)}
                      className="shrink-0 rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                      aria-label="Sil"
                    >
                      <Trash2 size={14} />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {/* AGENDA */}
      {tab === 'agenda' ? (
        <section className="space-y-4">
          {isSelf ? (
            <div className="flex justify-end">
              <button onClick={() => setEventOpen(true)} className={btnPrimary}>
                <Plus size={16} /> Ajandaya etkinlik ekle
              </button>
            </div>
          ) : null}
          {memberEvents.length === 0 ? (
            <Empty title="Ajanda boş" hint="Bu üyeye ait planlanmış etkinlik yok." />
          ) : (
            <div className="space-y-2.5">
              {memberEvents.map((e) => {
                const past = +new Date(e.start_at) < Date.now();
                return (
                  <div
                    key={e.id}
                    className={cn(
                      cardCls,
                      'flex items-center gap-4 p-4',
                      past && 'opacity-60',
                    )}
                  >
                    <div className="w-16 shrink-0 border-r border-slate-100 pr-3 text-center">
                      <p className="text-xs font-bold uppercase text-slate-400">
                        {new Date(e.start_at).toLocaleDateString('tr-TR', { weekday: 'short' })}
                      </p>
                      <p className="text-lg font-extrabold text-indigo-600">
                        {new Date(e.start_at).getDate()}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-400">
                        {new Date(e.start_at).toLocaleDateString('tr-TR', { month: 'short' })}
                      </p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-800">{e.title}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <CircleDot size={11} className="text-indigo-400" />
                          {formatTime(e.start_at)}
                          {e.end_at ? ` – ${formatTime(e.end_at)}` : ''}
                        </span>
                        {e.location ? <span>📍 {e.location}</span> : null}
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500">
                      {e.kind === 'meeting'
                        ? 'Toplantı'
                        : e.kind === 'task'
                          ? 'Görev'
                          : e.kind === 'personal'
                            ? 'Kişisel'
                            : 'Diğer'}
                    </span>
                    {isSelf ? (
                      <button
                        onClick={() => deleteEvent(e.id)}
                        className="rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                        aria-label="Sil"
                      >
                        <Trash2 size={14} />
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* DOCS */}
      {tab === 'docs' ? (
        <section>
          {memberDocs.length === 0 ? (
            <Empty title="Belge yok" hint="Bu üye henüz belge paylaşmamış." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {memberDocs.map((d) => {
                const allowed = canViewDoc(d, me, myRole);
                return (
                  <button
                    key={d.id}
                    onClick={() => setViewDoc(d)}
                    className={cn(
                      cardCls,
                      'flex items-center gap-3 p-4 text-left transition hover:border-indigo-300 hover:shadow-md',
                      !allowed && 'border-rose-100 bg-rose-50/40',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        !allowed
                          ? 'bg-rose-100 text-rose-500'
                          : d.kind === 'note'
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-indigo-50 text-indigo-600',
                      )}
                    >
                      {allowed ? <FileText size={18} /> : <FileLock2 size={18} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-slate-800">
                        {d.name}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{
                            background: d.project_id
                              ? (projects.find((p) => p.id === d.project_id)
                                  ?.color ?? '#94a3b8')
                              : '#94a3b8',
                          }}
                        />
                        {d.project_id
                          ? (projects.find((p) => p.id === d.project_id)?.name ??
                            'Proje')
                          : 'Genel'}
                        <span className="text-slate-300">·</span>
                        {allowed ? (
                          <LockOpen size={11} className="text-emerald-500" />
                        ) : (
                          <Lock size={11} className="text-rose-500" />
                        )}
                        {allowed
                          ? 'Açık'
                          : `Kilitli · ${
                              d.allowed_role_ids
                                .map((rid) => roles.find((r) => r.id === rid)?.name)
                                .filter(Boolean)
                                .join(', ') || 'rol kısıtlı'
                            }`}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* event modal */}
      <Modal open={eventOpen} onClose={() => setEventOpen(false)} title="Ajandaya etkinlik ekle">
        <div className="space-y-4">
          <Field label="Başlık">
            <input
              className={inputCls}
              placeholder="Örn. Sprint planlama"
              value={eventForm.title}
              onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Tarih">
              <input
                type="date"
                className={inputCls}
                value={eventForm.date}
                onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
              />
            </Field>
            <Field label="Başlangıç">
              <input
                type="time"
                className={inputCls}
                value={eventForm.start}
                onChange={(e) => setEventForm({ ...eventForm, start: e.target.value })}
              />
            </Field>
            <Field label="Bitiş">
              <input
                type="time"
                className={inputCls}
                value={eventForm.end}
                onChange={(e) => setEventForm({ ...eventForm, end: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tür">
              <select
                className={inputCls}
                value={eventForm.kind}
                onChange={(e) =>
                  setEventForm({ ...eventForm, kind: e.target.value as AgendaEvent['kind'] })
                }
              >
                <option value="meeting">Toplantı</option>
                <option value="task">Görev</option>
                <option value="personal">Kişisel</option>
                <option value="other">Diğer</option>
              </select>
            </Field>
            <Field label="Konum">
              <input
                className={inputCls}
                placeholder="Zoom, Ofis…"
                value={eventForm.location}
                onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
              />
            </Field>
          </div>
          <button className={cn(btnPrimary, 'w-full')} onClick={submitEvent}>
            Ajandaya ekle
          </button>
        </div>
      </Modal>

      {/* doc viewer */}
      <Modal
        open={!!viewDoc}
        onClose={() => setViewDoc(null)}
        title="Belge"
        wide={!!viewDoc && viewDoc.kind === 'note'}
      >
        {viewDoc ? <DocViewer doc={viewDoc} onClose={() => setViewDoc(null)} /> : null}
      </Modal>
    </div>
  );
}
