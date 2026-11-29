'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  CheckSquare,
  Copy,
  FileText,
  Link2,
  Lock,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Avatar,
  btnGhost,
  btnPrimary,
  cardCls,
  Empty,
  Field,
  inputCls,
  Modal,
  RoleBadge,
  Spinner,
} from '@/components/ui';
import { ClientOnly } from '@/components/client-only';
import { canViewDoc, useWorkspace } from '@/lib/store';
import { cn, formatDay, isToday, relativeTime } from '@/lib/utils';

export default function WorkspacePage() {
  return (
    <ClientOnly
      fallback={
        <div className="mx-auto max-w-6xl py-10">
          <Spinner label="Çalışma alanı yükleniyor…" />
        </div>
      }
    >
      <WorkspaceInner />
    </ClientOnly>
  );
}

function WorkspaceInner() {
  const {
    profiles,
    roles,
    tasks,
    activities,
    documents,
    online,
    me,
    myRole,
    isAdmin,
    createInvite,
    toast,
  } = useWorkspace();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteRoleId, setInviteRoleId] = useState('');
  const [inviteNote, setInviteNote] = useState('');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  const roleById = useMemo(
    () => Object.fromEntries(roles.map((r) => [r.id, r])),
    [roles],
  );

  const onlineSet = useMemo(() => new Set(online), [online]);
  const onlineMembers = profiles.filter((p) => onlineSet.has(p.id));

  const openTasks = tasks.filter((t) => t.status !== 'done');
  const lockedDocs = documents.filter(
    (d) => !canViewDoc(d, me, myRole),
  ).length;

  const stats = [
    { label: 'Üye', value: profiles.length, icon: Users, tint: 'text-indigo-600 bg-indigo-50' },
    {
      label: 'Çevrimiçi',
      value: onlineMembers.length,
      icon: Users,
      tint: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Açık iş',
      value: openTasks.length,
      icon: CheckSquare,
      tint: 'text-amber-600 bg-amber-50',
    },
    {
      label: 'Kilitli belge',
      value: lockedDocs,
      icon: Lock,
      tint: 'text-rose-600 bg-rose-50',
    },
  ];

  const recent = activities.slice(0, 8);

  const defaultRoleId =
    roles.find((r) => !r.is_admin)?.id ?? roles[0]?.id ?? '';

  const submitInvite = async () => {
    setInviteBusy(true);
    const code = await createInvite(
      inviteRoleId || defaultRoleId,
      inviteNote,
    );
    setInviteBusy(false);
    if (code) setCreatedCode(code);
  };

  const inviteLink = createdCode
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/invite/${createdCode}`
    : '';

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* page head */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {formatDay(new Date().toISOString())}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Çalışma Alanı
          </h1>
        </div>
        <button onClick={() => setInviteOpen(true)} className={btnPrimary}>
          <UserPlus size={16} /> Çalışan davet et
        </button>
      </div>

      {/* stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={cn(cardCls, 'p-4')}>
            <span className={cn('inline-flex rounded-lg p-2', s.tint)}>
              <s.icon size={16} />
            </span>
            <p className="mt-2 text-2xl font-extrabold tracking-tight">{s.value}</p>
            <p className="text-xs font-semibold text-slate-500">{s.label}</p>
          </div>
        ))}
      </div>

      {/* online now */}
      <section className={cn(cardCls, 'p-5')}>
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            Şu an çevrimiçi
          </h2>
          <span className="text-xs font-semibold text-slate-400">
            {onlineMembers.length} kişi
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-4">
          {onlineMembers.length === 0 ? (
            <p className="text-sm text-slate-400">
              Şu anda kimse bağlı değil. Sayfayı açık tutan üyeler burada görünür.
            </p>
          ) : (
            onlineMembers.map((p) => (
              <Link
                key={p.id}
                href={`/app/m/${p.id}`}
                className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition hover:bg-slate-50"
              >
                <Avatar
                  name={p.full_name}
                  color={p.avatar_color}
                  size={40}
                  online
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-800">
                    {p.full_name}
                    {p.id === me?.id ? ' (siz)' : ''}
                  </p>
                  <p className="truncate text-[11px] font-semibold text-emerald-600">
                    {roleById[p.role_id]?.name ?? ''}
                  </p>
                </div>
              </Link>
            ))
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* members */}
        <section className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-800">
              Ekip üyeleri ({profiles.length})
            </h2>
            <span className="text-xs text-slate-400">Alana tıklayıp detayları görün</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {profiles.map((p) => {
              const role = roleById[p.role_id] ?? null;
              const isOpen = onlineSet.has(p.id);
              const mine = tasks.filter(
                (t) => t.assignee_id === p.id && t.status !== 'done',
              ).length;
              const todayCount = activities.filter(
                (a) => a.member_id === p.id && isToday(a.created_at),
              ).length;
              return (
                <Link
                  key={p.id}
                  href={`/app/m/${p.id}`}
                  className={cn(
                    cardCls,
                    'group flex items-start gap-3.5 p-4 transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md',
                  )}
                >
                  <Avatar
                    name={p.full_name}
                    color={p.avatar_color}
                    size={46}
                    online={isOpen}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-extrabold text-slate-800">
                        {p.full_name}
                        {p.id === me?.id ? (
                          <span className="ml-1.5 text-[10px] font-bold text-indigo-500">
                            SİZ
                          </span>
                        ) : null}
                      </p>
                      <RoleBadge role={role} size="sm" />
                      {p.is_demo ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                          Demo
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-400">{p.title}</p>
                    <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] font-semibold text-slate-500">
                      <span className="flex items-center gap-1">
                        <CheckSquare size={12} className="text-amber-500" /> {mine} açık iş
                      </span>
                      <span className="flex items-center gap-1">
                        <FileText size={12} className="text-indigo-500" /> bugün{' '}
                        {todayCount} kayıt
                      </span>
                      <span
                        className={cn(
                          'flex items-center gap-1',
                          isOpen ? 'text-emerald-600' : 'text-slate-400',
                        )}
                      >
                        {isOpen
                          ? 'çevrimiçi'
                          : `son görülme ${relativeTime(p.last_seen)}`}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* activity feed */}
        <section>
          <h2 className="mb-3 text-sm font-extrabold text-slate-800">
            Son hareketler
          </h2>
          <div className={cn(cardCls, 'divide-y divide-slate-100 p-1')}>
            {recent.length === 0 ? (
              <div className="p-4">
                <Empty title="Henüz hareket yok" hint="Ekip yaptıklarında burada görünür." />
              </div>
            ) : (
              recent.map((a) => {
                const p = profiles.find((x) => x.id === a.member_id);
                return (
                  <div key={a.id} className="flex gap-3 px-4 py-3">
                    <Avatar
                      name={p?.full_name ?? '?'}
                      color={p?.avatar_color ?? '#64748b'}
                      size={30}
                    />
                    <div className="min-w-0">
                      <p className="text-xs leading-relaxed text-slate-600">
                        <span className="font-bold text-slate-800">
                          {p?.full_name ?? 'Bir üye'}
                        </span>{' '}
                        {a.text}
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold text-slate-400">
                        {relativeTime(a.created_at)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* invite modal */}
      <Modal
        open={inviteOpen}
        onClose={() => {
          setInviteOpen(false);
          setCreatedCode(null);
          setInviteNote('');
        }}
        title={createdCode ? 'Davet hazır' : 'Çalışan davet et'}
      >
        {createdCode ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-500">
                Davet kodu
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold tracking-[0.2em] text-indigo-700">
                {createdCode}
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <Link2 size={15} className="shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1 truncate text-xs text-slate-600">
                {inviteLink}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                className={btnGhost}
                onClick={() => {
                  navigator.clipboard?.writeText(inviteLink);
                  toast('Bağlantı kopyalandı.');
                }}
              >
                <Copy size={15} /> Bağlantıyı kopyala
              </button>
              <button
                className={btnPrimary}
                onClick={() => {
                  navigator.clipboard?.writeText(createdCode);
                  toast('Kod kopyalandı.');
                }}
              >
                <Copy size={15} /> Kodu kopyala
              </button>
            </div>
            <p className="text-center text-xs text-slate-400">
              Bu bağlantıyı yeni çalışana gönderin; kayıt olduğunda rolü otomatik
              atanır.
            </p>
            <button
              className={cn(btnPrimary, 'w-full')}
              onClick={() => {
                setInviteOpen(false);
                setCreatedCode(null);
                setInviteNote('');
              }}
            >
              Bitti
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <Field
              label="Atanacak rol"
              hint="Yeni üye bu rolle ekibe katılır (sonradan değiştirilebilir)."
            >
              <select
                className={inputCls}
                value={inviteRoleId || defaultRoleId}
                onChange={(e) => setInviteRoleId(e.target.value)}
              >
                {roles
                  .filter((r) => isAdmin || !r.is_admin)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Not (isteğe bağlı)" hint="Davet sayfasında görünür.">
              <input
                className={inputCls}
                placeholder="Örn. Tasarım ekibine katıl"
                value={inviteNote}
                onChange={(e) => setInviteNote(e.target.value)}
              />
            </Field>
            <button
              className={cn(btnPrimary, 'w-full')}
              disabled={inviteBusy}
              onClick={submitInvite}
            >
              <UserPlus size={16} />
              {inviteBusy ? 'Oluşturuluyor…' : 'Davet kodu oluştur'}
            </button>
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <CalendarDays size={12} /> Kod tek kullanımlıktır.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
