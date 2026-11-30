'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  FolderKanban,
  Lock,
  ShieldCheck,
  StickyNote,
} from 'lucide-react';
import { Avatar, btnGhost, btnPrimary, RoleBadge, Spinner } from '@/components/ui';
import { canViewDoc, useWorkspace } from '@/lib/store';
import type { DocMeta } from '@/lib/types';
import { cn, formatDay, formatSize } from '@/lib/utils';

type PreviewKind = 'image' | 'pdf' | 'video' | 'audio' | 'office' | 'text' | 'none';

const OFFICE_EXT = [
  'doc', 'docx', 'dot', 'dotx', 'xls', 'xlsx', 'xlsm', 'xlt',
  'ppt', 'pptx', 'pps', 'ppsx', 'csv', 'pub', 'vsd', 'vsdx',
];
const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'];
const VIDEO_EXT = ['mp4', 'webm', 'ogg', 'mov', 'm4v'];
const AUDIO_EXT = ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac'];
const TEXT_EXT = ['txt', 'log', 'md', 'json', 'xml', 'ini', 'cfg', 'yml', 'yaml'];
const CAD_EXT = [
  'dwg', 'dxf', 'dgn', 'step', 'stp', 'iges', 'igs', 'ifc',
  'rvt', 'skp', '3dm', 'f3d', 'sat', 'x_t',
];

function detectPreview(name: string, mime: string): PreviewKind {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if (mime.startsWith('image/') || IMAGE_EXT.includes(ext)) return 'image';
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (mime.startsWith('video/') || VIDEO_EXT.includes(ext)) return 'video';
  if (mime.startsWith('audio/') || AUDIO_EXT.includes(ext)) return 'audio';
  if (
    OFFICE_EXT.includes(ext) ||
    mime.includes('word') ||
    mime.includes('sheet') ||
    mime.includes('presentation') ||
    mime.includes('officedocument')
  ) {
    return 'office';
  }
  if (TEXT_EXT.includes(ext)) return 'text';
  return 'none';
}

function isCad(name: string) {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  return CAD_EXT.includes(ext);
}

export function DocViewer({ doc, onClose }: { doc: DocMeta; onClose: () => void }) {
  const { bodies, ensureDocBody, signedUrl, me, myRole, roles, profiles, projects, toast } =
    useWorkspace();
  const [downloading, setDownloading] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [textBody, setTextBody] = useState<string | null>(null);
  const body = bodies[doc.id];
  const allowed = canViewDoc(doc, me, myRole);

  // Gövde (dosya yolu / not içeriği) yalnızca belge açıldığında çekilir.
  useEffect(() => {
    if (!allowed || body) return;
    void ensureDocBody(doc.id);
  }, [allowed, body, doc.id, ensureDocBody]);

  const previewKind: PreviewKind =
    body?.storage_path && allowed ? detectPreview(doc.name, doc.mime) : 'none';

  // önizleme için uzun ömürlü imzalı URL
  useEffect(() => {
    let alive = true;
    if (allowed && body?.storage_path) {
      void signedUrl(body).then((u) => {
        if (alive) setUrl(u);
      });
    } else {
      setUrl(null);
    }
    return () => {
      alive = false;
    };
  }, [allowed, body, signedUrl]);

  // düz metin dosyaları: çekip göster
  useEffect(() => {
    let alive = true;
    if (previewKind === 'text' && url) {
      setTextBody(null);
      fetch(url)
        .then((r) => r.text())
        .then((t) => {
          if (alive) setTextBody(t.slice(0, 200_000));
        })
        .catch(() => {
          if (alive) setTextBody('Dosya okunamadı.');
        });
    } else {
      setTextBody(null);
    }
    return () => {
      alive = false;
    };
  }, [previewKind, url]);
  const owner = profiles.find((p) => p.id === doc.owner_id);
  const roleById = useMemo(
    () => Object.fromEntries(roles.map((r) => [r.id, r])),
    [roles],
  );
  const allowedRoles = (doc.allowed_role_ids ?? [])
    .map((id) => roleById[id])
    .filter(Boolean);

  const download = async () => {
    if (!body?.storage_path) return;
    setDownloading(true);
    const url = await signedUrl(body);
    setDownloading(false);
    if (url) window.open(url, '_blank', 'noopener');
    else toast('Dosya açılamadı.', 'error');
  };

  return (
    <div className="space-y-4">
      {/* meta */}
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
            doc.kind === 'note'
              ? 'bg-amber-50 text-amber-600'
              : 'bg-brand-soft text-brand',
          )}
        >
          {doc.kind === 'note' ? <StickyNote size={20} /> : <FileText size={20} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-extrabold text-slate-900">{doc.name}</p>
          <p className="mt-0.5 text-xs text-muted">
            {doc.kind === 'note' ? 'Not' : formatSize(doc.size)} ·{' '}
            {formatDay(doc.created_at)}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="flex items-center gap-1 font-semibold text-slate-500">
              <FolderKanban size={11} className="text-brand/60" />
              {doc.project_id
                ? (projects.find((p) => p.id === doc.project_id)?.name ?? 'Proje')
                : 'Genel'}
            </span>
            {owner ? (
              <span className="flex items-center gap-1 font-semibold text-slate-500">
                <Avatar name={owner.full_name} color={owner.avatar_color} size={14} />
                {owner.full_name} yükledi
              </span>
            ) : null}
          </p>
        </div>
        {owner ? (
          <Avatar name={owner.full_name} color={owner.avatar_color} size={32} />
        ) : null}
      </div>

      {/* access chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        {allowedRoles.length === 0 ? (
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
            Herkese açık
          </span>
        ) : (
          <>
            <span className="text-[11px] font-bold text-muted">Yalnızca:</span>
            {allowedRoles.map((r) => (
              <RoleBadge key={r.id} role={r} size="sm" />
            ))}
          </>
        )}
      </div>

      {!allowed ? (
        <div className="rounded-2xl border border-rose-100 bg-rose-50 p-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <Lock size={22} />
          </span>
          <p className="mt-3 text-sm font-extrabold text-rose-800">
            Bu belge size kapalı
          </p>
          <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-rose-600/90">
            İçeriğini yalnızca{' '}
            <strong>
              {allowedRoles.map((r) => r.name).join(', ') || 'izin verilen roller'}
            </strong>{' '}
            rolüne sahip üyeler ve yönetici görebilir.
          </p>
          <div className="mt-4 flex justify-center">
            <RoleBadge role={myRole} size="sm" />
          </div>
        </div>
      ) : (
        <>
          {body?.storage_path ? (
            <div className="space-y-3">
              {/* ---- önizleme ---- */}
              {previewKind !== 'none' && url ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                  {previewKind === 'image' ? (
                    <img
                      src={url}
                      alt={doc.name}
                      className="max-h-[55vh] w-full object-contain p-2"
                    />
                  ) : null}
                  {previewKind === 'pdf' ? (
                    <iframe
                      src={url}
                      title={doc.name}
                      className="h-[55vh] w-full bg-white"
                    />
                  ) : null}
                  {previewKind === 'video' ? (
                    <video
                      src={url}
                      controls
                      playsInline
                      className="max-h-[55vh] w-full bg-black"
                    />
                  ) : null}
                  {previewKind === 'audio' ? (
                    <audio src={url} controls className="w-full p-4" />
                  ) : null}
                  {previewKind === 'office' ? (
                    <iframe
                      src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`}
                      title={doc.name}
                      className="h-[60vh] w-full bg-white"
                    />
                  ) : null}
                  {previewKind === 'text' ? (
                    textBody === null ? (
                      <div className="flex h-40 items-center justify-center">
                        <Spinner label="Yükleniyor…" />
                      </div>
                    ) : (
                      <pre className="doc-content max-h-[55vh] overflow-auto whitespace-pre-wrap break-words p-4 text-[13px] leading-relaxed text-slate-700">
                        {textBody}
                      </pre>
                    )
                  ) : null}
                </div>
              ) : (
                /* ---- önizleme yok: indirme kartı ---- */
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                  <FileText size={30} className="text-brand" />
                  <div>
                    <p className="text-sm font-bold text-slate-700">{doc.name}</p>
                    <p className="text-xs text-muted">
                      {formatSize(doc.size)} · {doc.mime || 'dosya'}
                    </p>
                    <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-slate-500">
                      {isCad(doc.name)
                        ? 'CAD/3D dosyası (DWG, STEP, IFC…) tarayıcıda önizlenemiyor — indirip AutoCAD/Revit gibi programda açın.'
                        : 'Bu format için tarayıcı önizlemesi yok — indirip açabilirsiniz.'}
                    </p>
                  </div>
                </div>
              )}

              {/* ---- işlemler ---- */}
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={download}
                  disabled={downloading}
                  className={cn(btnPrimary, 'flex-1 justify-center sm:flex-none')}
                >
                  <Download size={16} />
                  {downloading ? 'Hazırlanıyor…' : 'İndir'}
                </button>
                {url ? (
                  <button
                    onClick={() => window.open(url, '_blank', 'noopener')}
                    className={cn(btnGhost, 'flex-1 justify-center sm:flex-none')}
                  >
                    <ExternalLink size={15} /> Yeni sekmede aç
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {body?.content ? (
            <pre className="doc-content max-h-[45vh] overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-4 text-[13px] leading-relaxed text-slate-700">
              {body.content}
            </pre>
          ) : !body?.storage_path ? (
            <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-center text-xs text-muted">
              Bu belgenin içeriği boş.
            </p>
          ) : null}
        </>
      )}

      <div className="flex justify-end">
        <button onClick={onClose} className={btnGhost}>
          Kapat
        </button>
      </div>
      {allowed && (doc.owner_id === me?.id || myRole?.is_admin) ? (
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted">
          <ShieldCheck size={12} /> Erişimi “Belgeler” sayfasından değiştirebilirsiniz.
        </p>
      ) : null}
    </div>
  );
}
