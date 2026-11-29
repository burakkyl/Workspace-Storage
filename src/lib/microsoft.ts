/**
 * Microsoft Graph (OneDrive / Office) bağlantısı — OAuth 2.0 PKCE (SPA, gizli anahtar yok).
 * Gerekli tek yapılandırma: NEXT_PUBLIC_MS_CLIENT_ID (Azure uygulama kaydı).
 * Kapsam: Files.Read (dosya seçimi için okuma) + offline_access (yenileme).
 */

const CLIENT_ID = process.env.NEXT_PUBLIC_MS_CLIENT_ID ?? '';
const SCOPES = 'Files.Read offline_access';
const AUTHORIZE_URL =
  'https://login.microsoftonline.com/common/oauth2/v2.0/authorize';
const TOKEN_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/token';
const GRAPH = 'https://graph.microsoft.com/v1.0';

const TOKEN_KEY = 'ortak-alan-ms';
const OAUTH_KEY = 'ortak-alan-ms-oauth';

export type MsTokens = {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
};

export type MsDriveItem = {
  id: string;
  name: string;
  size?: number;
  lastModifiedDateTime?: string;
  file?: { mimeType?: string };
  folder?: { childCount?: number };
  '@microsoft.graph.downloadUrl'?: string;
};

export class MsError extends Error {}

export function msConfigured(): boolean {
  return Boolean(CLIENT_ID);
}

function redirectUri(): string {
  return `${window.location.origin}/app/connections/callback`;
}

function randomUrlSafe(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return btoa(String.fromCharCode(...arr))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function sha256UrlSafe(input: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(input),
  );
  const bytes = new Uint8Array(digest);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function readTokens(): MsTokens | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as MsTokens;
  } catch {
    return null;
  }
}

function saveTokens(json: {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
}) {
  const prev = readTokens();
  const tokens: MsTokens = {
    access_token: json.access_token,
    refresh_token: json.refresh_token ?? prev?.refresh_token,
    expires_at: Date.now() + (json.expires_in ?? 3600) * 1000,
  };
  localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
}

export function msConnected(): boolean {
  return Boolean(readTokens()?.access_token);
}

export function msDisconnect() {
  localStorage.removeItem(TOKEN_KEY);
}

/** Giriş sayfasına yönlendirir (state + PKCE challenge). */
export async function msStartLogin(): Promise<void> {
  const verifier = randomUrlSafe(64);
  const challenge = await sha256UrlSafe(verifier);
  const state = randomUrlSafe(16);
  sessionStorage.setItem(
    OAUTH_KEY,
    JSON.stringify({ verifier, state, ts: Date.now() }),
  );
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    redirect_uri: redirectUri(),
    scope: SCOPES,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  window.location.href = `${AUTHORIZE_URL}?${params.toString()}`;
}

/** Callback sayfasından çağrılır: kodu jetona çevirir. */
export async function msHandleCallback(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const params = new URLSearchParams(window.location.search);
  const oauthError = params.get('error');
  if (oauthError) {
    return {
      ok: false,
      error:
        params.get('error_description') || oauthError === 'access_denied'
          ? 'Microsoft girişi iptal edildi.'
          : oauthError,
    };
  }
  const code = params.get('code');
  const state = params.get('state');
  let saved: { verifier: string; state: string } | null = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(OAUTH_KEY) || 'null');
  } catch {
    saved = null;
  }
  if (!code || !saved || saved.state !== state) {
    return { ok: false, error: 'Doğrulama başarısız. Lütfen tekrar deneyin.' };
  }
  const body = new URLSearchParams({
    client_id: CLIENT_ID,
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri(),
    code_verifier: saved.verifier,
    scope: SCOPES,
  });
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    error_description?: string;
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  sessionStorage.removeItem(OAUTH_KEY);
  if (!res.ok || !json.access_token) {
    return {
      ok: false,
      error:
        json.error_description ||
        json.error ||
        'Microsoft ile bağlantı kurulamadı.',
    };
  }
  saveTokens({
    access_token: json.access_token,
    refresh_token: json.refresh_token,
    expires_in: json.expires_in,
  });
  return { ok: true };
}

async function msRefresh(): Promise<boolean> {
  const tokens = readTokens();
  if (!tokens?.refresh_token) return false;
  const body = new URLSearchParams({
    client_id: CLIENT_ID,
    grant_type: 'refresh_token',
    refresh_token: tokens.refresh_token,
    scope: SCOPES,
  });
  try {
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!res.ok || !json.access_token) return false;
    saveTokens({
      access_token: json.access_token,
      refresh_token: json.refresh_token,
      expires_in: json.expires_in,
    });
    return true;
  } catch {
    return false;
  }
}

async function graphFetch(path: string, init?: RequestInit): Promise<Response> {
  let tokens = readTokens();
  if (!tokens) throw new MsError('Microsoft bağlantısı yok.');
  if (tokens.expires_at - Date.now() < 60_000) {
    await msRefresh();
    tokens = readTokens();
    if (!tokens) throw new MsError('Oturum süresi doldu. Tekrar bağlanın.');
  }
  const doFetch = () =>
    fetch(`${GRAPH}${path}`, {
      ...init,
      headers: {
        ...(init?.headers || {}),
        Authorization: `Bearer ${readTokens()!.access_token}`,
      },
    });
  let res = await doFetch();
  if (res.status === 401) {
    if (await msRefresh()) res = await doFetch();
    else throw new MsError('Oturum süresi doldu. Tekrar bağlanın.');
  }
  return res;
}

async function graphJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await graphFetch(path, init);
  if (!res.ok) {
    let message = `Microsoft hatası (${res.status})`;
    try {
      const body = (await res.json()) as {
        error?: { message?: string };
      };
      if (body?.error?.message) message = body.error.message;
    } catch {
      /* yoksay */
    }
    throw new MsError(message);
  }
  return (await res.json()) as T;
}

export async function msMe(): Promise<{ displayName: string }> {
  return graphJson<{ displayName: string }>('/me?$select=displayName');
}

export async function msChildren(
  itemId?: string,
): Promise<{ value: MsDriveItem[] }> {
  const id = itemId ?? 'root';
  return graphJson<{ value: MsDriveItem[] }>(
    `/me/drive/items/${encodeURIComponent(id)}/children`,
  );
}

export async function msSearch(q: string): Promise<{ value: MsDriveItem[] }> {
  const term = q.replace(/'/g, "''");
  return graphJson<{ value: MsDriveItem[] }>(
    `/me/drive/root/search(q='${encodeURIComponent(term)}')`,
  );
}

export async function msItem(id: string): Promise<MsDriveItem> {
  return graphJson<MsDriveItem>(`/me/drive/items/${encodeURIComponent(id)}`);
}

/** OneDrive dosyasını tarayıcıya indirip yerel File nesnesine çevirir. */
export async function msDownload(item: MsDriveItem): Promise<File> {
  let url = item['@microsoft.graph.downloadUrl'];
  if (!url) {
    const full = await msItem(item.id);
    url = full['@microsoft.graph.downloadUrl'];
  }
  if (!url) throw new MsError(`İndirme adresi alınamadı: ${item.name}`);
  const res = await fetch(url);
  if (!res.ok) throw new MsError(`Dosya indirilemedi: ${item.name}`);
  const blob = await res.blob();
  return new File([blob], item.name, {
    type: item.file?.mimeType || 'application/octet-stream',
  });
}

/** OneDrive'da aranacak/aktarılacak dosya uzantıları (Office + AutoCAD + PDF). */
export const OFFICE_CAD_EXTS = new Set([
  'doc', 'docx', 'docm', 'dotx', 'dot',
  'xls', 'xlsx', 'xlsm', 'xlsb', 'csv',
  'ppt', 'pptx', 'pptm', 'potx', 'ppsx',
  'pdf',
  'dwg', 'dxf', 'dwf',
]);

export function extOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(i + 1).toLowerCase() : '';
}

export function isOfficeCad(name: string): boolean {
  return OFFICE_CAD_EXTS.has(extOf(name));
}

/** Uzantı rozeti: Word mavisi, Excel yeşili, PowerPoint turuncu, AutoCAD moru… */
export function extBadge(name: string): { label: string; fg: string; bg: string } {
  const ext = extOf(name);
  const map: Record<string, { label: string; fg: string; bg: string }> = {
    doc:  { label: 'DOC',  fg: '#2b579a', bg: '#e8eef9' },
    docx: { label: 'DOCX', fg: '#2b579a', bg: '#e8eef9' },
    docm: { label: 'DOCM', fg: '#2b579a', bg: '#e8eef9' },
    dotx: { label: 'DOTX', fg: '#2b579a', bg: '#e8eef9' },
    dot:  { label: 'DOT',  fg: '#2b579a', bg: '#e8eef9' },
    xls:  { label: 'XLS',  fg: '#217346', bg: '#e6f4ec' },
    xlsx: { label: 'XLSX', fg: '#217346', bg: '#e6f4ec' },
    xlsm: { label: 'XLSM', fg: '#217346', bg: '#e6f4ec' },
    xlsb: { label: 'XLSB', fg: '#217346', bg: '#e6f4ec' },
    csv:  { label: 'CSV',  fg: '#217346', bg: '#e6f4ec' },
    ppt:  { label: 'PPT',  fg: '#d24726', bg: '#fdeee9' },
    pptx: { label: 'PPTX', fg: '#d24726', bg: '#fdeee9' },
    pptm: { label: 'PPTM', fg: '#d24726', bg: '#fdeee9' },
    potx: { label: 'POTX', fg: '#d24726', bg: '#fdeee9' },
    ppsx: { label: 'PPSX', fg: '#d24726', bg: '#fdeee9' },
    pdf:  { label: 'PDF',  fg: '#dc2626', bg: '#fdecec' },
    dwg:  { label: 'DWG',  fg: '#7c3aed', bg: '#f1ecfe' },
    dxf:  { label: 'DXF',  fg: '#7c3aed', bg: '#f1ecfe' },
    dwf:  { label: 'DWF',  fg: '#7c3aed', bg: '#f1ecfe' },
  };
  return (
    map[ext] || {
      label: ext ? ext.toUpperCase() : 'DOSYA',
      fg: '#475569',
      bg: '#f1f5f9',
    }
  );
}
