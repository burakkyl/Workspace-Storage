'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileText,
  FolderKanban,
  ListChecks,
  MessageSquare,
  Search,
  User,
} from 'lucide-react';
import { Modal } from '@/components/ui';
import { useWorkspace } from '@/lib/store';
import { searchWorkspace, type SearchKind } from '@/lib/search';
import { canViewDoc } from '@/lib/permissions';
import { cn } from '@/lib/utils';

const ICONS: Record<SearchKind, typeof Search> = {
  proje: FolderKanban,
  belge: FileText,
  görev: ListChecks,
  kişi: User,
  mesaj: MessageSquare,
};

/**
 * ⌘K / Ctrl+K komut paleti. Yerel arama yapar (ekrandaki veriler üzerinde),
 * sunucuya istek atmaz; belge sonuçları erişim kurallarına göre süzülür.
 */
export function CommandMenu() {
  const router = useRouter();
  const { projects, documents, tasks, profiles, messages, me, myRole } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const nameOf = (id: string) => profiles.find((p) => p.id === id)?.full_name ?? 'Bilinmeyen';

  const hits = useMemo(() => {
    const visibleDocs = documents.filter((d) => canViewDoc(d, me, myRole));
    return searchWorkspace(query, {
      projects,
      documents: visibleDocs,
      tasks,
      profiles,
      messages,
      nameOf,
      messageTarget: (m) => (m.recipient_id ? nameOf(m.recipient_id) : 'Genel'),
      meId: me?.id ?? '',
    });
  }, [query, projects, documents, tasks, profiles, messages, me, myRole]);

  // Kısayol: ⌘K / Ctrl+K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      // Modal kendi focus trap'ini kurar; input'a odaklanması için kısa bekleme
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => setActive(0), [query]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, hits.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && hits[active]) {
      e.preventDefault();
      go(hits[active].href);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-muted transition hover:border-slate-300 hover:text-ink"
        aria-label="Ara (⌘K)"
      >
        <Search size={14} />
        <span className="flex-1">Ara…</span>
        <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-muted">
          ⌘K
        </kbd>
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Çalışma alanında ara">
        <div className="space-y-3">
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
            />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Proje, belge, görev, kişi veya mesaj…"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm font-medium text-ink shadow-sm placeholder:font-normal placeholder:text-muted focus:border-brand focus:ring-4 focus:ring-brand/10 focus:outline-none"
              aria-label="Arama metni"
              role="combobox"
              aria-expanded={hits.length > 0}
              aria-controls="command-results"
              aria-activedescendant={hits[active] ? `hit-${hits[active].id}` : undefined}
            />
          </div>

          {query.trim().length < 2 ? (
            <p className="px-1 py-6 text-center text-xs text-muted">
              En az 2 karakter yaz. <span className="font-semibold">↑ ↓</span> ile gez,{' '}
              <span className="font-semibold">Enter</span> ile aç.
            </p>
          ) : hits.length === 0 ? (
            <p className="px-1 py-6 text-center text-xs text-muted">
              “{query.trim()}” için sonuç yok.
            </p>
          ) : (
            <ul id="command-results" role="listbox" className="max-h-80 space-y-1 overflow-y-auto">
              {hits.map((hit, i) => {
                const Icon = ICONS[hit.kind];
                return (
                  <li key={`${hit.kind}-${hit.id}`}>
                    <button
                      id={`hit-${hit.id}`}
                      role="option"
                      aria-selected={i === active}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(hit.href)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition',
                        i === active ? 'bg-slate-100' : 'hover:bg-slate-50',
                      )}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-600 ring-1 ring-slate-200">
                        <Icon size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-ink">{hit.title}</span>
                        <span className="block truncate text-[11px] text-muted">{hit.sub}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {hit.kind}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Modal>
    </>
  );
}
