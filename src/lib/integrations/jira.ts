/** Jira & Confluence Cloud — Atlassian API token (hesap → güvenlik → API tokenları). */

export type JiraCreds = { site: string; email: string; token: string };

export type JiraIssue = {
  id: string;
  key: string;
  fields: {
    summary: string;
    status?: { name: string };
    priority?: { name: string };
    issuetype?: { name: string };
  };
};

export type JiraTransition = { id: string; name: string };

export type ConfPage = {
  id: string;
  title: string;
  _links?: { webui?: string };
};

function base(creds: JiraCreds): string {
  const site = creds.site.trim().replace(/\/$/, '');
  return site.startsWith('http') ? site : `https://${site}.atlassian.net`;
}

function auth(creds: JiraCreds): string {
  const raw = `${creds.email.trim()}:${creds.token.trim()}`;
  return `Basic ${btoa(raw)}`;
}

async function jfetch<T>(url: string, creds: JiraCreds, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      Authorization: auth(creds),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let msg = `Jira hatası (${res.status})`;
    try {
      const body = (await res.json()) as { errorMessages?: string[]; message?: string };
      if (body.errorMessages?.length) msg = body.errorMessages.join(' ');
      else if (body.message) msg = body.message;
    } catch {
      /* yoksay */
    }
    if (res.status === 401) msg = 'E-posta/token geçersiz — Atlassian API tokenını kontrol et.';
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export function jiraMe(creds: JiraCreds): Promise<{ displayName: string; emailAddress?: string }> {
  return jfetch(`${base(creds)}/rest/api/3/myself`, creds);
}

export async function jiraIssues(creds: JiraCreds): Promise<JiraIssue[]> {
  const jql = 'assignee = currentUser() ORDER BY updated DESC';
  // yeni uç nokta; çalışmayan siteler için klasik arama uç noktasına düş
  try {
    const res = await jfetch<{ issues?: JiraIssue[] }>(
      `${base(creds)}/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&maxResults=20&fields=summary,status,priority,issuetype`,
      creds,
    );
    if (res.issues) return res.issues;
    throw new Error('boş');
  } catch (e) {
    if (e instanceof Error && e.message.includes('404')) {
      const res = await jfetch<{ issues?: JiraIssue[] }>(
        `${base(creds)}/rest/api/3/search?jql=${encodeURIComponent(jql)}&maxResults=20&fields=summary,status,priority,issuetype`,
        creds,
      );
      return res.issues ?? [];
    }
    throw e;
  }
}

export function jiraTransitions(creds: JiraCreds, key: string): Promise<{ transitions: JiraTransition[] }> {
  return jfetch(`${base(creds)}/rest/api/3/issue/${key}/transitions`, creds);
}

export function jiraTransition(
  creds: JiraCreds,
  key: string,
  transitionId: string,
): Promise<unknown> {
  return jfetch(`${base(creds)}/rest/api/3/issue/${key}/transitions`, creds, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transition: { id: transitionId } }),
  });
}

export function jiraCreateIssue(
  creds: JiraCreds,
  projectKey: string,
  summary: string,
): Promise<{ key: string }> {
  return jfetch(`${base(creds)}/rest/api/3/issue`, creds, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        project: { key: projectKey.trim().toUpperCase() },
        summary,
        issuetype: { name: 'Task' },
      },
    }),
  });
}

/** Confluence Cloud — son düzenlenen sayfalar */
export async function confPages(creds: JiraCreds): Promise<ConfPage[]> {
  const res = await jfetch<{ results?: ConfPage[] }>(
    `${base(creds)}/wiki/rest/api/content/search?cql=type%3Dpage%20order%20by%20lastmodified&limit=10`,
    creds,
  );
  return res.results ?? [];
}
