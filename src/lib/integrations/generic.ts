/** Genel API bağlayıcı — e-fatura / muhasebe gibi API anahtarıyla çalışan servisler. */

export type GenericCreds = {
  name: string;
  baseUrl: string;
  apiKey: string;
  path: string;
};

export type GenericResult = {
  status: number;
  ok: boolean;
  body: string;
};

function joinUrl(base: string, path: string): string {
  const b = base.trim().replace(/\/$/, '');
  const p = path.trim();
  if (!p) return b;
  return `${b}${p.startsWith('/') ? '' : '/'}${p}`;
}

export async function genericTest(creds: GenericCreds): Promise<GenericResult> {
  const url = joinUrl(creds.baseUrl, creds.path || '/');
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${creds.apiKey.trim()}`,
      'X-Api-Key': creds.apiKey.trim(),
      'Api-Key': creds.apiKey.trim(),
      Accept: 'application/json',
    },
  });
  const text = (await res.text()).slice(0, 4000);
  return { status: res.status, ok: res.ok, body: text };
}
