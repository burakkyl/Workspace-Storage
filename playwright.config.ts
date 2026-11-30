import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke testleri — canlı Supabase'e yazma yapmaz, yalnızca arayüzün açıldığını,
 * güvenlik başlıklarının ve PWA varlıklarının yerinde olduğunu doğrular.
 * `npm run test:e2e` (sunucu yoksa `webServer` kendi derleyip başlatır).
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  fullyParallel: true,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3100',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run build && npx next start -p 3100',
        url: 'http://127.0.0.1:3100',
        reuseExistingServer: !process.env.CI,
        timeout: 240_000,
      },
});
