'use client';
import { useMemo, useRef, useState } from 'react';
import {
  FileLock2,
  FileText,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  StickyNote,
  Trash2,
  Upload,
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
} from '@/components/ui';
import { DocViewer } from '@/components/doc-viewer';
import { canViewDoc, useWorkspace } from '@/lib/store';
import type { DocMeta } from '@/lib/types';
import { cn, formatDay, formatSize } from '@/lib/utils';

export default function DocumentsPage() {
  const {
    documents,
    roles,
    profiles,
    me,
    myRole,
    createNote,
    uploadFile,
    setDocumentRoles,
    setDocumentProject,
    deleteDocument,
    projects,
  } = useWorkspace();

  const [query, setQuery] = useState('');
  const [viewDoc, setViewDoc] = useState<DocMeta | null>(null);
  const [manageDoc, setManageDoc] = useState<DocMeta | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteForm, setNoteForm] = useState({ name: '', content: '' });
  const [noteRoles, setNoteRoles] = useState<string[]>([]);
  const [manageRoles, setManageRoles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [projectFilter, setProjectFilter] = useState<
    'all' | 'general' | string
  >('all');
  const [targetProject, setTargetProject] = useState<string>('');
  const [noteProject, setNoteProject] = useState<string>('');
  const [manageProject, setManageProject] = useState<string>('');
  const fileRef = useRef<HTMLInputElement>(null);

  const roleById = useMemo(
    () => Object.fromEntries(roles.map((r) => [r.id, r])),
    [roles],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    return documents.filter((d) => {
      if (projectFilter === 'general' && d.project_id !== null) return false;
      if (
        projectFilter !== 'all' &&
        projectFilter !== 'general' &&
        d.project_id !== projectFilter
      )
        return false;
      if (!q) return true;
      return d.name.toLocaleLowerCase('tr-TR').includes(q);
    });
  }, [documents, query, projectFilter]);

  const projectNameOf = (pid: string | null) =>
    pid ? (projects.find((p) => p.id === pid)?.name ?? 'Proje') : 'Genel';

  const openManage = (doc: DocMeta) => {
    setManageDoc(doc);
    setManageRoles([...(doc.allowed_role_ids ?? [])]);
    setManageProject(doc.project_id ?? '');
  };

  const submitNote = async () => {
    if (!noteForm.name.trim()) return;
    setBusy(true);
    const ok = await createNote(
      noteForm.name,
      noteForm.content,
      noteRoles,
      noteProject || null,
    );
    setBusy(false);
    if (ok) {
      setNoteOpen(false);
      setNoteForm({ name: '', content: '' });
      setNoteRoles([]);
      setNoteProject('');
    }
  };

  const handleFile = async (file: File) => {
    setBusy(true);
    await uploadFile(file, [], targetProject || null);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const saveManage = async () => {
    if (!manageDoc) return;
    await setDocumentRoles(manageDoc.id, manageRoles);
    const nextProject = manageProject || null;
    if ((manageDoc.project_id ?? null) !== nextProject) {
      await setDocumentProject(manageDoc.id, nextProject);
    }
    setManageDoc(null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Belgeler</h1>
          <p className="mt-1 text-sm text-slate-500">
            Ekip belgeleri. Kilitli belgeler herkese görünür, içeriği yalnızca
            yetkili rollere açıktır.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className={cn(inputCls, 'w-auto py-2.5 text-xs font-semibold')}
            value={targetProject}
            onChange={(e) => setTargetProject(e.target.value)}
            title="Yüklemenin ekleneceği proje"
          >
            <option value="">Genel</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button onClick={() => setNoteOpen(true)} className={btnGhost}>
            <StickyNote size={15} /> Not oluştur
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className={btnPrimary}
          >
            <Upload size={15} />
            {busy ? 'Yükleniyor…' : 'Dosya yükle'}
          </button>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
        </div>
      </div>

      {/* search + project filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
          />
          <input
            className={cn(inputCls, 'pl-10')}
            placeholder="Belge ara…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="-mx-1 flex flex-1 gap-1.5 overflow-x-auto px-1 pb-1">
          <button
            onClick={() => setProjectFilter('all')}
            className={cn(
              'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition',
              projectFilter === 'all'
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300',
            )}
          >
            Tümü ({documents.length})
          </button>
          <button
            onClick={() => setProjectFilter('general')}
            className={cn(
              'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition',
              projectFilter === 'general'
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300',
            )}
          >
            Genel ({documents.filter((d) => !d.project_id).length})
          </button>
          {projects.map((p) => (
            <button
              key={p.id}
              onClick={() => setProjectFilter(p.id)}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition',
                projectFilter === p.id
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300',
              )}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: p.color }}
              />
              {p.name} ({documents.filter((d) => d.project_id === p.id).length})
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Empty
          title={query ? 'Sonuç bulunamadı' : 'Henüz belge yok'}
          hint={
            query
              ? 'Farklı bir arama deneyin.'
              : 'İlk notunuzu oluşturun veya bir dosya yükleyin; ardından rollere göre kilitleyin.'
          }
          action={
            !query ? (
              <button onClick={() => setNoteOpen(true)} className={cn(btnPrimary, 'mt-2')}>
                <Plus size={15} /> Not oluştur
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((d) => {
            const allowed = canViewDoc(d, me, myRole);
            const owner = profiles.find((p) => p.id === d.owner_id);
            const canManage = d.owner_id === me?.id || !!myRole?.is_admin;
            const allowedRoles = (d.allowed_role_ids ?? [])
              .map((id) => roleById[id])
              .filter(Boolean);
            return (
              <div
                key={d.id}
                className={cn(
                  cardCls,
                  'group relative flex flex-col p-4 transition hover:-translate-y-0.5 hover:shadow-md',
                  !allowed && 'border-rose-100 bg-gradient-to-br from-rose-50/60 to-white',
                )}
              >
                <button
                  className="flex flex-1 flex-col items-start gap-3 text-left"
                  onClick={() => setViewDoc(d)}
                >
                  <span
                    className={cn(
                      'flex h-11 w-11 items-center justify-center rounded-xl',
                      !allowed
                        ? 'bg-rose-100 text-rose-500'
                        : d.kind === 'note'
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-indigo-50 text-indigo-600',
                    )}
                  >
                    {!allowed ? (
                      <FileLock2 size={20} />
                    ) : d.kind === 'note' ? (
                      <StickyNote size={20} />
                    ) : (
                      <FileText size={20} />
                    )}
                  </span>
                  <span className="w-full">
                    <span className="block truncate text-sm font-extrabold text-slate-800">
                      {d.name}
                    </span>
                  <span className="mt-1 block text-[11px] font-semibold text-slate-400">
                    {d.kind === 'note' ? 'Not' : formatSize(d.size)} ·{' '}
                    {formatDay(d.created_at)}
                  </span>
                  <span className="mt-1 flex items-center gap-1 text-[11px] font-bold text-slate-500">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        background: d.project_id
                          ? (projects.find((p) => p.id === d.project_id)
                              ?.color ?? '#94a3b8')
                          : '#94a3b8',
                      }}
                    />
                    {projectNameOf(d.project_id)}
                  </span>
                  </span>
                  <span className="flex w-full flex-wrap items-center gap-1.5">
                    {allowedRoles.length === 0 ? (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        Herkese açık
                      </span>
                    ) : (
                      allowedRoles.slice(0, 2).map((r) => (
                        <RoleBadge key={r.id} role={r} size="sm" />
                      ))
                    )}
                    {(allowedRoles.length ?? 0) > 2 ? (
                      <span className="text-[10px] font-bold text-slate-400">
                        +{allowedRoles.length - 2}
                      </span>
                    ) : null}
                    {!allowed ? (
                      <span className="flex items-center gap-1 rounded-full border border-rose-200 bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                        <Lock size={10} /> Kilitli
                      </span>
                    ) : null}
                  </span>
                </button>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  {owner ? (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Avatar name={owner.full_name} color={owner.avatar_color} size={20} />
                      <span className="truncate text-[11px] font-semibold text-slate-500">
                        {owner.full_name}
                      </span>
                    </span>
                  ) : (
                    <span />
                  )}
                  {canManage ? (
                    <button
                      onClick={() => openManage(d)}
                      className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-indigo-600 transition hover:bg-indigo-50"
                    >
                      <ShieldCheck size={13} /> Erişim
                    </button>
                  ) : (
                    <span className="text-[10px] font-semibold text-slate-300">
                      {allowed ? 'görüntülü' : 'kapalı'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* create note */}
      <Modal open={noteOpen} onClose={() => setNoteOpen(false)} title="Not oluştur" wide>
        <div className="space-y-4">
          <Field label="Belge adı">
            <input
              className={inputCls}
              placeholder="Örn. Haftalık Rapor.md"
              value={noteForm.name}
              onChange={(e) => setNoteForm({ ...noteForm, name: e.target.value })}
            />
          </Field>
          <Field label="İçerik">
            <textarea
              className={cn(inputCls, 'min-h-[160px] resize-y font-mono text-[13px]')}
              placeholder="Notunuzu yazın…"
              value={noteForm.content}
              onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
            />
          </Field>
          <Field label="Proje">
            <select
              className={inputCls}
              value={noteProject}
              onChange={(e) => setNoteProject(e.target.value)}
            >
              <option value="">Genel</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <RoleCheckboxes selected={noteRoles} onChange={setNoteRoles} roles={roles} />
          <button
            className={cn(btnPrimary, 'w-full')}
            disabled={busy || !noteForm.name.trim()}
            onClick={submitNote}
          >
            {busy ? 'Oluşturuluyor…' : 'Belgeyi oluştur'}
          </button>
        </div>
      </Modal>

      {/* manage access */}
      <Modal
        open={!!manageDoc}
        onClose={() => setManageDoc(null)}
        title="Belge erişimi"
      >
        {manageDoc ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm">
                {manageDoc.kind === 'note' ? <StickyNote size={16} /> : <FileText size={16} />}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-800">{manageDoc.name}</p>
                <p className="text-[11px] text-slate-400">Kimler görebilir?</p>
              </div>
            </div>
            <Field label="Proje">
              <select
                className={inputCls}
                value={manageProject}
                onChange={(e) => setManageProject(e.target.value)}
              >
                <option value="">Genel</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <RoleCheckboxes
              selected={manageRoles}
              onChange={setManageRoles}
              roles={roles}
            />
            <div className="flex gap-2">
              <button className={cn(btnPrimary, 'flex-1')} onClick={saveManage}>
                Kaydet
              </button>
              <button
                className={cn(btnGhost, 'text-rose-600')}
                onClick={async () => {
                  if (
                    !window.confirm(
                      'Bu belge silinecek. Emin misiniz? Bu işlem geri alınamaz.',
                    )
                  )
                    return;
                  await deleteDocument(manageDoc);
                  setManageDoc(null);
                }}
              >
                <Trash2 size={15} /> Sil
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* viewer */}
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

function RoleCheckboxes({
  roles,
  selected,
  onChange,
}: {
  roles: { id: string; name: string; color: string; is_admin?: boolean }[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const toggle = (id: string) =>
    onChange(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    );
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
          İzin verilen roller
        </span>
        <button
          onClick={() => onChange([])}
          className="text-[11px] font-bold text-indigo-600 hover:underline"
        >
          Herkese açık yap
        </button>
      </div>
      <div className="space-y-2">
        {roles.map((r) => {
          const on = selected.includes(r.id);
          return (
            <label
              key={r.id}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition',
                on
                  ? 'border-indigo-300 bg-indigo-50'
                  : 'border-slate-200 bg-white hover:border-slate-300',
              )}
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() => toggle(r.id)}
                className="h-4 w-4 rounded accent-indigo-600"
              />
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: r.color }}
              />
              <span className="flex-1 text-sm font-bold text-slate-700">{r.name}</span>
              {r.is_admin ? (
                <span className="text-[10px] font-bold text-slate-400">YÖNETİCİ</span>
              ) : null}
            </label>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-400">
        Seçili rol yoksa belge <strong>herkese açık</strong> olur. Seçili rollerin
        dışındaki üyeler belgeyi kilitli görür.
      </p>
    </div>
  );
}
