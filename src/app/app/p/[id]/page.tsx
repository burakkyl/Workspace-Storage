'use client';

import { Suspense, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  FileLock2,
  FileText,
  FolderKanban,
  Lock,
  LockOpen,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
  Upload,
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
  Spinner,
} from '@/components/ui';
import { ClientOnly } from '@/components/client-only';
import { DocViewer } from '@/components/doc-viewer';
import { canViewDoc, useWorkspace } from '@/lib/store';
import type { DocMeta } from '@/lib/types';
import { cn, formatDay, formatSize, relativeTime } from '@/lib/utils';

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

export default function ProjectPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl">
          <Spinner label="Proje yükleniyor…" />
        </div>
      }
    >
      <ClientOnly
        fallback={
          <div className="mx-auto max-w-5xl">
            <Spinner label="Proje yükleniyor…" />
          </div>
        }
      >
        <ProjectPageInner />
      </ClientOnly>
    </Suspense>
  );
}

function ProjectPageInner() {
  const params = useParams<{ id: string }>();
  const id = String(params.id);
  const router = useRouter();
  const {
    projects,
    documents,
    profiles,
    roles,
    me,
    myRole,
    isAdmin,
    uploadFile,
    createNote,
    deleteProject,
    updateProject,
    toast,
  } = useWorkspace();

  const project = projects.find((p) => p.id === id);

  const [viewDoc, setViewDoc] = useState<DocMeta | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [noteForm, setNoteForm] = useState({ name: '', content: '' });
  const [editForm, setEditForm] = useState({
    name: '',
    description: '',
    color: PROJECT_COLORS[0],
  });
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const docs = useMemo(
    () =>
      documents
        .filter((d) => d.project_id === id)
        .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)),
    [documents, id],
  );

  const participants = useMemo(() => {
    const ids = new Set<string>(docs.map((d) => d.owner_id));
    if (project?.created_by) ids.add(project.created_by);
    return Array.from(ids)
      .map((pid) => profiles.find((p) => p.id === pid))
      .filter(Boolean) as (typeof profiles)[number][];
  }, [docs, project, profiles]);

  if (!project) {
    return (
      <div className="mx-auto max-w-5xl">
        <Empty
          title="Proje bulunamadı"
          hint="Proje silinmiş olabilir."
          action={
            <Link href="/app" className={cn(btnPrimary, 'mt-2')}>
              Projelere dön
            </Link>
          }
        />
      </div>
    );
  }

  const canManage = project.created_by === me?.id || isAdmin;

  const handleFile = async (file: File) => {
    setBusy(true);
    await uploadFile(file, [], project.id);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const submitNote = async () => {
    if (!noteForm.name.trim()) return;
    setBusy(true);
    const ok = await createNote(noteForm.name, noteForm.content, [], project.id);
    setBusy(false);
    if (ok) {
      setNoteOpen(false);
      setNoteForm({ name: '', content: '' });
    }
  };

  const openEdit = () => {
    setEditForm({
      name: project.name,
      description: project.description,
      color: project.color,
    });
    setEditOpen(true);
  };

  const submitEdit = async () => {
    if (!editForm.name.trim()) return;
    setBusy(true);
    const ok = await updateProject(project.id, editForm);
    setBusy(false);
    if (ok) setEditOpen(false);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* back */}
      <Link
        href="/app"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 transition hover:text-indigo-600"
      >
        <ArrowLeft size={16} /> Projeler
      </Link>

      {/* project header */}
      <section className={cn(cardCls, 'overflow-hidden')}>
        <div className="h-2 w-full" style={{ background: project.color }} />
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
                style={{
                  background: `${project.color}18`,
                  color: project.color,
                }}
              >
                <FolderKanban size={24} />
              </span>
              <div className="min-w-0">
                <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  {project.name}
                </h1>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
                  {project.description || 'Bu proje için açıklama eklenmemiş.'}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-400">
                  <span className="flex items-center gap-1">
                    <FileText size={12} /> {docs.length} dosya
                  </span>
                  <span className="flex items-center gap-1">
                    <Users size={12} /> {participants.length} katılımcı
                  </span>
                  <span>{formatDay(project.created_at)} tarihinde oluşturuldu</span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                className={btnPrimary}
              >
                <Upload size={15} />
                {busy ? 'Yükleniyor…' : 'Dosya yükle'}
              </button>
              <button onClick={() => setNoteOpen(true)} className={btnGhost}>
                <StickyNote size={15} /> Not oluştur
              </button>
              {canManage ? (
                <>
                  <button onClick={openEdit} className={btnGhost}>
                    <Pencil size={15} /> Düzenle
                  </button>
                  <button
                    onClick={async () => {
                      if (
                        !window.confirm(
                          `“${project.name}” projesi silinecek. Dosyalar “Genel”e taşınır. Emin misiniz?`,
                        )
                      )
                        return;
                      await deleteProject(project.id);
                      router.push('/app');
                    }}
                    className={cn(btnGhost, 'text-rose-600')}
                  >
                    <Trash2 size={15} />
                  </button>
                </>
              ) : null}
            </div>
          </div>

          {/* participants */}
          {participants.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Katkıda bulunanlar
              </span>
              <div className="flex flex-wrap gap-3">
                {participants.map((p) => (
                  <Link
                    key={p.id}
                    href={`/app/m/${p.id}`}
                    className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 transition hover:bg-slate-50"
                  >
                    <Avatar
                      name={p.full_name}
                      color={p.avatar_color}
                      size={26}
                      online={undefined}
                    />
                    <span className="text-xs font-bold text-slate-600">
                      {p.full_name}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
      </section>

      {/* files */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-800">
            Proje dosyaları ({docs.length})
          </h2>
          <span className="text-[11px] font-semibold text-slate-400">
            Her dosyada kimin yüklediği yazıyor
          </span>
        </div>

        {docs.length === 0 ? (
          <Empty
            title="Bu projede henüz dosya yok"
            hint="İlk dosyayı yükleyin veya bir not oluşturun; ekip aynı yerden görür."
            action={
              <div className="mt-2 flex gap-2">
                <button
                  onClick={() => fileRef.current?.click()}
                  className={btnPrimary}
                >
                  <Upload size={15} /> Dosya yükle
                </button>
                <button onClick={() => setNoteOpen(true)} className={btnGhost}>
                  <StickyNote size={15} /> Not oluştur
                </button>
              </div>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {docs.map((d) => {
              const allowed = canViewDoc(d, me, myRole);
              const owner = profiles.find((p) => p.id === d.owner_id);
              return (
                <button
                  key={d.id}
                  onClick={() => setViewDoc(d)}
                  className={cn(
                    cardCls,
                    'group flex flex-col p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md',
                    !allowed && 'border-rose-100 bg-gradient-to-br from-rose-50/60 to-white',
                  )}
                >
                  <div className="flex items-start gap-3">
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
                      {!allowed ? (
                        <FileLock2 size={18} />
                      ) : d.kind === 'note' ? (
                        <StickyNote size={18} />
                      ) : (
                        <FileText size={18} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold text-slate-800">
                        {d.name}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
                        {d.kind === 'note' ? 'Not' : formatSize(d.size)} ·{' '}
                        {relativeTime(d.created_at)}
                      </p>
                    </div>
                    {!allowed ? (
                      <Lock size={14} className="shrink-0 text-rose-400" />
                    ) : (
                      <LockOpen
                        size={14}
                        className="shrink-0 text-emerald-400 opacity-0 transition group-hover:opacity-100"
                      />
                    )}
                  </div>

                  {/* uploader */}
                  <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                    {owner ? (
                      <>
                        <Avatar
                          name={owner.full_name}
                          color={owner.avatar_color}
                          size={24}
                        />
                        <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-slate-600">
                          {owner.full_name} yükledi
                        </span>
                      </>
                    ) : (
                      <span className="flex-1 text-[11px] text-slate-400">
                        Bilinmeyen üye
                      </span>
                    )}
                    {!allowed ? (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                        Kilitli
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* note modal */}
      <Modal open={noteOpen} onClose={() => setNoteOpen(false)} title="Not oluştur" wide>
        <div className="space-y-4">
          <Field label="Belge adı">
            <input
              className={inputCls}
              placeholder="Örn. Keşif Raporu.md"
              value={noteForm.name}
              onChange={(e) => setNoteForm({ ...noteForm, name: e.target.value })}
            />
          </Field>
          <Field label="İçerik">
            <textarea
              className={cn(inputCls, 'min-h-[150px] resize-y font-mono text-[13px]')}
              placeholder="Notunuzu yazın…"
              value={noteForm.content}
              onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
            />
          </Field>
          <p className="text-[11px] text-slate-400">
            Not <strong>“{project.name}”</strong> projesine eklenir ve tüm ekibe
            açıktır. Rol kısıtı için Belgeler sayfasından “Erişim”i kullanın.
          </p>
          <button
            className={cn(btnPrimary, 'w-full')}
            disabled={busy || !noteForm.name.trim()}
            onClick={submitNote}
          >
            {busy ? 'Oluşturuluyor…' : 'Projeye ekle'}
          </button>
        </div>
      </Modal>

      {/* edit modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Projeyi düzenle">
        <div className="space-y-4">
          <Field label="Proje adı">
            <input
              className={inputCls}
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            />
          </Field>
          <Field label="Açıklama">
            <textarea
              className={cn(inputCls, 'min-h-[70px] resize-y')}
              value={editForm.description}
              onChange={(e) =>
                setEditForm({ ...editForm, description: e.target.value })
              }
            />
          </Field>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">
              Renk
            </span>
            <div className="flex flex-wrap gap-2">
              {PROJECT_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setEditForm({ ...editForm, color: c })}
                  className={cn(
                    'h-8 w-8 rounded-full transition',
                    editForm.color === c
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
            disabled={busy || !editForm.name.trim()}
            onClick={submitEdit}
          >
            {busy ? 'Kaydediliyor…' : 'Kaydet'}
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
