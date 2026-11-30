/** Linear — kişisel API anahtarı (linear.app → Settings → API → Personal API keys). */

export type LinearCreds = { key: string };

export type LinearIssue = {
  identifier: string;
  title: string;
  url: string;
  state?: { name: string };
  priority?: number;
};

export type LinearTeam = { id: string; name: string };

async function gql<T>(creds: LinearCreds, query: string, variables?: Record<string, unknown>): Promise<T> {
  const res = await fetch('https://api.linear.app/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: creds.key.trim(),
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error('Linear anahtarı geçersiz.');
    throw new Error(`Linear hatası (${res.status})`);
  }
  const body = (await res.json()) as { data?: T; errors?: Array<{ message?: string }> };
  if (body.errors?.length) throw new Error(body.errors[0].message);
  if (!body.data) throw new Error('Linear yanıt vermedi.');
  return body.data;
}

export function linearMe(creds: LinearCreds): Promise<{ viewer: { name: string; email?: string } }> {
  return gql(creds, 'query { viewer { name email } }');
}

export async function linearIssues(creds: LinearCreds): Promise<LinearIssue[]> {
  const data = await gql<{ issues: { nodes: LinearIssue[] } }>(
    creds,
    'query { issues(first: 20) { nodes { identifier title url state { name } priority } } }',
  );
  return data.issues?.nodes ?? [];
}

export async function linearTeams(creds: LinearCreds): Promise<LinearTeam[]> {
  const data = await gql<{ teams: { nodes: LinearTeam[] } }>(
    creds,
    'query { teams { nodes { id name } } }',
  );
  return data.teams?.nodes ?? [];
}

export async function linearCreateIssue(
  creds: LinearCreds,
  teamId: string,
  title: string,
): Promise<{ identifier: string; url: string }> {
  const data = await gql<{
    issueCreate: { success: boolean; issue: { identifier: string; url: string } };
  }>(
    creds,
    `mutation IssueCreate($teamId: String!, $title: String!) {
      issueCreate(input: { teamId: $teamId, title: $title }) {
        success
        issue { identifier url }
      }
    }`,
    { teamId, title },
  );
  if (!data.issueCreate?.success) throw new Error('Issue oluşturulamadı.');
  return data.issueCreate.issue;
}
