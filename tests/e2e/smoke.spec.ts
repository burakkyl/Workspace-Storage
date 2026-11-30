import { expect, test } from '@playwright/test';

/**
 * Smoke testleri: uygulama açılıyor mu, güvenlik başlıkları geliyor mu,
 * PWA varlıkları erişilebilir mi, girişsiz erişim doğru yere yönleniyor mu.
 * Supabase'e kayıt OLUŞTURMAZ (canlı veri gerekmez).
 */

test.describe('landing', () => {
  test('ana sayfa açılır ve başlık görünür', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Ortak Alan/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/ortak/i);
  });

  test('girişsiz uygulama sayfası ana sayfaya döner', async ({ page }) => {
    await page.goto('/app/documents');
    await page.waitForURL((url) => !url.pathname.startsWith('/app'), { timeout: 25_000 });
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('şifre sıfırlama sayfası formu gösterir', async ({ page }) => {
    await page.goto('/sifre-sifirla');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/şifre/i);
    await expect(page.getByRole('button', { name: /bağlantısı gönder/i })).toBeVisible();
  });
});

test.describe('güvenlik başlıkları', () => {
  test('CSP, frame, referrer ve nosniff başlıkları gönderilir', async ({ request }) => {
    const res = await request.get('/');
    const headers = res.headers();
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-powered-by']).toBeUndefined();
  });
});

test.describe('PWA', () => {
  test('manifest ve ikonlar erişilebilir', async ({ request }) => {
    const manifest = await request.get('/manifest.webmanifest');
    expect(manifest.ok()).toBeTruthy();
    const body = await manifest.json();
    expect(body.name).toContain('Ortak Alan');

    const icon = await request.get('/icons/icon-192.png');
    expect(icon.ok()).toBeTruthy();
    expect(icon.headers()['content-type']).toContain('image/png');
  });
});
