/**
 * Entegrasyon kimlik bilgileri (token'lar) — yalnız bu cihazın
 * tarayıcısında saklanır (localStorage); sunucuya/veritabanına gönderilmez.
 */

export type Creds = Record<string, string>;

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
