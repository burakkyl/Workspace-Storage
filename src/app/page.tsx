import { Suspense } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck,
  Check,
  FileLock2,
  LayoutGrid,
  ListChecks,
  Lock,
  Smartphone,
  Users,
} from 'lucide-react';
import { BrandMark } from '@/components/brand';
import { EntryForm } from '@/components/entry-form';
import { Spinner } from '@/components/ui';

const YEAR = new Date().getFullYear();

const features = [
  {
    icon: Users,
    title: 'Canlı ekip görünümü',
    text: 'Çalışma alanına bağlanan herkesi anlık olarak görün; kim ne yapıyor, kim çevrimiçi.',
  },
  {
    icon: LayoutGrid,
    title: 'Herkesin kendi alanı',
    text: 'Her üye kendi sayfasında bugün ne yaptığını, atanan işlerini, ajandasını ve belgelerini görür.',
  },
  {
    icon: FileLock2,
    title: 'Rol bazlı kilitli belgeler',
    text: 'Yönetici belgeyi belirli rollere açar; diğer rollere bu belge kilitli görünür.',
  },
  {
    icon: ListChecks,
    title: 'İşler ve yapmalar gerekenler',
    text: 'Görev atayın, durumları takip edin, kişisel yapılacaklar listesini yönetin.',
  },
  {
    icon: CalendarCheck,
    title: 'Ajanda',
    text: 'Toplantı, görev ve kişisel etkinlikleri ekibin takviminde planlayın.',
  },
  {
    icon: Smartphone,
    title: 'Web, iOS ve Android',
    text: 'İnternet sitesi olarak kullanın; iPhone ve Android’de uygulama gibi ana ekrana kurun.',
  },
];

const steps = [
  {
    n: '1',
    title: 'Odayı aç',
    text: 'İlk yönetici sadece adını yazıp odayı açar; e-posta istenmez.',
  },
  {
    n: '2',
    title: 'Kodla girsinler',
    text: 'Yönetici katılım kodu üretir; ekip üyeleri kodla ve adıyla içeri girer.',
  },
  {
    n: '3',
    title: 'Proje oluştur',
    text: 'Herkes projeleri açar, dosyaları paylaşır; yönetici rolleri ve kilitleri verir.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark size={34} />
            <span className="text-[17px] font-extrabold tracking-tight">Ortak Alan</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex">
            <a href="#ozellikler" className="hover:text-slate-900">Özellikler</a>
            <a href="#nasil" className="hover:text-slate-900">Nasıl çalışır</a>
            <a href="#kurulum" className="hover:text-slate-900">Mobil kurulum</a>
          </nav>
          <a
            href="#giris"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Odaya gir <ArrowRight size={15} />
          </a>
        </div>
      </header>

      {/* hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.14),transparent_55%)]" />
        <div className="relative mx-auto max-w-6xl px-4 pt-14 pb-16 sm:px-6 sm:pt-20 sm:pb-24">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                <Check size={13} /> Web · iOS · Android — tek alan
              </span>
              <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
                Ekibinizin ortak
                <span className="text-indigo-600"> çalışma alanı</span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                E-posta yok, şifre yok. Yönetici odayı açar; ekip katılım
                koduyla girer. Herkesin alanı ve projesi vardır, dosyalar tek
                yerde ve kimin yüklediği bellidir.
              </p>
              <div className="mt-7 max-w-md">
                <div id="giris" className="scroll-mt-24">
                  <Suspense
                    fallback={
                      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
                        <Spinner label="Kontrol ediliyor…" />
                      </div>
                    }
                  >
                    <EntryForm />
                  </Suspense>
                </div>
              </div>
              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-slate-500">
                <li className="flex items-center gap-1.5"><Check size={14} className="text-emerald-500" /> Sadece kodla giriş</li>
                <li className="flex items-center gap-1.5"><Check size={14} className="text-emerald-500" /> Proje ve dosya görünümü</li>
                <li className="flex items-center gap-1.5"><Check size={14} className="text-emerald-500" /> Kilitli belgeler</li>
              </ul>
            </div>

            {/* mock preview */}
            <div className="relative hidden lg:block">
              <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-indigo-100 via-white to-emerald-50 blur-xl" />
              <div className="relative rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">Çalışma Alanı</span>
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> 3 çevrimiçi
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {[
                    { n: 'Ayşe Demir', r: 'Proje Yöneticisi', c: '#0891b2', on: true },
                    { n: 'Mehmet Kaya', r: 'Çalışan', c: '#059669', on: false },
                    { n: 'Zeynep Yılmaz', r: 'Çalışan', c: '#db2777', on: true },
                    { n: 'Can Öztürk', r: 'Stajyer', c: '#d97706', on: true },
                  ].map((m) => (
                    <div key={m.n} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="relative flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-white"
                          style={{ background: m.c }}
                        >
                          {m.n.split(' ').map((x) => x[0]).join('')}
                          {m.on && (
                            <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">{m.n}</p>
                          <p className="truncate text-[10px] text-slate-400">{m.r}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2.5">
                    <span className="text-xs font-semibold">Ödeme ekranını test et</span>
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">Devam</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2.5">
                    <span className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                      <Lock size={13} className="text-rose-500" /> Maaş Listesi.xlsx
                    </span>
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600">Yöneticiye özel</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* features */}
      <section id="ozellikler" className="border-t border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-extrabold tracking-tight">
            Her şey tek bir çalışma alanında
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-slate-600">
            Yöneticiden stajyere kadar herkes aynı alanı kullanır; yetkiler role göre belirlenir.
          </p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div
                key={f.title}
                className="group rounded-2xl border border-slate-200 bg-slate-50/70 p-6 transition hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-white hover:shadow-lg"
              >
                <span className="inline-flex rounded-xl bg-indigo-600/10 p-2.5 text-indigo-600">
                  <f.icon size={20} />
                </span>
                <h3 className="mt-4 text-base font-bold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* how it works */}
      <section id="nasil" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-extrabold tracking-tight">Nasıl çalışır?</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map((s) => (
              <div key={s.n} className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 text-sm font-extrabold text-white">
                  {s.n}
                </span>
                <h3 className="mt-4 text-base font-bold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* install */}
      <section id="kurulum" className="border-t border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">
              Telefonda uygulama gibi kullanın
            </h2>
            <p className="mt-3 text-slate-600">
              Ortak Alan bir PWA’dır: aynı site, uygulama deneyimi. iOS ve Android’de
              ana ekrana ekleyin; çevrimdışıyken bile açılır, bildirim gibi
              tam ekran çalışır.
            </p>
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <p className="text-sm font-bold text-slate-800">iPhone / iPad (Safari)</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600">
                  <li>Safari’de siteyi açın</li>
                  <li><strong>Paylaş</strong> düğmesine dokunun</li>
                  <li><strong>Ana Ekrana Ekle</strong>’yi seçin</li>
                </ol>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <p className="text-sm font-bold text-slate-800">Android (Chrome)</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600">
                  <li>Siteyi Chrome’da açın</li>
                  <li><strong>⋮</strong> menüsü → <strong>Ana ekrana ekle</strong></li>
                  <li><strong>Yükle</strong>’ye dokunun</li>
                </ol>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-center">
            <div className="w-full max-w-xs rounded-[2.2rem] border-8 border-slate-900 bg-white p-4 shadow-2xl">
              <div className="mx-auto mb-3 h-1.5 w-20 rounded-full bg-slate-200" />
              <div className="rounded-2xl bg-indigo-600 p-4 text-white">
                <div className="flex items-center gap-2">
                  <BrandMark size={28} light />
                  <span className="text-sm font-extrabold">Ortak Alan</span>
                </div>
                <p className="mt-2 text-xs text-indigo-100">Bugün · 3 çevrimiçi · 5 açık iş</p>
              </div>
              <div className="mt-3 space-y-2">
                {['Projeler', 'İşler', 'Ajanda', 'Belgeler'].map((t, i) => (
                  <div
                    key={t}
                    className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold ${i === 0 ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-50 text-slate-600'}`}
                  >
                    {t}
                    <span className="h-1.5 w-1.5 rounded-full bg-current opacity-40" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* cta */}
      <section className="bg-gradient-to-br from-indigo-600 to-violet-700 py-16 text-center text-white sm:py-20">
        <div className="mx-auto max-w-2xl px-4">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Ekibinizi aynı alana toplayın
          </h2>
          <p className="mt-3 text-indigo-100">
            Odayı aç, katılım kodunu ekibine ver — hepsi bu.
          </p>
          <a
            href="#giris"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm font-bold text-indigo-700 shadow-xl transition hover:bg-indigo-50"
          >
            Odaya gir <ArrowRight size={16} />
          </a>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-slate-500 sm:flex-row sm:px-6">
          <span className="flex items-center gap-2 font-semibold text-slate-700">
            <BrandMark size={22} /> Ortak Alan
          </span>
          <span>© {YEAR} Ortak Alan · Web, iOS ve Android için</span>
        </div>
      </footer>
    </div>
  );
}
