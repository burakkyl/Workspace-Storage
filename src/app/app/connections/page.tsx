'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Cloud,
  Download,
  FileText,
  Folder,
  FolderOpen,
  Info,
  KeyRound,
  Plug,
  RefreshCw,
  Search,
  Unplug,
  X,
} from 'lucide-react';
import {
  btnGhost,
  btnPrimary,
  cardCls,
  Empty,
  Field,
  Modal,
  Spinner,
  inputCls,
} from '@/components/ui';
import { useWorkspace } from '@/lib/store';
import {
  MsError,
  type MsDriveItem,
  extBadge,
  isOfficeCad,
  msChildren,
  msConfigured,
  msDisconnect,
  msDownload,
  msConnected,
  msMe,
  msSearch,
  msStartLogin,
} from '@/lib/microsoft';
import { cn, formatSize } from '@/lib/utils';

type Crumb = { id?: string; name: string };

type ImportState = {
  total: number;
  done: number;
  current: string;
  errors: string[];
  finished: boolean;
};

const GUIDE_STEPS: { n: string; title: string; body: React.ReactNode }[] = [
  {
    n: '1',
    title: 'Azure portalda uygulama kaydı aç',
    body: (
      <>
        <a
          href="https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade"
          target="_blank"
          rel="noreferrer"
          className="font-bold text-indigo-600 underline"
        >
          portal.azure.com
        </a>{' '}
        → <strong>Uygulamaları kaydet</strong> → <strong>Yeni kayıt</strong>.
        Hesap türü olarak{' '}
        <strong>
          “Bu organizasyon dizinleri ve diğer Microsoft hesapları”
        </strong>{' '}
        seçin (kişisel + iş hesabı desteklenir).
      </>
    ),
  },
  {
    n: '2',
    title: 'Yönlendirme URI’sını ekle',
    body: (
      <>
        Kayıt ekranında <strong>Yönlendirme URI’leri</strong> → platform{' '}
        <strong>Uygulama (tek sayfa uygulaması / SPA)</strong> ve şunu yazın:
        <br />
        <code className="mt-1 block rounded-lg bg-slate-900 px-3 py-2 text-[11px] text-emerald-300 break-all">
          https://ortak-alan.vercel.app/app/connections/callback
        </code>
        Yerel geliştirme için ayrıca:
        <br />
        <code className="mt-1 block rounded-lg bg-slate-900 px-3 py-2 text-[11px] text-emerald-300 break-all">
          http://localhost:3000/app/connections/callback
        </code>
      </>
    ),
  },
  {
    n: '3',
    title: 'İzinleri ver',
    body: (
      <>
        Kayıttan sonra <strong>API izinleri</strong> → <strong>Microsoft Graph</strong>{' '}
        → <strong>Delege edilmiş izinler</strong> →{' '}
        <strong>Files.Read</strong> ve <strong>offline_access</strong> ekleyin
        (varsayılan <code className="rounded bg-slate-100 px-1">User.Read</code>{' '}
        kalabilir).
      </>
    ),
  },
  {
    n: '4',
    title: 'Client ID’yi ortama ekle',
    body: (
      <>
        <strong>Genel bakış → Application (client) ID</strong> kopyalanır. Bu
        değeri veritabanı/ortam değişkeni olarak değil, uygulama ortamına
        ekleyin: Vercel projesi →{' '}
        <strong>Settings → Environment Variables</strong> →{' '}
        <code className="rounded bg-slate-100 px-1">NEXT_PUBLIC_MS_CLIENT_ID</code>{' '}
        ve yerelde <code className="rounded bg-slate-100 px-1">.env.local</code>{' '}
        dosyasına. Sonra uygulamayı yeniden deploy edin. Client ID’yi bana
        yazarsan ben Vercel’e ekleyip yeniden yayınlarım.
      </>
    ),
  },
];

export default function ConnectionsPage() {
  const router = useRouter();
  const { projects, uploadFile, refresh, toast } = useWorkspace();

  const [phase, setPhase] = useState<
    'loading' | 'unconfigured' | 'disconnected' | 'connected'
  >('loading');
  const [msName, setMsName] = useState('');
  const [listError, setListError] = useState<string | null>(null);
  const [items, setItems] = useState<MsDriveItem[]>([]);
  const [path, setPath] = useState<Crumb[]>([{ name: 'OneDrive' }]);
  const [query, setQuery] = useState('');
  const [onlyOffice, setOnlyOffice] = useState(true);
  const [selected, setSelected] = useState<Record<string, MsDriveItem>>({});
  const [listLoading, setListLoading] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importProject, setImportProject] = useState('');
  const [imp, setImp] = useState<ImportState | null>(null);
  const busyRef = useRef(false);

  const selectedList = useMemo(() => Object.values(selected), [selected]);

  const load = useCallback(
    async (crumbs: Crumb[], q: string) => {
      setListLoading(true);
      setListError(null);
      try {
        const res = q.trim()
          ? await msSearch(q.trim())
          : await msChildren(crumbs[crumbs.length - 1]?.id);
        let value = res.value || [];
        if (onlyOffice) value = value.filter((i) => i.folder || isOfficeCad(i.name));
        value = [
          ...value.filter((i) => i.folder).sort((a, b) => a.name.localeCompare(b.name, 'tr')),
          ...value
            .filter((i) => !i.folder)
            .sort((a, b) => a.name.localeCompare(b.name, 'tr')),
        ];
        setItems(value);
      } catch (e) {
        setItems([]);
        setListError(e instanceof MsError ? e.message : 'Dosyalar yüklenemedi.');
      } finally {
        setListLoading(false);
      }
    },
    [onlyOffice],
  );

  // başlangıç: yapılandırma / oturum kontrolü
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!msConfigured()) {
        setPhase('unconfigured');
        return;
      }
      if (!msConnected()) {
        setPhase('disconnected');
        return;
      }
      try {
        const me = await msMe();
        if (!alive) return;
        setMsName(me.displayName);
        setPhase('connected');
        await load([], '');
      } catch {
        if (!alive) return;
        setPhase('disconnected');
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshList = () => load(path, query);

  const toggleSelect = (item: MsDriveItem) => {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[item.id]) delete next[item.id];
      else next[item.id] = item;
      return next;
    });
  };

  const openFolder = async (item: MsDriveItem) => {
    const next = [...path, { id: item.id, name: item.name }];
    setPath(next);
    setQuery('');
    await load(next, '');
  };

  const goCrumb = async (index: number) => {
    const next = path.slice(0, index + 1);
    setPath(next);
    setQuery('');
    await load(next, '');
  };

  const runSearch = async (q: string) => {
    setQuery(q);
    await load(path, q);
  };

  const startImport = async () => {
    if (busyRef.current || selectedList.length === 0) return;
    busyRef.current = true;
    setImp({
      total: selectedList.length,
      done: 0,
      current: '',
      errors: [],
      finished: false,
    });
    const errors: string[] = [];
    let done = 0;
    for (const item of selectedList) {
      setImp((s) => (s ? { ...s, current: item.name } : s));
      try {
        const file = await msDownload(item);
        const ok = await uploadFile(file, [], importProject || null);
        if (!ok) errors.push(item.name);
      } catch (e) {
        errors.push(
          `${item.name} — ${e instanceof MsError ? e.message : 'aktarılamadı'}`,
        );
      }
      done += 1;
      setImp((s) => (s ? { ...s, done, errors: [...errors] } : s));
    }
    setImp((s) => (s ? { ...s, finished: true, current: '' } : s));
    busyRef.current = false;
    setSelected({});
    await refresh();
  };

  const disconnect = () => {
    msDisconnect();
    setPhase('disconnected');
    setMsName('');
    setItems([]);
    setSelected({});
    setPath([{ name: 'OneDrive' }]);
    setQuery('');
    toast('Microsoft bağlantısı kesildi.');
  };

  /* ---------------- yapılandırma rehberi ---------------- */
  const guide = (
    <div className={cn(cardCls, 'p-5')}>
      <button
        onClick={() => setGuideOpen((v) => !v)}
        className="flex w-full items-center gap-3 text-left"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <KeyRound size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-slate-800">
            Microsoft bağlantısını kur (Azure kaydı, ~5 dakika)
          </p>
          <p className="text-[11px] font-semibold text-slate-400">
            Bir kez yapılır; sonra ekip Microsoft ile bağlanıp dosya aktarır.
          </p>
        </div>
        <ChevronRight
          size={18}
          className={cn(
            'shrink-0 text-slate-400 transition',
            guideOpen && 'rotate-90',
          )}
        />
      </button>
      {guideOpen ? (
        <ol className="mt-5 space-y-4 border-t border-slate-100 pt-4">
          {GUIDE_STEPS.map((s) => (
            <li key={s.n} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[12px] font-extrabold text-white">
                {s.n}
              </span>
              <div className="min-w-0 text-sm leading-relaxed text-slate-600">
                <p className="font-bold text-slate-800">{s.title}</p>
                <div className="mt-1">{s.body}</div>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );

  /* ---------------- yapılandırılmamış ---------------- */
  if (phase === 'unconfigured') {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <header>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Bağlantılar
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Microsoft Office ve AutoCAD dosyalarını OneDrive’a bağlayın.
          </p>
        </header>
        <div className={cn(cardCls, 'flex flex-col items-center p-8 text-center')}>
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
            <Plug size={26} />
          </span>
          <h2 className="mt-4 text-lg font-extrabold">
            Microsoft bağlantısı henüz yapılandırılmadı
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
            Office ve AutoCAD dosyalarını getirebilmek için bir Azure uygulama
            kaydı gerekir. Aşağıdaki 4 adımı yapın; client ID’yi bana yazarsan
            ben ortama ekleyip yeniden yayınlarım.
          </p>
        </div>
        {guide}
      </div>
    );
  }

  /* ---------------- bağlı değil ---------------- */
  if (phase === 'disconnected') {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <header>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Bağlantılar
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Microsoft Office ve AutoCAD dosyalarını OneDrive’a bağlayın.
          </p>
        </header>
        <div className={cn(cardCls, 'flex flex-col items-center p-8 text-center')}>
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
            <Cloud size={26} />
          </span>
          <h2 className="mt-4 text-lg font-extrabold">
            Microsoft Office & AutoCAD (OneDrive)
          </h2>
          <ul className="mx-auto mt-3 max-w-sm space-y-1.5 text-left text-sm text-slate-600">
            <li className="flex gap-2">
              <Check size={15} className="mt-0.5 shrink-0 text-emerald-500" />
              Word, Excel, PowerPoint dosyalarını seç
            </li>
            <li className="flex gap-2">
              <Check size={15} className="mt-0.5 shrink-0 text-emerald-500" />
              AutoCAD <strong>.dwg / .dxf</strong> dosyalarını aktar
            </li>
            <li className="flex gap-2">
              <Check size={15} className="mt-0.5 shrink-0 text-emerald-500" />
              Aktarırken hedef projeyi seç
            </li>
          </ul>
          <button
            onClick={() => msStartLogin()}
            disabled={!msConfigured()}
            className={cn(btnPrimary, 'mt-6')}
          >
            <Plug size={16} /> Microsoft ile bağlan
          </button>
          <p className="mt-3 text-[11px] text-slate-400">
            Microsoft hesabınla giriş yapacaksın; yalnızca seçtiğin dosyalar
            okunur.
          </p>
        </div>
        {guide}
      </div>
    );
  }

  /* ---------------- bağlı ---------------- */
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Bağlantılar
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Microsoft Office & AutoCAD dosyalarını OneDrive’dan projeye aktar.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={refreshList} className={btnGhost}>
            <RefreshCw size={15} /> Yenile
          </button>
          <button onClick={disconnect} className={cn(btnGhost, 'text-rose-600')}>
            <Unplug size={15} /> Bağlantıyı kes
          </button>
        </div>
      </header>

      {/* durum */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-sky-100 bg-sky-50/70 px-4 py-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-sky-600 shadow-sm">
          <Cloud size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold text-slate-800">
            {msName || 'Microsoft hesabı'} bağlandı
          </p>
          <p className="text-[11px] font-semibold text-slate-500">
            OneDrive dosyaları listeleniyor
          </p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Bağlı
        </span>
      </div>

      {/* araç çubuğu */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-52 flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
          />
          <input
            className={cn(inputCls, 'pl-9')}
            placeholder="OneDrive’da ara…"
            value={query}
            onChange={(e) => runSearch(e.target.value)}
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-600">
          <input
            type="checkbox"
            checked={onlyOffice}
            onChange={(e) => {
              setOnlyOffice(e.target.checked);
              load(path, query);
            }}
            className="h-4 w-4 accent-indigo-600"
          />
          Yalnız Office & CAD
        </label>
      </div>

      {/* yolu */}
      <nav className="flex flex-wrap items-center gap-1 text-xs font-bold text-slate-500">
        {path.map((c, i) => (
          <span key={`${c.name}-${i}`} className="flex items-center gap-1">
            {i > 0 ? <ChevronRight size={12} className="text-slate-300" /> : null}
            <button
              onClick={() => goCrumb(i)}
              className={
                i === path.length - 1
                  ? 'text-slate-800'
                  : 'hover:text-indigo-600'
              }
            >
              {c.name}
            </button>
          </span>
        ))}
      </nav>

      {/* liste */}
      <div className={cn(cardCls, 'overflow-hidden')}>
        {listLoading ? (
          <div className="p-8">
            <Spinner label="OneDrive okunuyor…" />
          </div>
        ) : listError ? (
          <div className="p-6">
            <Empty
              title="Dosyalar getirilemedi"
              hint={listError}
              action={
                <button onClick={refreshList} className={cn(btnPrimary, 'mt-2')}>
                  Tekrar dene
                </button>
              }
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <Empty
              title="Dosya yok"
              hint={
                query
                  ? 'Aramayla eşleşen dosya bulunamadı.'
                  : onlyOffice
                    ? 'Bu klasörde Office/CAD dosyası yok. Filtreyi kaldırıp tümünü görebilirsin.'
                    : 'Bu klasör boş.'
              }
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((item) => {
              const isFolder = Boolean(item.folder);
              const badge = extBadge(item.name);
              const checked = Boolean(selected[item.id]);
              return (
                <li key={item.id}>
                  <div
                    className={cn(
                      'flex items-center gap-3 px-4 py-3 transition',
                      checked ? 'bg-indigo-50/60' : 'hover:bg-slate-50',
                    )}
                  >
                    {isFolder ? (
                      <button
                        onClick={() => openFolder(item)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                          <Folder size={17} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-slate-800">
                            {item.name}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-400">
                            Klasör ·{' '}
                            {item.folder?.childCount ?? 0} öğe
                          </span>
                        </span>
                        <ChevronRight size={16} className="text-slate-300" />
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => toggleSelect(item)}
                          aria-label="Seç"
                          className={cn(
                            'flex h-5 w-5 shrink-0 items-center justify-center rounded border transition',
                            checked
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white hover:border-indigo-400',
                          )}
                        >
                          {checked ? <Check size={13} /> : null}
                        </button>
                        <button
                          onClick={() => toggleSelect(item)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold"
                            style={{ color: badge.fg, background: badge.bg }}
                          >
                            {badge.label}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-bold text-slate-800">
                              {item.name}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-400">
                              {typeof item.size === 'number'
                                ? formatSize(item.size)
                                : 'OneDrive'}
                              {item.lastModifiedDateTime
                                ? ` · ${new Date(
                                    item.lastModifiedDateTime,
                                  ).toLocaleDateString('tr-TR')}`
                                : ''}
                            </span>
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* seçim çubuğu */}
      {selectedList.length > 0 ? (
        <div className="sticky bottom-20 flex flex-wrap items-center gap-3 rounded-2xl border border-indigo-200 bg-white px-4 py-3 shadow-lg md:bottom-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Download size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-slate-800">
              {selectedList.length} dosya seçildi
            </p>
            <p className="truncate text-[11px] font-semibold text-slate-400">
              {selectedList.slice(0, 3).map((f) => f.name).join(' · ')}
              {selectedList.length > 3 ? ` +${selectedList.length - 3}` : ''}
            </p>
          </div>
          <button
            onClick={() => setSelected({})}
            className={cn(btnGhost, 'text-slate-500')}
          >
            <X size={15} />
          </button>
          <button
            onClick={() => setImportOpen(true)}
            className={btnPrimary}
          >
            İçe aktar <ArrowRight size={15} />
          </button>
        </div>
      ) : null}

      {/* rehber (bağlıyken de açık) */}
      {guide}

      {/* aktarım modalı */}
      <Modal
        open={importOpen}
        onClose={() => {
          if (!imp || !busyRef.current) {
            setImportOpen(false);
            setImp(null);
          }
        }}
        title="OneDrive’dan projeye aktar"
      >
        {imp ? (
          <div className="space-y-4">
            {imp.finished ? (
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-center">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white text-emerald-600">
                  <Check size={20} />
                </span>
                <p className="mt-2 text-sm font-extrabold text-emerald-800">
                  {imp.total - imp.errors.length} / {imp.total} dosya aktarıldı
                </p>
                {imp.errors.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-left text-[11px] font-semibold text-rose-600">
                    {imp.errors.map((e) => (
                      <li key={e}>• {e}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              <>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-bold text-slate-500">
                    {imp.done} / {imp.total}
                  </p>
                  <p className="mt-1 truncate text-sm font-extrabold text-slate-800">
                    {imp.current || 'Hazırlanıyor…'}
                  </p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{
                        width: `${
                          imp.total ? (imp.done / imp.total) * 100 : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  Dosyalar sırayla indirilip projeye yükleniyor — pencereyi
                  kapatma.
                </p>
              </>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setImportOpen(false);
                  setImp(null);
                  if (imp?.finished) {
                    if (importProject) router.push(`/app/p/${importProject}`);
                    else router.push('/app/documents');
                  }
                }}
                disabled={!imp.finished}
                className={cn(btnPrimary, 'flex-1')}
              >
                {imp.finished
                  ? importProject
                    ? 'Projeye git'
                    : 'Belgelere git'
                  : 'Aktarılıyor…'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-slate-600">
              <strong>{selectedList.length}</strong> dosya aktarılacak.
              Hedef projeyi seç:
            </p>
            <Field label="Proje">
              <select
                className={inputCls}
                value={importProject}
                onChange={(e) => setImportProject(e.target.value)}
              >
                <option value="">Genel</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <ul className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl bg-slate-50 p-3">
              {selectedList.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center gap-2 text-xs font-semibold text-slate-600"
                >
                  <FileText size={13} className="shrink-0 text-slate-400" />
                  <span className="truncate">{f.name}</span>
                </li>
              ))}
            </ul>
            <button
              onClick={startImport}
              className={cn(btnPrimary, 'w-full')}
            >
              <Download size={15} /> {selectedList.length} dosyayı aktar
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
