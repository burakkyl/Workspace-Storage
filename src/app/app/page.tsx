'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CalendarDays,
  Cloud,
  Copy,
  FileText,
  FolderKanban,
  FolderPlus,
  Link2,
  ShieldHalf,
  UserPlus,
  Users,
  Video,
  Wifi,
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
  PageHeader,
  RoleBadge,
  Section,
  Spinner,
  StatTile,
} from '@/components/ui';
import { ClientOnly } from '@/components/client-only';
import { useWorkspace } from '@/lib/store';
import { msConnected } from '@/lib/microsoft';
import { cn, formatDay, relativeTime } from '@/lib/utils';

const PROJECT_COLORS = [
  '#4f46e5',
  '#0891b2',
  '#059669',
  '#d97706',
  '#db2777',
  '#7c3aed',
  '#dc2626',
  '#0284c7',
];

export default function WorkspacePage() {
  return (
    <ClientOnly
      fallback={
        <div className="mx-auto max-w-6xl py-10">
          <Spinner label="Projeler yükleniyor…" />
        </div>
      }
    >
      <HomeInner />
    </ClientOnly>
  );
}

function HomeInner() {
  const router = useRouter();
  const {
    profiles,
    roles,
    tasks,
    activities,
    documents,
    projects,
    online,
    me,
    myRole,
    createInvite,
    createProject,
    isAdmin,
    toast,
  } = useWorkspace();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteRoleId, setInviteRoleId] = useState('');
  const [inviteNote, setInviteNote] = useState('');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  const [projectOpen, setProjectOpen] = useState(false);
  const [projectForm, setProjectForm] = useState({
    name: '',
    description: '',
    color: PROJECT_COLORS[0],
  });
  const [projectBusy, setProjectBusy] = useState(false);

  const [msOk, setMsOk] = useState(false);
  useEffect(() => {
    setMsOk(msConnected());
  }, []);

  const roleById = useMemo(
    () => Object.fromEntries(roles.map((r) => [r.id, r])),
    [roles],
  );
  const onlineSet = useMemo(() => new Set(online), [online]);
  const onlineMembers = profiles.filter((p) => onlineSet.has(p.id));

  const defaultRoleId =
    roles.find((r) => !r.is_admin)?.id ?? roles[0]?.id ?? '';

  const submitInvite = async () => {
    setInviteBusy(true);
    const code = await createInvite(inviteRoleId || defaultRoleId, inviteNote);
    setInviteBusy(false);
    if (code) setCreatedCode(code);
  };

  const inviteLink = createdCode
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/invite/${createdCode}`
    : '';

  const submitProject = async () => {
    if (!projectForm.name.trim()) return;
    setProjectBusy(true);
    const id = await createProject(projectForm);
    setProjectBusy(false);
    if (id) {
      setProjectOpen(false);
      setProjectForm({ name: '', description: '', color: PROJECT_COLORS[0] });
      router.push(`/app/p/${id}`);
    }
  };

  const projectStats = (projectId: string) => {
    const docs = documents.filter((d) => d.project_id === projectId);
    const ownerIds = Array.from(new Set(docs.map((d) => d.owner_id)));
    return { docs, ownerIds };
  };

  const recent = activities.slice(0, 8);
  const firstName = me?.full_name.split(' ')[0] ?? '';

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      {/* ===== BAŞLIK ===== */}
      <PageHeader
        eyebrow={formatDay(new Date().toISOString())}
        title={`Merhaba, ${firstName}`}
        description="Bugün ekip ne yapıyor, projelerde neler var — hepsi burada."
        actions={
          <>
            {isAdmin ? (
              <Link href="/app/admin" className={btnGhost}>
                <ShieldHalf size={15} /> Yönetim
              </Link>
            ) : null}
            <Link href="/app/meetings" className={btnGhost}>
              <Video size={15} /> Toplantı
            </Link>
            <button onClick={() => setInviteOpen(true)} className={btnGhost}>
              <UserPlus size={15} /> Davet et
            </button>
            <button onClick={() => setProjectOpen(true)} className={btnPrimary}>
              <FolderPlus size={16} /> Yeni proje
            </button>
          </>
        }
      />

      {/* ===== BAKIŞTA ÖZET ===== */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Projeler"
          value={projects.length}
          icon={FolderKanban}
          tone="indigo"
        />
        <StatTile
          label="Dosyalar"
          value={documents.length}
          icon={FileText}
          tone="sky"
        />
        <StatTile
          label="Ekip"
          value={profiles.length}
          icon={Users}
          tone="amber"
        />
        <StatTile
          label="Çevrimiçi"
          value={onlineMembers.length}
          icon={Wifi}
          tone="emerald"
        />
      </div>

      {/* ===== MICROSOFT BAĞLANTISI ===== */}
      <div
        className={cn(
          cardCls,
          'flex flex-wrap items-center gap-4 border-sky-100 bg-gradient-to-r from-sky-50 to-white p-4',
        )}
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-sky-600 shadow-sm ring-1 ring-sky-100">
          <Cloud size={20} strokeWidth={2.25} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-slate-800">
            Microsoft Office & AutoCAD
          </p>
          <p className="text-xs leading-relaxed text-slate-500">
            OneDrive’dan Word, Excel, PowerPoint ve{' '}
            <span className="font-bold text-slate-600">.dwg</span> dosyalarını
            doğrudan projeye aktar.
          </p>
        </div>
        <Link href="/app/connections" className={btnPrimary}>
          {msOk ? 'Dosyaları aktar' : 'Bağla'} <ArrowRight size={15} />
        </Link>
      </div>

      {/* ===== PROJELER ===== */}
      <Section
        title="Projeler"
        action={
          <span className="text-xs font-semibold text-slate-400">
            Her projede tüm dosyalar ve kimin yüklediği tek yerde
          </span>
        }
      >
        {projects.length === 0 ? (
          <Empty
            title="Henüz proje yok"
            hint="İlk projenizi oluşturun: “Bahçelievler Okul Projesi” gibi başlıklı alanlarda ekip dosyalarını paylaşır."
            action={
              <button
                onClick={() => setProjectOpen(true)}
                className={cn(btnPrimary, 'mt-2')}
              >
                <FolderPlus size={15} /> Yeni proje oluştur
              </button>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => {
              const { docs, ownerIds } = projectStats(p.id);
              const lastDoc = docs[0];
              return (
                <Link
                  key={p.id}
                  href={`/app/p/${p.id}`}
                  className={cn(
                    cardCls,
                    'group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg',
                  )}
                >
                  <div className="h-1.5 w-full" style={{ background: p.color }} />
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start gap-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          background: `${p.color}18`,
                          color: p.color,
                        }}
                      >
                        <FolderKanban size={19} strokeWidth={2.25} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-[15px] font-extrabold text-slate-800 group-hover:text-indigo-700">
                          {p.name}
                        </h3>
                        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {p.description || 'Açıklama eklenmedi.'}
                        </p>
                      </div>
                      <ArrowRight
                        size={16}
                        className="mt-1 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-500"
                      />
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <div className="flex -space-x-2">
                        {ownerIds.slice(0, 4).map((oid) => {
                          const op = profiles.find((x) => x.id === oid);
                          if (!op) return null;
                          return (
                            <span key={oid} className="rounded-full ring-2 ring-white">
                              <Avatar
                                name={op.full_name}
                                color={op.avatar_color}
                                size={24}
                              />
                            </span>
                          );
                        })}
                        {ownerIds.length > 4 ? (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[9px] font-bold text-slate-600 ring-2 ring-white">
                            +{ownerIds.length - 4}
                          </span>
                        ) : null}
                      </div>
                      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-400">
                        <FileText size={12} /> {docs.length} dosya
                        {lastDoc ? (
                          <span className="ml-1 font-medium text-slate-300">
                            · {relativeTime(lastDoc.created_at)}
                          </span>
                        ) : null}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Section>

      {/* ===== EKİP + HAREKETLER ===== */}
      <div className="grid gap-7 lg:grid-cols-2">
        <Section
          title="Ekip"
          action={
            <button
              onClick={() => setInviteOpen(true)}
              className="text-xs font-bold text-indigo-600 transition hover:text-indigo-500 hover:underline"
            >
              + Çalışan davet et
            </button>
          }
        >
          <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {onlineMembers.length} çevrimiçi
            </span>
            <span>· tıklayınca o kişinin tüm alanı açılır</span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {profiles.map((p) => {
              const role = roleById[p.role_id] ?? null;
              const isOpen = onlineSet.has(p.id);
              const mine = tasks.filter(
                (t) => t.assignee_id === p.id && t.status !== 'done',
              ).length;
              const fileCount = documents.filter(
                (d) => d.owner_id === p.id,
              ).length;
              return (
                <Link
                  key={p.id}
                  href={`/app/m/${p.id}`}
                  className={cn(
                    cardCls,
                    'flex items-center gap-3 p-3.5 transition hover:border-indigo-300 hover:shadow-md',
                  )}
                >
                  <Avatar
                    name={p.full_name}
                    color={p.avatar_color}
                    size={42}
                    online={isOpen}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-slate-800">
                      {p.full_name}
                      {p.id === me?.id ? (
                        <span className="ml-1.5 text-[10px] font-bold text-indigo-500">
                          SİZ
                        </span>
                      ) : null}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <RoleBadge role={role} size="sm" />
                      <span className="text-[10px] font-semibold text-slate-400">
                        {fileCount} dosya · {mine} açık iş
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </Section>

        <Section title="Son hareketler">
          <div className={cn(cardCls, 'divide-y divide-slate-100 p-1')}>
            {recent.length === 0 ? (
              <div className="p-4">
                <Empty
                  title="Henüz hareket yok"
                  hint="Ekip yaptıklarında burada görünür."
                />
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
        </Section>
      </div>

      {/* ===== MODALS ===== */}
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
                <Copy size={15} /> Bağlantı
              </button>
              <button
                className={btnPrimary}
                onClick={() => {
                  navigator.clipboard?.writeText(createdCode);
                  toast('Kod kopyalandı.');
                }}
              >
                <Copy size={15} /> Kod
              </button>
            </div>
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
            <Field label="Atanacak rol">
              <select
                className={inputCls}
                value={inviteRoleId || defaultRoleId}
                onChange={(e) => setInviteRoleId(e.target.value)}
              >
                {roles
                  .filter((r) => myRole?.is_admin || !r.is_admin)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Not (isteğe bağlı)">
              <input
                className={inputCls}
                placeholder="Örn. Mühendislik ekibine katıl"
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

      <Modal
        open={projectOpen}
        onClose={() => setProjectOpen(false)}
        title="Yeni proje"
      >
        <div className="space-y-4">
          <Field label="Proje adı" hint="Örn. Bahçelievler Okul Projesi">
            <input
              className={inputCls}
              placeholder="Proje başlığı"
              value={projectForm.name}
              onChange={(e) =>
                setProjectForm({ ...projectForm, name: e.target.value })
              }
            />
          </Field>
          <Field label="Açıklama">
            <textarea
              className={cn(inputCls, 'min-h-[70px] resize-y')}
              placeholder="Kısa proje tanımı…"
              value={projectForm.description}
              onChange={(e) =>
                setProjectForm({ ...projectForm, description: e.target.value })
              }
            />
          </Field>
          <div>
            <span className="mb-1.5 block text-xs font-bold text-slate-600">
              Renk
            </span>
            <div className="flex flex-wrap gap-2">
              {PROJECT_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setProjectForm({ ...projectForm, color: c })}
                  className={cn(
                    'h-8 w-8 rounded-full transition',
                    projectForm.color === c
                      ? 'ring-2 ring-offset-2 ring-slate-400'
                      : 'hover:scale-110',
                  )}
                  style={{ background: c }}
                  aria-label={`Renk ${c}`}
                />
              ))}
            </div>
          </div>
          <button
            className={cn(btnPrimary, 'w-full')}
            disabled={projectBusy || !projectForm.name.trim()}
            onClick={submitProject}
          >
            <FolderPlus size={16} />
            {projectBusy ? 'Oluşturuluyor…' : 'Projeyi oluştur'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
