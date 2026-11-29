'use client';

import { useMemo, useState } from 'react';
import { CalendarPlus, MapPin, Trash2, Users } from 'lucide-react';
import {
  Avatar,
  btnPrimary,
  cardCls,
  Empty,
  Field,
  inputCls,
  Modal,
  Spinner,
} from '@/components/ui';
import { ClientOnly } from '@/components/client-only';
import { useWorkspace } from '@/lib/store';
import type { AgendaEvent } from '@/lib/types';
import { cn, dateForInput, formatDay, formatTime } from '@/lib/utils';

export default function AgendaPage() {
  return (
    <ClientOnly
      fallback={
        <div className="mx-auto max-w-4xl py-10">
          <Spinner label="Ajanda yükleniyor…" />
        </div>
      }
    >
      <AgendaInner />
    </ClientOnly>
  );
}

const kindLabel: Record<AgendaEvent['kind'], string> = {
  meeting: 'Toplantı',
  task: 'Görev',
  personal: 'Kişisel',
  other: 'Diğer',
};

const kindTint: Record<AgendaEvent['kind'], string> = {
  meeting: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  task: 'bg-amber-50 text-amber-700 border-amber-200',
  personal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  other: 'bg-slate-100 text-slate-600 border-slate-200',
};

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const same = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (same(d, today)) return 'Bugün';
  if (same(d, tomorrow)) return 'Yarın';
  return formatDay(iso);
}

function AgendaInner() {
  const { events, profiles, me, myRole, addEvent, deleteEvent } = useWorkspace();
  const [scope, setScope] = useState<'mine' | 'team'>('mine');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    date: dateForInput(new Date()),
    start: '09:00',
    end: '10:00',
    location: '',
    kind: 'meeting' as AgendaEvent['kind'],
    target: 'me' as 'me' | 'team' | 'members',
    memberIds: [] as string[],
  });
  const [busy, setBusy] = useState(false);

  const canPlan = !!myRole?.is_admin;

  const filtered = useMemo(() => {
    const list =
      scope === 'mine'
        ? events.filter(
            (e) => e.member_id === me?.id || e.member_id === null,
          )
        : events;
    return [...list].sort(
      (a, b) => +new Date(a.start_at) - +new Date(b.start_at),
    );
  }, [events, scope, me]);

  const groups = useMemo(() => {
    const map = new Map<string, AgendaEvent[]>();
    for (const e of filtered) {
      const key = e.start_at.slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const submit = async () => {
    if (!form.title.trim()) return;
    if (form.target === 'members' && form.memberIds.length === 0) return;
    setBusy(true);
    const start = new Date(`${form.date}T${form.start}`);
    const end = new Date(`${form.date}T${form.end}`);
    await addEvent({
      title: form.title,
      startAt: start.toISOString(),
      endAt: end > start ? end.toISOString() : null,
      location: form.location,
      kind: form.kind,
      team: canPlan && form.target === 'team',
      memberIds:
        canPlan && form.target === 'members' ? form.memberIds : undefined,
    });
    setBusy(false);
    setOpen(false);
    setForm({
      ...form,
      title: '',
      location: '',
      target: 'me',
      memberIds: [],
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Ajanda</h1>
          <p className="mt-1 text-sm text-slate-500">
            {canPlan
              ? 'Kendi programınızı ekleyin; “Tüm ekip” seçerek herkese plan yaptırın.'
              : 'Kendi programınızı oluşturun; ekip planları da burada görünür.'}
          </p>
        </div>
        <button onClick={() => setOpen(true)} className={btnPrimary}>
          <CalendarPlus size={16} /> Etkinlik ekle
        </button>
      </div>

      <div className="flex gap-2">
        {(
          [
            { key: 'mine', label: 'Benim ajandam' },
            { key: 'team', label: 'Takım ajandası' },
          ] as const
        ).map((s) => (
          <button
            key={s.key}
            onClick={() => setScope(s.key)}
            className={cn(
              'flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition sm:text-sm',
              scope === s.key
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300',
            )}
          >
            {s.key === 'team' ? <Users size={14} /> : null}
            {s.label}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <Empty
          title="Etkinlik yok"
          hint={
            scope === 'mine'
              ? 'Kendi programınızı ekleyin; tüm ekip planları da burada görünür.'
              : 'Takımda planlanmış etkinlik bulunmuyor.'
          }
          action={
            <button onClick={() => setOpen(true)} className={cn(btnPrimary, 'mt-2')}>
              <CalendarPlus size={15} /> Etkinlik ekle
            </button>
          }
        />
      ) : (
        <div className="space-y-6">
          {groups.map(([day, items]) => {
            const past = +new Date(`${day}T23:59:59`) < Date.now();
            return (
              <section key={day}>
                <div className="mb-2.5 flex items-center gap-3">
                  <h2
                    className={cn(
                      'text-sm font-extrabold',
                      past ? 'text-slate-400' : 'text-slate-800',
                    )}
                  >
                    {dayLabel(items[0].start_at)}
                  </h2>
                  <span className="h-px flex-1 bg-slate-200" />
                  <span className="text-[11px] font-semibold text-slate-400">
                    {items.length} etkinlik
                  </span>
                </div>
                <div className="space-y-2.5">
                  {items.map((e) => {
                    const member = profiles.find((p) => p.id === e.member_id);
                    const canDelete =
                      e.member_id === me?.id || !!myRole?.is_admin;
                    return (
                      <div
                        key={e.id}
                        className={cn(
                          cardCls,
                          'flex flex-wrap items-center gap-3 p-4',
                          past && 'opacity-60',
                        )}
                      >
                        <div className="w-14 shrink-0 text-right">
                          <p className="text-sm font-extrabold text-slate-800">
                            {formatTime(e.start_at)}
                          </p>
                          {e.end_at ? (
                            <p className="text-[11px] font-semibold text-slate-400">
                              {formatTime(e.end_at)}
                            </p>
                          ) : null}
                        </div>
                        <span className="h-10 w-px bg-slate-100" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-800">
                            {e.title}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                            {e.location ? (
                              <span className="flex items-center gap-1">
                                <MapPin size={11} /> {e.location}
                              </span>
                            ) : null}
                            {!e.member_id ? (
                              <span className="flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-600">
                                <Users size={10} /> Tüm ekip
                              </span>
                            ) : scope === 'team' && member ? (
                              <span className="flex items-center gap-1.5">
                                <Avatar
                                  name={member.full_name}
                                  color={member.avatar_color}
                                  size={16}
                                />
                                {member.full_name}
                              </span>
                            ) : null}
                          </p>
                        </div>
                        <span
                          className={cn(
                            'rounded-full border px-2.5 py-1 text-[10px] font-bold',
                            kindTint[e.kind],
                          )}
                        >
                          {kindLabel[e.kind]}
                        </span>
                        {canDelete ? (
                          <button
                            onClick={() => deleteEvent(e.id)}
                            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                            aria-label="Etkinliği sil"
                          >
                            <Trash2 size={14} />
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Etkinlik ekle">
        <div className="space-y-4">
          <Field label="Başlık">
            <input
              className={inputCls}
              placeholder="Örn. Haftalık ekip toplantısı"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Tarih">
              <input
                type="date"
                className={inputCls}
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </Field>
            <Field label="Başlangıç">
              <input
                type="time"
                className={inputCls}
                value={form.start}
                onChange={(e) => setForm({ ...form, start: e.target.value })}
              />
            </Field>
            <Field label="Bitiş">
              <input
                type="time"
                className={inputCls}
                value={form.end}
                onChange={(e) => setForm({ ...form, end: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tür">
              <select
                className={inputCls}
                value={form.kind}
                onChange={(e) =>
                  setForm({ ...form, kind: e.target.value as AgendaEvent['kind'] })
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
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </Field>
          </div>
          {canPlan ? (
            <Field
              label="Kime"
              hint={
                form.target === 'team'
                  ? 'Tüm ekip üyelerinin ajandasında görünür.'
                  : form.target === 'members'
                    ? 'Seçili her üyeye ayrı etkinlik kopyalanır.'
                    : 'Yalnız kendi ajandanıza eklenir.'
              }
            >
              <select
                className={inputCls}
                value={form.target}
                onChange={(e) =>
                  setForm({
                    ...form,
                    target: e.target.value as 'me' | 'team' | 'members',
                  })
                }
              >
                <option value="me">Benim (kişisel)</option>
                <option value="team">Tüm ekip</option>
                <option value="members">Belirli üyeler…</option>
              </select>
            </Field>
          ) : null}
          {canPlan && form.target === 'members' ? (
            <div className="grid gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 sm:grid-cols-2">
              {profiles.map((p) => {
                const checked = form.memberIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={cn(
                      'flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition',
                      checked
                        ? 'bg-white font-bold text-slate-800 shadow-sm ring-1 ring-indigo-300'
                        : 'font-semibold text-slate-600 hover:bg-white/70',
                    )}
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 shrink-0 accent-indigo-600"
                      checked={checked}
                      onChange={() =>
                        setForm((f) => ({
                          ...f,
                          memberIds: checked
                            ? f.memberIds.filter((x) => x !== p.id)
                            : [...f.memberIds, p.id],
                        }))
                      }
                    />
                    <Avatar
                      name={p.full_name}
                      color={p.avatar_color}
                      size={22}
                    />
                    <span className="min-w-0 truncate">
                      {p.full_name}
                      {p.id === me?.id ? ' (siz)' : ''}
                    </span>
                  </label>
                );
              })}
            </div>
          ) : null}
          <button
            className={cn(btnPrimary, 'w-full')}
            disabled={
              busy ||
              !form.title.trim() ||
              (form.target === 'members' && form.memberIds.length === 0)
            }
            onClick={submit}
          >
            {busy
              ? 'Ekleniyor…'
              : form.target === 'team'
                ? 'Tüm ekip için planla'
                : form.target === 'members' && form.memberIds.length > 0
                  ? `${form.memberIds.length} üyeye planla`
                  : 'Ajandaya ekle'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
