'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  FileText,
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
    trashDocument,
    restoreDocument,
    projects,
    toast,
  } = useWorkspace();

  const [query, setQuery] = useState('');
  const [viewDoc, setViewDoc] = useState<DocMeta | null>(null);
  const [manageDoc, setManageDoc] = useState<DocMeta | null>(null);
  const [trashOpen, setTrashOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<DocMeta | null>(null);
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
  const searchParams = useSearchParams();

  // Komut paleti / paylaşılan bağlantı: /app/documents?doc=<id>
  useEffect(() => {
    const id = searchParams.get('doc');
    if (!id) return;
    const hit = documents.find((d) => d.id === id);
    if (hit && canViewDoc(hit, me, myRole)) setViewDoc(hit);
  }, [searchParams, documents, me, myRole]);

  const roleById = useMemo(
    () => Object.fromEntries(roles.map((r) => [r.id, r])),
    [roles],
  );

  // Sunucu (RLS) erişilemeyen belgeleri zaten döndürmez; yine de istemci
  // tarafında süzüyoruz — eski/önbellekli kayıtlarda kilitli kart görünmesin.
  const accessibleDocs = useMemo(
    () => documents.filter((d) => canViewDoc(d, me, myRole)),
    [documents, me, myRole],
  );

  const trashedDocs = useMemo(
    () => accessibleDocs.filter((d) => Boolean(d.trashed_at)),
    [accessibleDocs],
  );

  const visibleDocs = useMemo(
    () => accessibleDocs.filter((d) => !d.trashed_at),
    [accessibleDocs],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    return visibleDocs.filter((d) => {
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
  }, [visibleDocs, query, projectFilter]);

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
            Ekip belgeleri. Yalnızca erişimin olan belgeler listelenir; diğerleri hiç görünmez.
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
            accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.txt,.md,.csv,.png,.jpg,.jpeg,.webp,.gif,.svg,.zip,.dwg,.dxf,.glb"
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
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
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
                ? 'border-brand bg-brand text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300',
            )}
          >
            Tümü ({visibleDocs.length})
          </button>
          <button
            onClick={() => setProjectFilter('general')}
            className={cn(
              'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition',
              projectFilter === 'general'
                ? 'border-brand bg-brand text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300',
            )}
          >
            Genel ({visibleDocs.filter((d) => !d.project_id).length})
          </button>
          {projects.map((p) => (
            <button
              key={p.id}
              onClick={() => setProjectFilter(p.id)}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition',
                projectFilter === p.id
                  ? 'border-brand bg-brand text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300',
              )}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: p.color }}
              />
              {p.name} ({visibleDocs.filter((d) => d.project_id === p.id).length})
            </button>
          ))}
          <button
            onClick={() => setTrashOpen(true)}
            disabled={trashedDocs.length === 0}
            className={cn(
              'ml-auto flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition disabled:opacity-40',
              trashedDocs.length > 0
                ? 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                : 'border-slate-200 bg-white text-slate-400',
            )}
          >
            <Trash2 size={13} /> Çöp kutusu ({trashedDocs.length})
          </button>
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
                )}
              >
                <button
                  className="flex flex-1 flex-col items-start gap-3 text-left"
                  onClick={() => setViewDoc(d)}
                >
                  <span
                    className={cn(
                      'flex h-11 w-11 items-center justify-center rounded-xl',
                      d.kind === 'note'
                        ? 'bg-amber-50 text-amber-600'
                        : 'bg-brand-soft text-brand',
                    )}
                  >
                    {d.kind === 'note' ? (
                      <StickyNote size={20} />
                    ) : (
                      <FileText size={20} />
                    )}
                  </span>
                  <span className="w-full">
                    <span className="block truncate text-sm font-extrabold text-slate-800">
                      {d.name}
                    </span>
                  <span className="mt-1 block text-[11px] font-semibold text-muted">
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
                        Tüm roller
                      </span>
                    ) : (
                      allowedRoles.slice(0, 2).map((r) => (
                        <RoleBadge key={r.id} role={r} size="sm" />
                      ))
                    )}
                    {(allowedRoles.length ?? 0) > 2 ? (
                      <span className="text-[10px] font-bold text-muted">
                        +{allowedRoles.length - 2}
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
                      className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-brand transition hover:bg-brand-soft"
                    >
                      <ShieldCheck size={13} /> Erişim
                    </button>
                  ) : (
                    <span className="text-[10px] font-semibold text-slate-300">
                      görüntülü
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
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-brand shadow-sm">
                {manageDoc.kind === 'note' ? <StickyNote size={16} /> : <FileText size={16} />}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-800">{manageDoc.name}</p>
                <p className="text-[11px] text-muted">
                  Bu belgeyi hangi roller görebilir? Listede olmayanlar hiç görmez.
                </p>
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
                  await trashDocument(manageDoc);
                  setManageDoc(null);
                  toast('Belge çöp kutusuna taşındı (30 gün geri alınabilir).');
                }}
              >
                <Trash2 size={15} /> Çöp kutusuna taşı
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* çöp kutusu */}
      <Modal open={trashOpen} onClose={() => setTrashOpen(false)} title="Çöp kutusu">
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-muted">
            Silinen belgeler 30 gün burada bekler. Bu süre içinde geri
            getirebilirsin; sonrasında kalıcı olarak silinir.
          </p>
          {trashedDocs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-white px-3.5 py-6 text-center text-xs text-muted">
              Çöp kutusu boş.
            </p>
          ) : (
            <ul className="space-y-2">
              {trashedDocs.map((d) => (
                <li
                  key={d.id}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <FileText size={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-ink">{d.name}</span>
                    <span className="block text-[11px] text-muted">
                      {d.trashed_at
                        ? `Silindi: ${formatDay(d.trashed_at)}`
                        : 'Çöp kutusunda'}
                    </span>
                  </span>
                  <button
                    onClick={() => void restoreDocument(d)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    Geri getir
                  </button>
                  <button
                    onClick={() => setConfirmDelete(d)}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50"
                  >
                    Kalıcı sil
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>

      {/* kalıcı silme onayı */}
      <Modal
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Kalıcı olarak silinsin mi?"
      >
        {confirmDelete ? (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-slate-600">
              <strong className="font-bold">{confirmDelete.name}</strong> ve dosyası
              kalıcı olarak silinecek. Bu işlem geri alınamaz.
            </p>
            <div className="flex gap-2">
              <button
                className={cn(btnPrimary, 'flex-1')}
                onClick={async () => {
                  await deleteDocument(confirmDelete);
                  setConfirmDelete(null);
                }}
              >
                Evet, kalıcı sil
              </button>
              <button
                className={btnGhost}
                onClick={() => setConfirmDelete(null)}
              >
                Vazgeç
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
        <span className="text-xs font-extrabold uppercase tracking-wider text-muted">
          İzin verilen roller
        </span>
        <button
          onClick={() => onChange([])}
          className="text-[11px] font-bold text-brand hover:underline"
          title="Rol listesini boşaltır: belge tüm rollere açılır"
        >
          Tüm rollere aç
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
                  ? 'border-brand/40 bg-brand-soft'
                  : 'border-slate-200 bg-white hover:border-slate-300',
              )}
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() => toggle(r.id)}
                className="h-4 w-4 rounded accent-brand"
              />
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: r.color }}
              />
              <span className="flex-1 text-sm font-bold text-slate-700">{r.name}</span>
              {r.is_admin ? (
                <span className="text-[10px] font-bold text-muted">YÖNETİCİ</span>
              ) : null}
            </label>
          );
        })}
      </div>
      <p className="text-[11px] text-muted">
        Seçili rol yoksa belge <strong>herkese açık</strong> olur. Seçili rollerin
        dışındaki üyelere belge hiç görünmez.
      </p>
    </div>
  );
}
