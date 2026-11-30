/** GitHub REST API — Personal Access Token ile (classic veya fine-grained, repo okuma+yazma). */

const API = 'https://api.github.com';

export type GhRepo = {
  id: number;
  full_name: string;
  description: string | null;
  private: boolean;
  stargazers_count: number;
  html_url: string;
  updated_at: string;
};

export type GhIssue = {
  id: number;
  number: number;
  title: string;
  html_url: string;
  state: string;
  created_at: string;
  pull_request?: unknown;
};

export type GhMe = { login: string; name: string | null; avatar_url: string };

async function gh<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token.trim()}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let msg = `GitHub hatası (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string };
      if (body.message) msg = body.message;
    } catch {
      /* yoksay */
    }
    if (res.status === 401) msg = 'Token geçersiz veya süresi dolmuş.';
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export function ghTest(token: string): Promise<GhMe> {
  return gh<GhMe>('/user', token);
}

export { ghTest as ghMe };

export function ghRepos(token: string): Promise<GhRepo[]> {
  return gh<GhRepo[]>(
    '/user/repos?sort=updated&per_page=30&affiliation=owner,collaborator,organization_member',
    token,
  );
}

/** Bir depodaki açık issue'lar (PR'lar hariç) */
export async function ghIssues(token: string, repo: string): Promise<GhIssue[]> {
  const list = await gh<GhIssue[]>(
    `/repos/${repo}/issues?state=open&per_page=20`,
    token,
  );
  return list.filter((i) => !i.pull_request);
}

export async function ghCreateIssue(
  token: string,
  repo: string,
  title: string,
  body = '',
): Promise<GhIssue> {
  return gh<GhIssue>(`/repos/${repo}/issues`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, body }),
  });
}
