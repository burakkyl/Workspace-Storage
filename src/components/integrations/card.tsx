'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, Plug, ShieldCheck, Unplug } from 'lucide-react';
import { BrandIcon, type BrandKey } from '@/components/brand-icons';
import { btnGhost, btnPrimary, cardCls, Field, inputCls } from '@/components/ui';
import { delInt, getInt, setInt, type Creds } from '@/lib/integrations/store';
import { cn } from '@/lib/utils';

export type TokenField = {
  key: string;
  label: string;
  placeholder?: string;
};

type TokenCardProps = {
  id: string;
  name: string;
  icon: ReactNode;
  /** Marka ikonu — verilirse kare kutuda lucide ikonu yerine bu gösterilir */
  brand?: BrandKey;
  desc: string;
  fields: TokenField[];
  /** Bağlantıyı doğrular; başarı etiketi döner (örn. "@kullanıcı") */
  test: (creds: Creds) => Promise<string>;
  help?: ReactNode;
  children?: (ctx: { creds: Creds; disconnect: () => void }) => ReactNode;
};

export function TokenCard({
  id,
  name,
  icon,
  brand,
  desc,
  fields,
  test,
  help,
  children,
}: TokenCardProps) {
  const [open, setOpen] = useState(false);
  // SSR uyumu: localStorage yalnızca istemci tarafında useEffect ile okunur
  const [creds, setCreds] = useState<Creds | null>(null);
  const [draft, setDraft] = useState<Creds>(() =>
    Object.fromEntries(fields.map((f) => [f.key, ''])),
  );
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState('');

  useEffect(() => {
    const saved = getInt(id);
    if (saved) {
      setCreds(saved);
      setDraft(saved);
    }
  }, [id]);

  const connected = Boolean(creds);

  const connect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (testing) return;
    setError(null);
    setTesting(true);
    try {
      const result = await test(draft);
      setInt(id, draft);
      setCreds(draft);
      setLabel(result);
      setOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bağlanılamadı.');
    } finally {
      setTesting(false);
    }
  };

  const disconnect = () => {
    delInt(id);
    setCreds(null);
    setLabel('');
    setDraft(Object.fromEntries(fields.map((f) => [f.key, ''])));
  };

  return (
    <div className={cn(cardCls, 'overflow-hidden')}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-slate-50"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
          {brand ? <BrandIcon brand={brand} size={21} /> : icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold text-slate-900">{name}</span>
            {connected ? (
              <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Bağlı
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                Bağlı değil
              </span>
            )}
          </span>
          <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
            {desc}
          </span>
        </span>
        <ChevronDown
          size={18}
          className={cn(
            'shrink-0 text-slate-400 transition',
            open && 'rotate-180',
          )}
        />
      </button>

      {open ? (
        <div className="space-y-4 border-t border-slate-100 bg-slate-50/50 p-4">
          {!connected ? (
            <form onSubmit={connect} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {fields.map((f) => (
                  <Field key={f.key} label={f.label}>
                    <input
                      className={cn(inputCls, f.key.toLowerCase().includes('token') || f.key === 'key' || f.key === 'apiKey' ? 'font-mono text-sm' : '')}
                      placeholder={f.placeholder}
                      value={draft[f.key] ?? ''}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, [f.key]: e.target.value }))
                      }
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </Field>
                ))}
              </div>
              {error ? (
                <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
                  {error}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" disabled={testing} className={btnPrimary}>
                  <Plug size={15} />
                  {testing ? 'Doğrulanıyor…' : 'Bağla ve doğrula'}
                </button>
                {help}
              </div>
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
                <ShieldCheck size={13} className="mt-0.5 shrink-0" />
                Anahtarlar yalnız bu cihazın tarayıcısında saklanır; sunucuya ve
                veritabanına gönderilmez.
              </p>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                  <ShieldCheck size={14} /> {label || 'Bağlı'}
                </span>
                <button
                  onClick={disconnect}
                  className={cn(btnGhost, 'text-xs text-rose-600')}
                >
                  <Unplug size={14} /> Bağlantıyı kes
                </button>
              </div>
              {children ? children({ creds: creds!, disconnect }) : null}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

/* ---------- panel yardımcıları ---------- */

export function ErrBox({ msg }: { msg: string }) {
  return (
    <p className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
      {msg}
    </p>
  );
}

export function LoadingLine({ label }: { label: string }) {
  return <p className="py-3 text-center text-xs font-bold text-slate-400">{label}</p>;
}

export function EmptyLine({ label }: { label: string }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-200 bg-white px-3.5 py-4 text-center text-xs text-slate-400">
      {label}
    </p>
  );
}

export function ListRow({
  title,
  sub,
  right,
  onClick,
  active,
}: {
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  onClick?: () => void;
  active?: boolean;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition',
        active
          ? 'border-slate-300 bg-slate-50'
          : 'border-slate-200 bg-white hover:border-slate-300',
        onClick && 'cursor-pointer',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-slate-800">
          {title}
        </span>
        {sub ? (
          <span className="mt-0.5 block truncate text-[11px] font-medium text-slate-500">
            {sub}
          </span>
        ) : null}
      </span>
      {right}
    </Tag>
  );
}

export function MiniBtn({
  onClick,
  children,
  disabled,
  primary,
}: {
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:opacity-40',
        primary
          ? 'bg-slate-900 text-white shadow-sm hover:bg-slate-800'
          : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900',
      )}
    >
      {children}
    </button>
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  className,
  onKeyDown,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  onKeyDown?: (e: React.KeyboardEvent) => void;
}) {
  return (
    <input
      className={cn(inputCls, 'py-2 text-sm', className)}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
    />
  );
}
