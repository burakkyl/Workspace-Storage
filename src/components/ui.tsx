'use client';

import React, { useEffect, useId, useRef } from 'react';
import Link from 'next/link';
import { X, CheckCircle2, AlertCircle, Inbox } from 'lucide-react';
import { cn, initials } from '@/lib/utils';
import { useWorkspace } from '@/lib/store';
import type { Profile, Role, TaskPriority, TaskStatus } from '@/lib/types';

export const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-sm placeholder:font-normal placeholder:text-muted transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10';

export const labelCls = 'mb-1.5 block text-xs font-bold text-slate-600';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand/25 transition hover:bg-brand/90 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50';

export const btnGhost =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 active:scale-[.98] disabled:opacity-50';

export const cardCls =
  'rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)]';

/** Sayfa başlığı: eyebrow + başlık + açıklama + sağ aksiyonlar (tutarlı hiyerarşi). */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-xs font-bold uppercase tracking-wider text-muted">
            {eyebrow}
          </p>
        ) : null}
        <h1
          className={cn(
            'text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl',
            eyebrow ? 'mt-1' : '',
          )}
        >
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-500">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

/** Bölüm başlığı: tutarlı tipografi + sağ tarafta eylem. */
export function Section({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <h2 className="text-base font-extrabold tracking-tight text-slate-900">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Bakışta anlaşılan özet kutusu (5-saniye kuralı). */
export function StatTile({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ElementType;
  /** @deprecated Tonlar kaldırıldı; tüm karolar aynı nötr stili kullanır. */
  tone?: string;
}) {
  return (
    <div className={cn(cardCls, 'flex items-center gap-3.5 p-4')}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
        <Icon size={20} strokeWidth={2.25} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[11px] font-bold uppercase tracking-wider text-muted">
          {label}
        </p>
        <p className="mt-0.5 truncate text-xl font-extrabold tracking-tight text-slate-900">
          {value}
        </p>
      </div>
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-500">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand/20 border-t-brand" />
      {label ? <p className="text-sm">{label}</p> : null}
    </div>
  );
}

export function Avatar({
  name,
  color,
  size = 40,
  online,
  href,
  ring,
}: {
  name: string;
  color: string;
  size?: number;
  online?: boolean;
  href?: string;
  ring?: boolean;
}) {
  const body = (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white select-none',
        ring && 'ring-2 ring-white',
      )}
      style={{
        width: size,
        height: size,
        background: color,
        fontSize: Math.max(11, Math.round(size * 0.36)),
      }}
      aria-hidden
    >
      {initials(name)}
      {online ? (
        <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
      ) : null}
    </span>
  );
  if (href) {
    return (
      <Link href={href} className="inline-flex">
        {body}
      </Link>
    );
  }
  return body;
}

export function RoleBadge({ role, size = 'md' }: { role: Role | null; size?: 'sm' | 'md' }) {
  if (!role) return null;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border font-semibold',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
      )}
      style={{
        color: role.color,
        borderColor: `${role.color}55`,
        background: `${role.color}14`,
      }}
    >
      {role.is_admin ? '★ ' : ''}
      {role.name}
    </span>
  );
}

export function StatusPill({ status }: { status: TaskStatus }) {
  const map: Record<TaskStatus, { label: string; cls: string }> = {
    todo: { label: 'Bekliyor', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
    doing: { label: 'Devam ediyor', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    done: { label: 'Tamamlandı', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  };
  const s = map[status];
  return (
    <span className={cn('rounded-full border px-2 py-0.5 text-[11px] font-semibold', s.cls)}>
      {s.label}
    </span>
  );
}

export function PriorityPill({ priority }: { priority: TaskPriority }) {
  const map: Record<TaskPriority, { label: string; cls: string }> = {
    low: { label: 'Düşük', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
    normal: { label: 'Normal', cls: 'bg-slate-50 text-slate-600 border-slate-200' },
    high: { label: 'Yüksek', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  };
  const s = map[priority];
  return (
    <span className={cn('rounded-full border px-2 py-0.5 text-[11px] font-semibold', s.cls)}>
      {s.label}
    </span>
  );
}

export function Empty({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-center">
      <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-muted shadow-sm ring-1 ring-slate-200">
        <Inbox size={20} />
      </span>
      <p className="text-sm font-bold text-slate-700">{title}</p>
      {hint ? (
        <p className="max-w-sm text-xs leading-relaxed text-slate-500">
          {hint}
        </p>
      ) : null}
      {action}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const restoreFocusTo = useRef<HTMLElement | null>(null);

  // Escape ile kapat + arka plan kaydırmasını kilitle
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  // Açılınca odağı panele al, kapanınca geri ver; Tab tuşu panel içinde dönsün
  useEffect(() => {
    if (!open) return;
    restoreFocusTo.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusables = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => el.offsetParent !== null);

    const first = focusables()[0];
    if (first) first.focus();
    else panel?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      restoreFocusTo.current?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl animate-in outline-none sm:rounded-3xl',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur">
          <h2 id={titleId} className="text-base font-bold text-ink">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Kapat"
            className="rounded-full p-1.5 text-muted transition hover:bg-slate-100 hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[11px] leading-relaxed text-muted">{hint}</span> : null}
    </label>
  );
}

export function ToastHost() {
  const { toasts } = useWorkspace();
  if (toasts.length === 0) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 md:bottom-6"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'pointer-events-auto flex max-w-sm items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium shadow-lg ring-1 animate-in',
            t.kind === 'error'
              ? 'bg-rose-600 text-white ring-rose-700'
              : 'bg-ink text-white ring-ink',
          )}
        >
          {t.kind === 'error' ? (
            <AlertCircle size={16} aria-hidden />
          ) : (
            <CheckCircle2 size={16} aria-hidden />
          )}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}

export function MemberLine({
  profile,
  role,
  online,
  size = 36,
}: {
  profile: Profile;
  role: Role | null;
  online: boolean;
  size?: number;
}) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar name={profile.full_name} color={profile.avatar_color} size={size} online={online} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-slate-800">
          {profile.full_name}
        </span>
        <span className="block truncate text-[11px] text-muted">
          {role?.name ?? '—'}
        </span>
      </span>
    </span>
  );
}
