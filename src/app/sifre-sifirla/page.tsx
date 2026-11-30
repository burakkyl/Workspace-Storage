'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MailCheck, Send } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';
import { btnPrimary, Field, inputCls } from '@/components/ui';
import { useWorkspace } from '@/lib/store';

/**
 * Şifre sıfırlama isteği. Oda açma/kodla girme akışı e-posta kullanmaz; bu sayfa
 * yalnızca e-posta ile kayıt olmuş (nadir) hesaplar ve yönetici kurtarma içindir.
 */
export default function ForgotPasswordPage() {
  const { resetPassword } = useWorkspace();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError('E-posta adresini gir.');
      return;
    }
    setBusy(true);
    const err = await resetPassword(email);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    setSent(true);
  };

  return (
    <AuthShell
      title={sent ? 'Bağlantı gönderildi' : 'Şifreni sıfırla'}
      subtitle={
        sent
          ? 'Kutuna gelen bağlantıya tıklayıp yeni şifreni belirleyebilirsin. Birkaç dakika içinde gelmezse spam klasörüne bak.'
          : 'Hesabına bağlı e-posta adresini yaz; sıfırlama bağlantısı gönderelim.'
      }
      footer={
        <Link href="/" className="font-semibold text-brand hover:underline">
          ← Girişe dön
        </Link>
      }
    >
      {sent ? (
        <p className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">
          <MailCheck size={17} className="mt-0.5 shrink-0" />
          <span>
            <strong className="font-bold">{email.trim()}</strong> adresine sıfırlama
            bağlantısı gönderdik.
          </span>
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="E-posta">
            <input
              type="email"
              className={inputCls}
              placeholder="ad@sirket.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </Field>
          {error ? (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
            <Send size={15} />
            {busy ? 'Gönderiliyor…' : 'Sıfırlama bağlantısı gönder'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
