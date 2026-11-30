/**
 * Entegrasyon kimlik bilgileri (token'lar) — yalnız bu cihazın
 * tarayıcısında saklanır (localStorage); sunucuya/veritabanına gönderilmez.
 */

export type Creds = Record<string, string>;

/**
 * Kayıtlı kimlik bilgisini beklenen şekle daraltır.
 *
 * localStorage'dan gelen değer `Record<string, string>` olduğu için, her
 * entegrasyonun kendi tipini `as unknown as XCreds` ile zorlamak yerine tek
 * bir doğrulama noktası kullanılır: eksik/boş alan varsa `null` döner ve
 * arayüz "bağlı değil" durumuna düşer (çalışma zamanı çökmesi olmaz).
 */
export function credsAs<T extends Record<string, string>>(
  creds: Creds | null,
  requiredKeys: readonly (keyof T & string)[],
): T | null {
  if (!creds) return null;
  for (const key of requiredKeys) {
    const value = creds[key];
    if (typeof value !== 'string' || !value.trim()) return null;
  }
  return creds as T;
}

const KEY = 'ortak-alan-integrations';

function readAll(): Record<string, Creds> {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Creds>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getInt(id: string): Creds | null {
  const v = readAll()[id];
  if (!v) return null;
  return Object.values(v).every((x) => String(x ?? '').trim()) ? v : null;
}

export function setInt(id: string, creds: Creds): void {
  const all = readAll();
  all[id] = creds;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* kota dolu — yoksay */
  }
}

export function delInt(id: string): void {
  const all = readAll();
  delete all[id];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* yoksay */
  }
}
