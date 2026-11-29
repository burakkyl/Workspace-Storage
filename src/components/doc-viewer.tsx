'use client';

import { useMemo, useState } from 'react';
import {
  Download,
  FileText,
  FolderKanban,
  Lock,
  ShieldCheck,
  StickyNote,
} from 'lucide-react';
import { Avatar, btnGhost, btnPrimary, RoleBadge } from '@/components/ui';
import { canViewDoc, useWorkspace } from '@/lib/store';
import type { DocMeta } from '@/lib/types';
import { cn, formatDay, formatSize } from '@/lib/utils';

export function DocViewer({ doc, onClose }: { doc: DocMeta; onClose: () => void }) {
  const { bodies, signedUrl, me, myRole, roles, profiles, projects, toast } =
    useWorkspace();
  const [downloading, setDownloading] = useState(false);
  const body = bodies[doc.id];
  const allowed = canViewDoc(doc, me, myRole);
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
              : 'bg-indigo-50 text-indigo-600',
          )}
        >
          {doc.kind === 'note' ? <StickyNote size={20} /> : <FileText size={20} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-extrabold text-slate-900">{doc.name}</p>
          <p className="mt-0.5 text-xs text-slate-400">
            {doc.kind === 'note' ? 'Not' : formatSize(doc.size)} ·{' '}
            {formatDay(doc.created_at)}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="flex items-center gap-1 font-semibold text-slate-500">
              <FolderKanban size={11} className="text-indigo-400" />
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
            <span className="text-[11px] font-bold text-slate-400">Yalnızca:</span>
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
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
              <FileText size={30} className="text-indigo-500" />
              <div>
                <p className="text-sm font-bold text-slate-700">{doc.name}</p>
                <p className="text-xs text-slate-400">{formatSize(doc.size)} · {doc.mime}</p>
              </div>
              <button
                onClick={download}
                disabled={downloading}
                className={cn(btnPrimary, 'w-full sm:w-auto')}
              >
                <Download size={16} />
                {downloading ? 'Hazırlanıyor…' : 'Dosyayı aç / indir'}
              </button>
            </div>
          ) : null}

          {body?.content ? (
            <pre className="doc-content max-h-[45vh] overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-4 text-[13px] leading-relaxed text-slate-700">
              {body.content}
            </pre>
          ) : !body?.storage_path ? (
            <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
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
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck size={12} /> Erişimi “Belgeler” sayfasından değiştirebilirsiniz.
        </p>
      ) : null}
    </div>
  );
}
