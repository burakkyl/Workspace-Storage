/** Asana — Personal Access Token (App dizayn sayfası → PAT). */

export type AsanaCreds = { token: string };

type AsanaList<T> = { data: T[] };

export type AsanaProject = { gid: string; name: string };
export type AsanaTask = {
  gid: string;
  name: string;
  completed?: boolean;
  due_on?: string | null;
  permalink_url?: string;
};

function headers(creds: AsanaCreds): Record<string, string> {
  return { Authorization: `Bearer ${creds.token.trim()}` };
}

async function afetch<T>(url: string, creds: AsanaCreds, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { ...headers(creds), ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    let msg = `Asana hatası (${res.status})`;
    try {
      const body = (await res.json()) as { errors?: Array<{ message?: string }> };
      if (body.errors?.[0]?.message) msg = body.errors[0].message;
    } catch {
      /* yoksay */
    }
    if (res.status === 401) msg = 'Token geçersiz — Asana PAT\'ini kontrol et.';
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export function asanaMe(creds: AsanaCreds): Promise<{ name: string; email?: string }> {
  return afetch('https://app.asana.com/api/1.0/users/me?fields=name,email', creds);
}

export async function asanaProjects(creds: AsanaCreds): Promise<AsanaProject[]> {
  const ws = await afetch<AsanaList<{ gid: string }>>(
    'https://app.asana.com/api/1.0/workspaces?limit=3',
    creds,
  );
  const out: AsanaProject[] = [];
  for (const w of ws.data ?? []) {
    const res = await afetch<AsanaList<AsanaProject>>(
      `https://app.asana.com/api/1.0/projects?workspace=${w.gid}&limit=20&opt_fields=name`,
      creds,
    );
    out.push(...(res.data ?? []));
    if (out.length >= 20) break;
  }
  return out.slice(0, 20);
}

export function asanaTasks(creds: AsanaCreds, projectGid: string): Promise<AsanaTask[]> {
  return afetch<AsanaList<AsanaTask>>(
    `https://app.asana.com/api/1.0/tasks?project=${projectGid}&limit=20&opt_fields=name,completed,due_on,permalink_url`,
    creds,
  ).then((r) => r.data ?? []);
}

export function asanaCreateTask(
  creds: AsanaCreds,
  projectGid: string,
  name: string,
): Promise<{ gid: string }> {
  return afetch<{ data: { gid: string } }>(
    'https://app.asana.com/api/1.0/tasks',
    creds,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { name, projects: [projectGid] } }),
    },
  ).then((r) => r.data);
}
