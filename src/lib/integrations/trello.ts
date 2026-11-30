/** Trello — API Key + Token (trello.com/power/admin). */

export type TrelloCreds = { key: string; token: string };

export type TrelloBoard = {
  id: string;
  name: string;
  url: string;
  dateLastActivity?: string;
};

export type TrelloList = { id: string; name: string };

export type TrelloCard = {
  id: string;
  name: string;
  url: string;
  due?: string | null;
  shortUrl?: string;
};

function q(creds: TrelloCreds): string {
  return `key=${encodeURIComponent(creds.key.trim())}&token=${encodeURIComponent(creds.token.trim())}`;
}

async function tfetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let msg = `Trello hatası (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string };
      if (body.message) msg = body.message;
    } catch {
      /* yoksay */
    }
    if (res.status === 401) msg = 'Key/Token geçersiz — Trello admin sayfasından kontrol et.';
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export function trelloMe(creds: TrelloCreds): Promise<{ id: string; username: string; fullName?: string }> {
  return tfetch(`https://api.trello.com/1/members/me?fields=username,fullName&${q(creds)}`);
}

export function trelloBoards(creds: TrelloCreds): Promise<TrelloBoard[]> {
  return tfetch(
    `https://api.trello.com/1/members/me/boards?filter=open&fields=name,url,dateLastActivity&${q(creds)}`,
  );
}

export function trelloLists(creds: TrelloCreds, boardId: string): Promise<TrelloList[]> {
  return tfetch(`https://api.trello.com/1/boards/${boardId}/lists?filter=open&${q(creds)}`);
}

export function trelloCards(creds: TrelloCreds, listId: string): Promise<TrelloCard[]> {
  return tfetch(
    `https://api.trello.com/1/lists/${listId}/cards?fields=name,url,due,shortUrl&${q(creds)}`,
  );
}

export function trelloCreateCard(
  creds: TrelloCreds,
  listId: string,
  name: string,
): Promise<TrelloCard> {
  return tfetch(
    `https://api.trello.com/1/cards?idList=${encodeURIComponent(listId)}&name=${encodeURIComponent(name)}&${q(creds)}`,
    { method: 'POST' },
  );
}
