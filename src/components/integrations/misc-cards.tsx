'use client';

import { useEffect, useState } from 'react';
import {
  CalendarDays,
  ExternalLink,
  Info,
  KeyRound,
  Layers,
  Mail,
  Plug,
  Presentation,
  RefreshCw,
} from 'lucide-react';
import { btnGhost, btnPrimary, cardCls, Spinner } from '@/components/ui';
import { BrandIcon } from '@/components/brand-icons';
import {
  gConfigured,
  gConnected,
  gDisconnect,
  gInbox,
  gSlides,
  gStartLogin,
  gUpcomingEvents,
  type GCalendarEvent,
  type GDriveFile,
  type GMailLine,
} from '@/lib/integrations/google';
import { genericTest, type GenericCreds } from '@/lib/integrations/generic';
import { credsAs, type Creds } from '@/lib/integrations/store';
import { ErrBox, ListRow, MiniBtn, TokenCard } from './card';
import { cn } from '@/lib/utils';
import { useWorkspace } from '@/lib/store';

/* ================= GOOGLE (Takvim · Drive · Slaytlar) ================= */

const G_STEPS = [
  {
    n: '1',
    title: 'Google Cloud Console’da proje aç',
    body: (
      <>
        <a
          href="https://console.cloud.google.com/apis/credentials"
          target="_blank"
          rel="noreferrer"
          className="font-bold text-brand underline"
        >
          console.cloud.google.com
        </a>{' '}
        → Credentials → <strong>Create Credentials → OAuth client ID</strong> (Web
        application).
      </>
    ),
  },
  {
    n: '2',
    title: 'JavaScript kökenlerini ekle',
    body: (
      <>
        Authorized JavaScript origins:
        <br />
        <code className="rounded bg-slate-100 px-1">https://ortak-alan.vercel.app</code>
        <br />
        <code className="rounded bg-slate-100 px-1">http://localhost:3000</code>
      </>
    ),
  },
  {
    n: '3',
    title: 'API’leri etkinleştir',
    body: (
      <>
        APIs & Services → Library → <strong>Google Calendar API</strong>,{' '}
        <strong>Google Drive API</strong>, <strong>Google Slides API</strong> ve{' '}
        <strong>Gmail API</strong>’yi etkinleştirin. Consent ekranı{' '}
        <strong>Testing</strong> modundaysa: OAuth consent screen →{' '}
        <strong>Audience → Test users</strong> bölümüne ekip üyelerinin Google
        e-postalarını ekleyin (aksi halde yalnızca sen giriş yapabilirsin).
      </>
    ),
  },
  {
    n: '4',
    title: 'Client ID’yi ortama ekle',
    body: (
      <>
        Vercel → Settings → Environment Variables →{' '}
        <code className="rounded bg-slate-100 px-1">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code>,
        sonra yeniden deploy. Client ID’yi bana yazarsan ben ekleyip yayınlarım.
      </>
    ),
  },
];

export function GoogleCard() {
  const { toast } = useWorkspace();
  const configured = gConfigured();
  const [connected, setConnected] = useState(false);
  const [events, setEvents] = useState<GCalendarEvent[]>([]);
  const [slides, setSlides] = useState<GDriveFile[]>([]);
  const [mail, setMail] = useState<GMailLine[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [ev, sl, ml] = await Promise.all([
        gUpcomingEvents(),
        gSlides(),
        gInbox().catch(() => [] as GMailLine[]),
      ]);
      setEvents(ev);
      setSlides(sl);
      setMail(ml);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Google verileri alınamadı.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (gConnected()) {
      setConnected(true);
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connect = async () => {
    try {
      await gStartLogin();
      setConnected(true);
      await load();
      toast('Google bağlandı — Takvim ve Slaytlar hazır.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Google bağlantısı kurulamadı.', 'error');
    }
  };

  const disconnect = () => {
    gDisconnect();
    setConnected(false);
    setEvents([]);
    setSlides([]);
    toast('Google bağlantısı kesildi.');
  };

  const when = (e: GCalendarEvent) => {
    const iso = e.start?.dateTime ?? e.start?.date;
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleString('tr-TR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className={cn(cardCls, 'overflow-hidden')}>
      <div className="flex items-center gap-3 p-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
          <BrandIcon brand="googledrive" size={21} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-slate-900">
            Google Takvim · Drive · Slaytlar
            {connected ? (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                Bağlı
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                {configured ? 'Bağlı değil' : 'Kurulum bekliyor'}
              </span>
            )}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Takvim, Gmail gelen kutusu ve sunum dosyalarını uygulamadan gör.
          </p>
        </div>
        {connected ? (
          <button onClick={disconnect} className={cn(btnGhost, 'text-xs text-rose-600')}>
            Kes
          </button>
        ) : null}
      </div>

      {!configured ? (
        <div className="border-t border-slate-100 bg-slate-50/60 p-4">
          <button
            onClick={() => setGuideOpen((v) => !v)}
            className="flex w-full items-center gap-2 text-left"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <KeyRound size={15} />
            </span>
            <span className="flex-1 text-xs font-extrabold text-slate-700">
              Google kurulumu (OAuth client ID, ~5 dakika)
            </span>
            <span className="text-[11px] font-bold text-slate-600">
              {guideOpen ? 'gizle' : 'göster'}
            </span>
          </button>
          {guideOpen ? (
            <ol className="mt-4 space-y-3 border-t border-slate-100 pt-3">
              {G_STEPS.map((s) => (
                <li key={s.n} className="flex gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[11px] font-extrabold text-white">
                    {s.n}
                  </span>
                  <div className="min-w-0 text-xs leading-relaxed text-slate-600">
                    <p className="font-bold text-slate-800">{s.title}</p>
                    <div className="mt-0.5">{s.body}</div>
                  </div>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : !connected ? (
        <div className="border-t border-slate-100 bg-slate-50/60 p-4">
          <button onClick={() => void connect()} className={btnPrimary}>
            <Plug size={15} /> Google ile bağlan
          </button>
          <p className="mt-2 text-[11px] text-muted">
            Takvim, Gmail, Drive ve Slaytlar için yalnızca{' '}
            <strong>okuma</strong> izni istenir.
          </p>
        </div>
      ) : (
        <div className="space-y-4 border-t border-slate-100 bg-slate-50/60 p-4">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
              <CalendarDays size={14} className="text-muted" /> Önümüzdeki 2
              haftanın takvimi
            </p>
            <MiniBtn onClick={() => void load()}>
              <RefreshCw size={11} className="inline" /> Yenile
            </MiniBtn>
          </div>
          {loading ? (
            <Spinner label="Google verileri…" />
          ) : error ? (
            <ErrBox msg={error} />
          ) : (
            <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
              {events.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 bg-white px-3 py-3 text-center text-[11px] text-muted">
                  Önümüzdeplanlaşan etkinlik yok (birincil takvim).
                </p>
              ) : (
                events.map((e) => (
                  <ListRow
                    key={e.id}
                    title={e.summary || '(başlıksız)'}
                    sub={when(e)}
                    right={<span className="text-[10px] font-bold text-muted">Takvim</span>}
                  />
                ))
              )}
            </div>
          )}
          <p className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
            <Mail size={14} className="text-muted" /> Gelen kutusu
            (Gmail)
          </p>
          <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
            {mail.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-white px-3 py-3 text-center text-[11px] text-muted">
                İleti bulunamadı veya Gmail izni verilmedi.
              </p>
            ) : (
              mail.map((m) => (
                <ListRow
                  key={m.id}
                  title={m.subject}
                  sub={`${m.from}${m.date ? ` · ${m.date}` : ''}`}
                  right={
                    <a
                      href="https://mail.google.com"
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 text-muted hover:text-brand"
                    >
                      <ExternalLink size={14} />
                    </a>
                  }
                />
              ))
            )}
          </div>
          <p className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
            <Presentation size={14} className="text-muted" /> Son sunumlar
            (Slaytlar)
          </p>
          <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
            {slides.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-white px-3 py-3 text-center text-[11px] text-muted">
                Drive’da sunum dosyası bulunamadı.
              </p>
            ) : (
              slides.map((f) => (
                <ListRow
                  key={f.id}
                  title={f.name}
                  sub={
                    f.modifiedTime
                      ? `Güncelleme: ${new Date(f.modifiedTime).toLocaleDateString('tr-TR')}`
                      : 'Slayt'
                  }
                  right={
                    f.webViewLink ? (
                      <a
                        href={f.webViewLink}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 text-muted hover:text-brand"
                      >
                        <ExternalLink size={14} />
                      </a>
                    ) : undefined
                  }
                />
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= E-FATURA / ÖZEL API ================= */

export function EInvoiceCard() {
  const { toast } = useWorkspace();
  return (
    <TokenCard
      id="efatura"
      name="E-Fatura & Muhasebe (özel API)"
      icon={<Layers size={20} />}
      desc="Kullandığın e-fatura/muhasebe platformunun API bilgilerini gir; bağlantı test edilir ve yanıt burada görünür."
      fields={[
        { key: 'name', label: 'Platform adı', placeholder: 'örn. Paraşüt, Logo, fatura sitesi' },
        { key: 'baseUrl', label: 'API adresi (base URL)', placeholder: 'https://api.ornek.com' },
        { key: 'apiKey', label: 'API anahtarı / token', placeholder: '••••••••' },
        { key: 'path', label: 'Test yolu', placeholder: '/invoices veya /v1/faturalar' },
      ]}
      test={async (c) => {
        const gc = credsAs<GenericCreds>(c, ['baseUrl', 'apiKey']);
        if (!gc) throw new Error('API adresi ve anahtarı gerekli.');
        const res = await genericTest(gc);
        if (!res.ok) {
          throw new Error(
            `HTTP ${res.status} — adres, yol veya anahtarı kontrol et.`,
          );
        }
        return `${c.name || 'Servis'} doğrulandı (HTTP ${res.status})`;
      }}
      help={
        <span className="text-[11px] leading-relaxed text-slate-500">
          <Info size={12} className="mr-1 inline" />
          GİB e-Fatura/e-Arşiv doğrudan genel API sunmaz; platformun API’si
          varsa buraya gir. Hangi platformu kullandığını yazarsan spesifik
          entegrasyonu da hazırlarım.
        </span>
      }
    >
      {({ creds }) => <GenericResultPanel creds={creds} />}
    </TokenCard>
  );
}

function GenericResultPanel({ creds }: { creds: Creds }) {
  const [result, setResult] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const run = async () => {
    setLoading(true);
    setError('');
    try {
      const gc = credsAs<GenericCreds>(creds, ['baseUrl', 'apiKey']);
      if (!gc) {
        setError('API adresi ve anahtarı eksik.');
        setLoading(false);
        return;
      }
      const res = await genericTest(gc);
      setResult(
        `HTTP ${res.status}\n\n${res.body || '(boş yanıt)'}`.slice(0, 4000),
      );
      if (!res.ok) setError(`Sunucu ${res.status} döndü — yolu/anahtarı kontrol et.`);
    } catch (e) {
      setResult('');
      setError(e instanceof Error ? e.message : 'İstek başarısız oldu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">
          {creds.name || 'API'} yanıtı
        </p>
        <MiniBtn onClick={() => void run()}>
          <RefreshCw size={11} className="inline" /> Tekrar test et
        </MiniBtn>
      </div>
      {loading ? (
        <Spinner label="İstek atılıyor…" />
      ) : error ? (
        <ErrBox msg={error} />
      ) : null}
      {result ? (
        <pre className="max-h-56 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-700">
          {result}
        </pre>
      ) : null}
    </div>
  );
}

/* ================= ADOBE CREATIVE CLOUD ================= */

export function AdobeCard() {
  return (
    <div className={cn(cardCls, 'flex items-start gap-3 p-4')}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
        <BrandIcon brand="adobe" size={21} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-slate-900">
          Adobe Creative Cloud
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
            Adobe kaydı gerekiyor
          </span>
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          PSD/AI/INDD dosyalarını aktarmak için Adobe Developer Console’dan bir
          API projesi (client ID + secret) gerekir. Hazırlarsan bana yaz —
          aktarım akışını hemen bağlarım. Bu arada PDF/AI dosyalarını Belgeler’den
          indirip açabilirsin.
        </p>
      </div>
    </div>
  );
}

/* ================= BLENDER / SKETCHUP (masaüstü) ================= */

export function DesktopAppsCard() {
  return (
    <div className={cn(cardCls, 'flex items-start gap-3 p-4')}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
        <BrandIcon brand="blender" size={21} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-extrabold text-slate-900">
          Blender · SketchUp (masaüstü programları)
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Bu programlar bulut servisi değil — doğrudan “bağlanamaz”. Akış:{' '}
          <strong>Belgeler’den .blend / .skp dosyasını indir → programda aç</strong>.
          OneDrive bağlıysa dosyayı oradan aktarabilirsin. (Dosya paylaşımı,
          sahiplik ve önizleme zaten uygulama içinde.){' '}
          <Layers size={12} className="inline text-muted" />
        </p>
      </div>
    </div>
  );
}
