'use client';

import { useMemo, useState } from 'react';
import {
  Copy,
  KeyRound,
  Plus,
  ShieldHalf,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import {
  Avatar,
  btnGhost,
  btnPrimary,
  cardCls,
  Empty,
  Field,
  inputCls,
  RoleBadge,
  Spinner,
} from '@/components/ui';
import { ClientOnly } from '@/components/client-only';
import { useWorkspace } from '@/lib/store';
import { cn, formatDay, relativeTime } from '@/lib/utils';

type TabKey = 'members' | 'roles' | 'invites';

export default function AdminPage() {
  return (
    <ClientOnly
      fallback={
        <div className="mx-auto max-w-5xl py-10">
          <Spinner label="Yönetim yükleniyor…" />
        </div>
      }
    >
      <AdminInner />
    </ClientOnly>
  );
}

function AdminInner() {
  const {
    isAdmin,
    me,
    profiles,
    roles,
    invitations,
    online,
    setMemberRole,
    removeMember,
    addRole,
    deleteRole,
    createInvite,
    revokeInvite,
    toast,
  } = useWorkspace();

  const [tab, setTab] = useState<TabKey>('members');
  const [roleName, setRoleName] = useState('');
  const [roleColor, setRoleColor] = useState('#7c3aed');
  const [inviteRoleId, setInviteRoleId] = useState('');
  const [inviteNote, setInviteNote] = useState('');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [lastCode, setLastCode] = useState<string | null>(null);

  const roleById = useMemo(
    () => Object.fromEntries(roles.map((r) => [r.id, r])),
    [roles],
  );

  const defaultRoleId = roles.find((r) => !r.is_admin)?.id ?? roles[0]?.id ?? '';

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-3xl">
        <Empty
          title="Bu sayfa yalnızca yöneticilere açık"
          hint="Rol ve üye yönetimi için yönetici rolüne ihtiyacınız var."
        />
      </div>
    );
  }

  const pendingInvites = invitations.filter((i) => !i.used_by);
  const usedInvites = invitations.filter((i) => i.used_by);

  const submitInvite = async () => {
    setInviteBusy(true);
    const code = await createInvite(inviteRoleId || defaultRoleId, inviteNote);
    setInviteBusy(false);
    if (code) {
      setLastCode(code);
      setInviteNote('');
    }
  };

  const inviteLink = (code: string) =>
    `${typeof window !== 'undefined' ? window.location.origin : ''}/invite/${code}`;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
          <ShieldHalf size={13} /> Yönetici paneli
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Yönetim
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Üyeleri, rolleri ve davetleri buradan yönetin.
        </p>
      </div>

      {/* tabs */}
      <div className="flex gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
        {(
          [
            { key: 'members', label: 'Üyeler', icon: UserRound },
            { key: 'roles', label: 'Roller', icon: ShieldHalf },
            { key: 'invites', label: 'Davetler', icon: KeyRound },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-sm',
              tab === t.key
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-500 hover:bg-slate-50',
            )}
          >
            <t.icon size={15} /> {t.label}
            {t.key === 'invites' && pendingInvites.length > 0 ? (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px]',
                  tab === t.key
                    ? 'bg-white/25 text-white'
                    : 'bg-indigo-100 text-indigo-700',
                )}
              >
                {pendingInvites.length}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {/* MEMBERS */}
      {tab === 'members' ? (
        <section className={cn(cardCls, 'divide-y divide-slate-100 overflow-hidden')}>
          {profiles.map((p) => {
            const role = roleById[p.role_id] ?? null;
            const isOnline = online.includes(p.id);
            const isMe = p.id === me?.id;
            return (
              <div key={p.id} className="flex flex-wrap items-center gap-3 p-4">
                <Avatar
                  name={p.full_name}
                  color={p.avatar_color}
                  size={42}
                  online={isOnline}
                />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-slate-800">
                    {p.full_name}
                    {isMe ? (
                      <span className="text-[10px] font-bold text-indigo-500">SİZ</span>
                    ) : null}
                    {p.is_demo ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                        Demo
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {p.title} ·{' '}
                    {isOnline ? (
                      <span className="font-semibold text-emerald-600">çevrimiçi</span>
                    ) : (
                      `son görülme ${relativeTime(p.last_seen)}`
                    )}
                  </p>
                </div>
                <select
                  className={cn(inputCls, 'w-auto min-w-[170px] py-2')}
                  value={p.role_id}
                  disabled={isMe}
                  onChange={(e) => setMemberRole(p.id, e.target.value)}
                  title={isMe ? 'Kendi rolünüzü değiştiremezsiniz' : 'Rol ata'}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <RoleBadge role={role} size="sm" />
                {!isMe ? (
                  <button
                    onClick={async () => {
                      if (
                        !window.confirm(
                          `${p.full_name} çalışma alanından çıkarılacak. Tüm işleri, belgeleri ve ajandası silinir. Emin misiniz?`,
                        )
                      )
                        return;
                      await removeMember(p.id);
                    }}
                    className="rounded-lg p-2 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                    aria-label="Üyeyi çıkar"
                  >
                    <Trash2 size={16} />
                  </button>
                ) : null}
              </div>
            );
          })}
        </section>
      ) : null}

      {/* ROLES */}
      {tab === 'roles' ? (
        <section className="space-y-4">
          <div className={cn(cardCls, 'p-4')}>
            <h2 className="text-sm font-extrabold text-slate-700">Yeni rol oluştur</h2>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <div className="min-w-[180px] flex-1">
                <Field label="Rol adı">
                  <input
                    className={inputCls}
                    placeholder="Örn. Satış Ekibi"
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                  />
                </Field>
              </div>
              <div>
                <Field label="Renk">
                  <input
                    type="color"
                    className="h-[42px] w-16 cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                    value={roleColor}
                    onChange={(e) => setRoleColor(e.target.value)}
                  />
                </Field>
              </div>
              <button
                className={btnPrimary}
                disabled={!roleName.trim()}
                onClick={async () => {
                  const ok = await addRole(roleName, roleColor);
                  if (ok) setRoleName('');
                }}
              >
                <Plus size={15} /> Rol ekle
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {roles.map((r) => {
              const count = profiles.filter((p) => p.role_id === r.id).length;
              return (
                <div key={r.id} className={cn(cardCls, 'flex items-center gap-3 p-4')}>
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-extrabold text-white"
                    style={{ background: r.color }}
                  >
                    {r.name.charAt(0).toLocaleUpperCase('tr-TR')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-slate-800">
                      {r.name}
                      {r.is_system ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                          Sistem
                        </span>
                      ) : null}
                      {r.is_admin ? (
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-600">
                          Yönetici
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-slate-400">{count} üye</p>
                  </div>
                  {!r.is_system ? (
                    <button
                      onClick={async () => {
                        if (count > 0) {
                          toast('Bu rolü kullanan üyeler var.', 'error');
                          return;
                        }
                        if (!window.confirm(`“${r.name}” rolü silinsin mi?`)) return;
                        await deleteRole(r.id);
                      }}
                      className="rounded-lg p-2 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                      aria-label="Rolü sil"
                    >
                      <Trash2 size={16} />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* INVITES */}
      {tab === 'invites' ? (
        <section className="space-y-4">
          <div className={cn(cardCls, 'p-4')}>
            <h2 className="text-sm font-extrabold text-slate-700">Yeni davet</h2>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <div className="min-w-[180px] flex-1">
                <Field label="Verilecek rol">
                  <select
                    className={inputCls}
                    value={inviteRoleId || defaultRoleId}
                    onChange={(e) => setInviteRoleId(e.target.value)}
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="min-w-[180px] flex-1">
                <Field label="Not (isteğe bağlı)">
                  <input
                    className={inputCls}
                    placeholder="Örn. Pazarlama ekibi"
                    value={inviteNote}
                    onChange={(e) => setInviteNote(e.target.value)}
                  />
                </Field>
              </div>
              <button
                className={btnPrimary}
                disabled={inviteBusy}
                onClick={submitInvite}
              >
                <KeyRound size={15} />
                {inviteBusy ? 'Oluşturuluyor…' : 'Kod oluştur'}
              </button>
            </div>
            {lastCode ? (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50 p-3.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                    Son oluşturulan kod
                  </p>
                  <p className="font-mono text-lg font-extrabold tracking-[0.18em] text-indigo-700">
                    {lastCode}
                  </p>
                  <p className="truncate text-[11px] text-indigo-400">
                    {inviteLink(lastCode)}
                  </p>
                </div>
                <button
                  className={btnGhost}
                  onClick={() => {
                    navigator.clipboard?.writeText(inviteLink(lastCode));
                    toast('Bağlantı kopyalandı.');
                  }}
                >
                  <Copy size={14} /> Kopyala
                </button>
                <button
                  className="rounded-lg p-2 text-indigo-400 hover:text-indigo-700"
                  onClick={() => setLastCode(null)}
                  aria-label="Kapat"
                >
                  <X size={16} />
                </button>
              </div>
            ) : null}
          </div>

          <div>
            <h2 className="mb-2.5 text-sm font-extrabold text-slate-700">
              Kullanılmamış davetler ({pendingInvites.length})
            </h2>
            {pendingInvites.length === 0 ? (
              <Empty title="Bekleyen davet yok" hint="Yukarıdan yeni davet kodu oluşturun." />
            ) : (
              <div className={cn(cardCls, 'divide-y divide-slate-100 overflow-hidden')}>
                {pendingInvites.map((i) => (
                  <div key={i.id} className="flex flex-wrap items-center gap-3 p-4">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 font-mono text-sm font-extrabold text-indigo-600">
                      <KeyRound size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-sm font-extrabold tracking-widest text-slate-800">
                        {i.code}
                      </p>
                      <p className="truncate text-xs text-slate-400">
                        {roleById[i.role_id]?.name ?? '—'}
                        {i.note ? ` · ${i.note}` : ''} · {formatDay(i.created_at)}
                      </p>
                    </div>
                    <button
                      className={btnGhost}
                      onClick={() => {
                        navigator.clipboard?.writeText(inviteLink(i.code));
                        toast('Bağlantı kopyalandı.');
                      }}
                    >
                      <Copy size={14} /> Bağlantı
                    </button>
                    <button
                      className="rounded-lg p-2 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                      onClick={() => revokeInvite(i.id)}
                      aria-label="Daveti iptal et"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {usedInvites.length > 0 ? (
            <div>
              <h2 className="mb-2.5 text-sm font-extrabold text-slate-700">
                Kullanılan davetler ({usedInvites.length})
              </h2>
              <div className={cn(cardCls, 'divide-y divide-slate-100 overflow-hidden')}>
                {usedInvites.map((i) => {
                  const user = profiles.find((p) => p.id === i.used_by);
                  return (
                    <div key={i.id} className="flex flex-wrap items-center gap-3 p-4">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                        <UserRound size={16} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-slate-700">
                          {user?.full_name ?? 'Bir üye'} katıldı
                        </p>
                        <p className="truncate text-xs text-slate-400">
                          <span className="font-mono">{i.code}</span> ·{' '}
                          {roleById[i.role_id]?.name ?? '—'} ·{' '}
                          {i.used_at ? formatDay(i.used_at) : ''}
                        </p>
                      </div>
                      <RoleBadge role={roleById[i.role_id] ?? null} size="sm" />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
