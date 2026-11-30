/**
 * Google (Takvim · Drive · Slaytlar) — Google Identity Services token akışı.
 * Gerekli tek yapılandırma: NEXT_PUBLIC_GOOGLE_CLIENT_ID (Google Cloud OAuth istemcisi).
 */

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';
const TOKEN_KEY = 'ortak-alan-google';
const SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/presentations.readonly',
  'https://www.googleapis.com/auth/gmail.readonly',
].join(' ');

type GToken = { access_token: string; expires_at: number };

type TokenClient = { requestAccessToken: (opts?: { prompt?: string }) => void };
type GsiWindow = {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (cfg: {
          client_id: string;
          scope: string;
          callback: (resp: { access_token?: string; error?: string; expires_in?: number }) => void;
        }) => TokenClient;
      };
    };
  };
};

export function gConfigured(): boolean {
  return Boolean(CLIENT_ID);
}

function readToken(): GToken | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const t = JSON.parse(raw) as GToken;
    return t?.access_token ? t : null;
  } catch {
    return null;
  }
}

export function gConnected(): boolean {
  const t = readToken();
  return Boolean(t && t.expires_at > Date.now() + 60_000);
}

export function gDisconnect(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* yoksay */
  }
}

function loadGis(): Promise<void> {
  const w = window as unknown as GsiWindow;
  if (w.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Google scripti yüklenemedi.')));
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Google scripti yüklenemedi.'));
    document.head.appendChild(s);
  });
}

/** Google ile giriş (token tarayıcıda saklanır) */
export async function gStartLogin(): Promise<void> {
  if (!CLIENT_ID) throw new Error('NEXT_PUBLIC_GOOGLE_CLIENT_ID yapılandırılmamış.');
  await loadGis();
  const w = window as unknown as GsiWindow;
  const oauth2 = w.google?.accounts?.oauth2;
  if (!oauth2) throw new Error('Google giriş servisi yüklenemedi.');
  await new Promise<void>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPES,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error ?? 'Google izni alınamadı.'));
          return;
        }
        const token: GToken = {
          access_token: resp.access_token,
          expires_at: Date.now() + (resp.expires_in ?? 3600) * 1000,
        };
        try {
          localStorage.setItem(TOKEN_KEY, JSON.stringify(token));
        } catch {
          /* yoksay */
        }
        resolve();
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

async function gfetch<T>(path: string): Promise<T> {
  const t = readToken();
  if (!t || t.expires_at < Date.now()) {
    gDisconnect();
    throw new Error('Google oturumu doldu — yeniden bağlan.');
  }
  const res = await fetch(`https://www.googleapis.com${path}`, {
    headers: { Authorization: `Bearer ${t.access_token}` },
  });
  if (!res.ok) {
    if (res.status === 401) {
      gDisconnect();
      throw new Error('Google izni geçersiz — yeniden bağlan.');
    }
    throw new Error(`Google hatası (${res.status})`);
  }
  return (await res.json()) as T;
}

export type GCalendarEvent = {
  id: string;
  summary?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
};

export async function gUpcomingEvents(): Promise<GCalendarEvent[]> {
  const now = new Date().toISOString();
  const res = await gfetch<{ items?: GCalendarEvent[] }>(
    `/calendar/v3/calendars/primary/events?maxResults=12&singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(now)}&timeMax=${encodeURIComponent(
      new Date(Date.now() + 14 * 864e5).toISOString(),
    )}`,
  );
  return res.items ?? [];
}

export type GDriveFile = {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
};

export async function gSlides(): Promise<GDriveFile[]> {
  const q = encodeURIComponent(
    "mimeType='application/vnd.google-apps.presentation' and trashed=false",
  );
  const res = await gfetch<{ files?: GDriveFile[] }>(
    `/drive/v3/files?q=${q}&pageSize=12&fields=files(id,name,modifiedTime,webViewLink)&orderBy=modifiedTime desc`,
  );
  return res.files ?? [];
}

export type GMailLine = {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
};

/** Gelen kutusundaki son iletiler (Gmail yalnızca okuma izniyle) */
export async function gInbox(limit = 8): Promise<GMailLine[]> {
  const list = await gfetch<{ ids?: string[] }>(
    `/gmail/v1/users/me/messages?maxResults=${limit}&labelIds=INBOX`,
  );
  const ids = list.ids ?? [];
  const msgs = await Promise.all(
    ids.map((id) =>
      gfetch<{
        id: string;
        internalDate?: string;
        snippet?: string;
        payload?: { headers?: Array<{ name: string; value: string }> };
      }>(
        `/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
      ),
    ),
  );
  return msgs.map((m) => {
    const headers = m.payload?.headers ?? [];
    const pick = (n: string) =>
      headers.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value ?? '';
    return {
      id: m.id,
      from: pick('From'),
      subject: pick('Subject') || '(konu yok)',
      date: m.internalDate
        ? new Date(Number(m.internalDate)).toLocaleString('tr-TR')
        : '',
      snippet: m.snippet ?? '',
    };
  });
}

export async function gCalendarList(): Promise<Array<{ id: string; summary: string }>> {
  const res = await gfetch<{ items?: Array<{ id: string; summary: string }> }>(
    '/calendar/v3/users/me/calendarList?maxResults=10',
  );
  return res.items ?? [];
}
