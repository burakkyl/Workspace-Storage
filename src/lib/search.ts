import type { DocMeta, Message, Profile, Project, Task } from '@/lib/types';

export type SearchKind = 'proje' | 'belge' | 'görev' | 'kişi' | 'mesaj';

export type SearchHit = {
  id: string;
  kind: SearchKind;
  title: string;
  sub: string;
  href: string;
  /** Eşleşme puanı — büyük olan önce gelir. */
  score: number;
};

export type SearchSources = {
  projects: Project[];
  documents: DocMeta[];
  tasks: Task[];
  profiles: Profile[];
  messages: Message[];
  /** Mesaj göndereni adıyla göstermek için */
  nameOf: (profileId: string) => string;
  /** Mesaj başlığı: alıcı adı ya da "Genel" */
  messageTarget: (m: Message) => string;
  meId: string;
};

/** Türkçe duyarlı küçük harfe çevirme (İ/ı/ş/ğ/ç/ö/ü). */
export function fold(value: string): string {
  return value.toLocaleLowerCase('tr-TR').normalize('NFC');
}

/**
 * Puanlama: başlıkta baştan eşleşme > başlıkta geçme > alt metinde geçme.
 * Dönen puan 0 ise eşleşme yoktur.
 */
export function scoreMatch(query: string, title: string, sub = ''): number {
  const q = fold(query.trim());
  if (!q) return 0;
  const t = fold(title);
  const s = fold(sub);
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.includes(q)) return 60;
  if (s.includes(q)) return 30;
  return 0;
}

/**
 * Yerel (istemci) arama: ekrandaki veriler üzerinde çalışır, sunucuya istek atmaz.
 * Sonuçlar türe göre dengelenir, böylece tek tür listeyi doldurmaz.
 */
export function searchWorkspace(
  query: string,
  src: SearchSources,
  limit = 20,
): SearchHit[] {
  const q = query.trim();
  if (q.length < 2) return [];

  const hits: SearchHit[] = [];

  for (const p of src.projects) {
    const score = scoreMatch(q, p.name, p.description);
    if (score)
      hits.push({
        id: p.id,
        kind: 'proje',
        title: p.name,
        sub: p.description || 'Proje',
        href: `/app/p/${p.id}`,
        score,
      });
  }

  for (const d of src.documents) {
    const score = scoreMatch(q, d.name, d.kind === 'note' ? 'not' : d.mime);
    if (score)
      hits.push({
        id: d.id,
        kind: 'belge',
        title: d.name,
        sub: d.kind === 'note' ? 'Not' : 'Dosya',
        href: `/app/documents?doc=${d.id}`,
        score,
      });
  }

  for (const t of src.tasks) {
    const score = scoreMatch(q, t.title, t.description);
    if (score)
      hits.push({
        id: t.id,
        kind: 'görev',
        title: t.title,
        sub: `${t.status === 'done' ? 'Tamamlandı' : t.status === 'doing' ? 'Devam ediyor' : 'Bekliyor'} · ${src.nameOf(t.assignee_id)}`,
        href: `/app/tasks?task=${t.id}`,
        score,
      });
  }

  for (const p of src.profiles) {
    if (p.id === src.meId) continue;
    const score = scoreMatch(q, p.full_name, p.title);
    if (score)
      hits.push({
        id: p.id,
        kind: 'kişi',
        title: p.full_name,
        sub: p.title || 'Ekip üyesi',
        href: `/app/m/${p.id}`,
        score,
      });
  }

  for (const m of src.messages) {
    const score = scoreMatch(q, '', m.body);
    if (score)
      hits.push({
        id: m.id,
        kind: 'mesaj',
        title: m.body.slice(0, 80),
        sub: `${src.nameOf(m.sender_id)} → ${src.messageTarget(m)}`,
        href: '/app/messages',
        score,
      });
  }

  hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'tr'));
  return hits.slice(0, limit);
}
