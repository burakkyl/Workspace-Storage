import { Suspense } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck,
  Check,
  FileLock2,
  LayoutGrid,
  ListChecks,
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
    text: 'Kim çevrimiçi, kim ne yapıyor — anlık görünür.',
  },
  {
    icon: LayoutGrid,
    title: 'Herkesin kendi alanı',
    text: 'Üye sayfasında bugün, işler, ajanda ve dosyalar tek yerde.',
  },
  {
    icon: FileLock2,
    title: 'Rol bazlı kilitli belgeler',
    text: 'Belge yalnızca seçilen rollere açılır; diğerleri kilitli görür.',
  },
  {
    icon: ListChecks,
    title: 'İşler ve yapılacaklar',
    text: 'Görev atayın, durumu takip edin, listeleri yönetin.',
  },
  {
    icon: CalendarCheck,
    title: 'Ajanda',
    text: 'Toplantı ve etkinlikleri ekibin takviminde planlayın.',
  },
  {
    icon: Smartphone,
    title: 'Web, iOS ve Android',
    text: 'Tek site; telefonda uygulama gibi ana ekrana kurulur.',
  },
];

const steps = [
  {
    n: '1',
    title: 'Odayı aç',
    text: 'İlk yönetici adını yazar; kurtarma kodu hemen önünde belirir, kaydeder.',
  },
  {
    n: '2',
    title: 'Ekip katılsın',
    text: 'Herkes adıyla katılır; kodla yönetici/rol atanır, kurtarma koduyla yönetici girer.',
  },
  {
    n: '3',
    title: 'Projede çalışın',
    text: 'Proje açın, dosyaları paylaşın — kimin yüklediği her zaman görünür.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark size={32} />
            <span className="text-[17px] font-extrabold tracking-tight">
              Ortak Alan
            </span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex">
            <a href="#nasil" className="transition hover:text-slate-900">
              Nasıl çalışır
            </a>
            <a href="#ozellikler" className="transition hover:text-slate-900">
              Özellikler
            </a>
            <a href="#kurulum" className="transition hover:text-slate-900">
              Telefonda kullan
            </a>
          </nav>
          <a
            href="#giris"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm shadow-indigo-600/25 transition hover:bg-indigo-500"
          >
            Odaya gir <ArrowRight size={15} />
          </a>
        </div>
      </header>

      {/* hero — giriş kartı odakta */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.10),transparent_55%)]" />
        <div className="relative mx-auto max-w-5xl px-4 pt-14 pb-16 text-center sm:px-6 sm:pt-20 sm:pb-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700">
            <Check size={13} /> Web · iOS · Android — tek alan
          </span>
          <h1 className="mx-auto mt-6 max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
            Ekibinizin ortak
            <span className="text-indigo-600"> çalışma alanı</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            E-posta yok, şifre yok. Yönetici odayı açar ve kurtarma kodunu
            kaydeder; ekip adıyla katılır. Projeler ve dosyalar tek yerde, kimin
            yüklediği belli.
          </p>

          <div className="mx-auto mt-9 max-w-md text-left">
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

          <ul className="mx-auto mt-7 flex max-w-lg flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-bold text-slate-500">
            <li className="flex items-center gap-1.5">
              <Check size={14} className="text-emerald-500" /> Tek adla
              giriş
            </li>
            <li className="flex items-center gap-1.5">
              <Check size={14} className="text-emerald-500" /> Proje ve dosya
              görünümü
            </li>
            <li className="flex items-center gap-1.5">
              <Check size={14} className="text-emerald-500" /> Kilitli
              belgeler
            </li>
          </ul>
        </div>
      </section>

      {/* nasıl çalışır — 3 adım */}
      <section id="nasil" className="border-t border-slate-200 bg-white py-14 scroll-mt-16 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">
            Üç adımda başlayın
          </h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((s) => (
              <div
                key={s.n}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 text-sm font-extrabold text-white shadow-sm shadow-indigo-600/30">
                  {s.n}
                </span>
                <h3 className="mt-4 text-base font-extrabold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {s.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* özellikler */}
      <section id="ozellikler" className="py-14 scroll-mt-16 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">
            Her şey tek bir yerde
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-slate-600">
            Yöneticiden stajyere kadar herkes aynı alanı kullanır; yetkiler role
            göre belirlenir.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] transition hover:border-indigo-200 hover:shadow-md"
              >
                <span className="inline-flex rounded-xl bg-indigo-600/10 p-2.5 text-indigo-600">
                  <f.icon size={19} strokeWidth={2.25} />
                </span>
                <h3 className="mt-3.5 text-sm font-extrabold">{f.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {f.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* mobil kurulum */}
      <section id="kurulum" className="border-t border-slate-200 bg-white py-14 scroll-mt-16 sm:py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">
            Telefonda uygulama gibi kullanın
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-slate-600">
            Ortak Alan bir PWA’dır: aynı site, uygulama deneyimi. Ana ekrana
            ekleyin; tam ekran açılsın.
          </p>
          <div className="mt-9 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-sm font-extrabold text-slate-800">
                iPhone / iPad (Safari)
              </p>
              <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-sm text-slate-600">
                <li>Safari’de siteyi açın</li>
                <li>
                  <strong>Paylaş</strong> düğmesine dokunun
                </li>
                <li>
                  <strong>Ana Ekrana Ekle</strong>’yi seçin
                </li>
              </ol>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-sm font-extrabold text-slate-800">
                Android (Chrome)
              </p>
              <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-sm text-slate-600">
                <li>Chrome’da siteyi açın</li>
                <li>
                  <strong>⋮</strong> menüsü →{' '}
                  <strong>Ana ekrana ekle</strong>
                </li>
                <li>
                  <strong>Yükle</strong>’ye dokunun
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 text-sm text-slate-500 sm:flex-row sm:px-6">
          <span className="flex items-center gap-2 font-bold text-slate-700">
            <BrandMark size={22} /> Ortak Alan
          </span>
          <span>© {YEAR} Ortak Alan · Web, iOS ve Android için</span>
        </div>
      </footer>
    </div>
  );
}
