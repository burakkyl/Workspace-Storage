/** Notion API — "Internal integration token" ile (notion.so/my-integrations → New integration). */

const API = 'https://api.notion.com/v1';
const VERSION = '2022-06-28';

export type NtPage = {
  id: string;
  url: string;
  last_edited_time: string;
  icon?: { type: string; emoji?: string } | null;
  object: 'page' | 'database';
  properties?: Record<string, unknown>;
};

export type NtBlock = {
  type: string;
  [k: string]: unknown;
};

function headers(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token.trim()}`,
    'Notion-Version': VERSION,
    'Content-Type': 'application/json',
  };
}

async function nt<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: headers(token),
  });
  if (!res.ok) {
    let msg = `Notion hatası (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string };
      if (body.message) msg = body.message;
    } catch {
      /* yoksay */
    }
    if (res.status === 401) msg = 'Token geçersiz — entegrasyonu Notion\'da kontrol et.';
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

/** Sayfa/başlık çıkarma (özellik anahtarı farketmez) */
export function ntTitle(page: NtPage): string {
  const props = page.properties ?? {};
  for (const value of Object.values(props)) {
    const p = value as { type?: string; title?: Array<{ plain_text?: string }> };
    if (p?.type === 'title' && Array.isArray(p.title)) {
      const t = p.title.map((x) => x.plain_text ?? '').join('');
      if (t) return t;
    }
  }
  return page.object === 'database' ? 'Veritabanı' : 'Başlıksız sayfa';
}

export async function ntSearch(token: string): Promise<NtPage[]> {
  const res = await nt<{ results: NtPage[] }>('/search', token, {
    method: 'POST',
    body: JSON.stringify({
      query: '',
      page_size: 24,
      sort: { direction: 'descending', timestamp: 'last_edited_time' },
    }),
  });
  return res.results ?? [];
}

export async function ntBlocks(token: string, pageId: string): Promise<string[]> {
  const res = await nt<{
    results: Array<{
      type: string;
      [k: string]: unknown;
    }>;
  }>(`/blocks/${pageId}/children?page_size=40`, token);
  const lines: string[] = [];
  for (const b of res.results ?? []) {
    const content = b[b.type] as
      | { rich_text?: Array<{ plain_text?: string }> }
      | undefined;
    const text = content?.rich_text?.map((r) => r.plain_text ?? '').join('') ?? '';
    if (text) lines.push(text);
  }
  return lines;
}

export async function ntCreatePage(
  token: string,
  databaseId: string,
  title: string,
): Promise<{ id: string; url: string }> {
  const id = databaseId.trim().replace(/-/g, '');
  return nt<{ id: string; url: string }>('/pages', token, {
    method: 'POST',
    body: JSON.stringify({
      parent: { database_id: id },
      properties: {
        title: { title: [{ text: { content: title } }] },
      },
    }),
  });
}
