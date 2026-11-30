# Ortak Alan — Ekibinizin ortak çalışma alanı

Yöneticinin açtığı bir **workspace**: bağlanan herkesi canlı olarak görürsünüz,
çalışanlar birbirini davet eder, herkesin kendi alanı vardır ve herkes her alanı
görebilir. Yönetici roller atar; bazı belgeleri yalnızca belirli rollere açar —
diğer rollere bu belgeler **kilitli** görünür.

> **Platformlar:** Web sitesi olarak kullanılır; iOS ve Android’de
> “Ana Ekrana Ekle” ile uygulama gibi çalışır (PWA).

## Özellikler

| Özellik | Açıklama |
| --- | --- |
| 🟢 Canlı ekip görünümü | Çalışma alanına bağlanan üyeler anlık olarak görünür (Supabase Realtime Presence) |
| 👤 Herkesin kendi alanı | Üye sayfasında: **bugün ne yaptı**, **atanan işler**, **yapılacaklar**, **ajanda** ve **belgeler** |
| 🤝 Davet sistemi | Her üye davet kodu üretebilir; yeni çalışanlar kodla (veya bağlantıla) katılır |
| 🎭 Roller | Yönetici rol atar, yeni roller tanımlar (Proje Yöneticisi, Çalışan, Stajyer…) |
| 🔒 Rollere özel belgeler | Belge → “Erişim” → yalnızca seçilen roller görebilir. Diğer roller belgeyi **hiç görmez**; satır, dosya adı ve içerik RLS ile sunucuda korunur |
| ✅ İşler | Görev atama, öncelik, son tarih, bekliyor/devam/tamamlandı durumları |
| 📅 Ajanda | Kişisel ve takım etkinlikleri, gün bazlı görüntüleme |
| 🔎 Global arama | ⌘K / Ctrl+K: proje, belge, görev, kişi ve mesajlarda tek yerden arama |
| 💬 Mesajlar | Genel duyuru + birebir sohbet, dosya eki, "görüldü" işareti ve "yazıyor…" |
| 🗂️ Kanban | İşleri sütunlar arasında sürükleyip bırakarak durum değiştir |
| 🧺 Çöp kutusu | Silinen belgeler 30 gün geri alınabilir, sonra kalıcı silinir |
| 📴 Çevrimdışı | Bağlantı yokken görev/mesaj kuyruğa alınır, çevrimiçi olunca gönderilir |
| 🖥️ Ekran paylaşımı | Canlı toplantıda ekranını paylaş; TURN destekli (ortam değişkenleriyle) |
| 📱 PWA | Web, iOS ve Android’de tam ekran, ana ekrana kurulabilir |

## Teknoloji

- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript**
- **Tailwind CSS 4**
- **Supabase**: Auth (**e-postasız** — oda açma + kodla giriş), Postgres (**Row Level Security**), Realtime (değişiklik + presence), Storage (dosya belgeleri)
- **Vercel** dağıtımı

## Kalite ve güvenlik

| Konu | Nerede |
| --- | --- |
| CI (tip + lint + birim testleri) | `.github/workflows/ci.yml` → `npm run check` |
| Smoke testleri (Playwright) | `tests/e2e/` → `npm run test:e2e` |
| Birim testleri (Vitest) | `tests/unit/` → `npm test` |
| Belge erişim kuralı | `src/lib/permissions.ts` (uygulama) + `public.can_view_document()` (DB) |
| Yükleme sınırları | `src/lib/upload.ts` (istemci) + `storage.buckets` (sunucu, migration 001) |
| Güvenlik başlıkları (CSP, X-Frame-Options…) | `next.config.ts` |
| Şifre sıfırlama | `/sifre-sifirla` → e-posta bağlantısı → `/sifre-yenile` |

### Veritabanı migration'ları

`supabase/schema.sql` sıfırdan kurulum içindir. Mevcut bir veritabanında
**mutlaka** `supabase/migrations/` altındaki dosyaları sırayla çalıştırın:

```text
001_document_privacy_and_limits.sql  → belge gizliliği, 25 MB / MIME limiti, indeksler
002_messages_attachments_trash.sql   → mesaj ekleri, okundu bilgisi, çöp kutusu
003_...                              → (yeni migration'lar buraya eklenir)
```

### Çevrimdışı, arama ve toplantı notları

- **Arama** istemci tarafında çalışır (ekrandaki veriler üzerinde, sunucuya istek
  atmaz); belge sonuçları izin kurallarına göre süzülür.
- **Çevrimdışı kuyruk** IndexedDB'de tutulur (`src/lib/offline-queue.ts`);
  çevrimiçi olunca otomatik boşaltılır, üstteki bant durumu gösterir.
- **TURN**: simetrik NAT arkasındaki istemciler için
  `NEXT_PUBLIC_TURN_URL`, `NEXT_PUBLIC_TURN_USERNAME`, `NEXT_PUBLIC_TURN_CREDENTIAL`
  ortam değişkenlerini tanımlayın (ör. kendi coturn sunucunuz).

Migration'lar idempotenttir; tekrar çalıştırmak zarar vermez.

## Kurulum (geliştirme)

```bash
cp .env.example .env.local   # Supabase URL + publishable anahtarınızı girin
npm install
npm run dev
```

`.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://PROJE_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
```

Veritabanı şeması: [`supabase/schema.sql`](supabase/schema.sql) (Supabase SQL
Editor’de bir kez çalıştırın). Varsayılan roller, demo ekip üyeleri ve örnek
belgeler bu dosyayla gelir.

## İlk kullanım

1. **Odayı açın:** Siteye ilk giren kişi adını yazıp **odayı açar** ve otomatik
   **Yönetici** olur. E-posta/şifre istenmez (demo ekip hazır gelir).
2. **Katılım kodu üretin:** “Davet kodu” → kodu veya köprüyü ekiple paylaşın.
3. **Kodla girsinler:** Ekip üyesi girişte **kodu + adını** yazar; cihazında
   oturum açık tutulur.
4. **Proje oluşturun:** Projeler → “Yeni proje”; tüm dosyalar projede toplanır,
   her dosyada kimin yüklediği yazar.
5. **Rol verin / belge kilitleyin:** Yönetim → Üyeler → rol; Belgeler →
   “Erişim” → rol seçin. Kilitli belgenin içeriği yalnızca yetkili rollerde
   açılır.

### Microsoft Office / AutoCAD bağlama (OneDrive)

Word, Excel, PowerPoint ve AutoCAD (`.dwg`/`.dxf`) dosyaları OneDrive’dan
seçilip bir projeye aktarılır (OAuth 2.0 PKCE, yalnızca `Files.Read` + `offline_access`).

1. [Azure portal](https://portal.azure.com/) → **Entra ID → Uygulamaları kaydet → Yeni kayıt**
   - Hesap türü: **“Bu organizasyon dizinleri ve diğer Microsoft hesapları”**
2. **Yönlendirme URI’leri** → platform **SPA**:
   - `https://ortak-alan.vercel.app/app/connections/callback`
   - (yerel) `http://localhost:3000/app/connections/callback`
3. **API izinleri → Microsoft Graph → Delege edilmiş**: `Files.Read`, `offline_access`
4. **Application (client) ID** değerini ortama verin:
   - Vercel: *Settings → Environment Variables* → `NEXT_PUBLIC_MS_CLIENT_ID` → redeploy
   - Yerel: `.env.local`

Aynı adımlar uygulamadaki **Bağlantılar** sayfasında da görsel olarak yer alır.
Client ID girilmediği durumda sayfa kurulum rehberini gösterir.
AutoCAD dosyaları görünürse OneDrive’a kaydedilmiş olmalıdır (AutoCAD →
Farklı Kaydet → OneDrive).

### Mobil kurulum

- **iPhone/iPad:** Safari → Paylaş → **Ana Ekrana Ekle**
- **Android:** Chrome → ⋮ → **Ana ekrana ekle**

## Dağıtım (Vercel)

1. Repoyu Vercel’e bağlayın (framework: **Next.js**).
2. Ortam değişkenlerini ekleyin: `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Supabase → Authentication → URL Configuration: **Site URL**’yi Vercel
   adresiniz yapın (ör. `https://ortak-alan.vercel.app`).
4. Deploy edin. Aynı adresi Supabase **Redirect URLs** listesine ekleyin.

## Güvenlik notu

- Tüm tablolarda **RLS** açık; politikalar `supabase/schema.sql` içinde.
- Belge metin/dosya içeriği ayrı `document_bodies` tablosundadır; kilitli
  belgenin içeriği sunucuda yetkisiz üyeye **hiç dönmez**.
- Storage nesneleri de rol kontrolüne bağlıdır (`can_view_document`).
- İlk kayıt dışındaki tüm kayıtlar **davet kodu** ister.

## Komutlar

```bash
npm run dev      # geliştirme sunucusu
npm run build    # üretim derlemesi
npm run start    # üretim sunucusu
node scripts/gen-icons.mjs   # PWA ikonlarını yeniden üret
```
