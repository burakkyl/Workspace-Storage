import { describe, expect, it } from 'vitest';
import { fold, scoreMatch, searchWorkspace } from '@/lib/search';
import type { DocMeta, Message, Profile, Project, Task } from '@/lib/types';

const project = (id: string, name: string, description = ''): Project => ({
  id,
  name,
  description,
  color: '#334155',
  created_by: null,
  created_at: '2026-01-01T00:00:00Z',
});

const doc = (id: string, name: string): DocMeta => ({
  id,
  name,
  kind: 'file',
  mime: 'application/pdf',
  size: 100,
  owner_id: 'u1',
  allowed_role_ids: [],
  project_id: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
});

const task = (id: string, title: string): Task => ({
  id,
  title,
  description: '',
  assignee_id: 'u2',
  created_by: 'u1',
  status: 'todo',
  priority: 'normal',
  due_date: null,
  created_at: '2026-01-01T00:00:00Z',
  completed_at: null,
});

const profile = (id: string, full_name: string, title = ''): Profile => ({
  id,
  full_name,
  title,
  avatar_color: '#334155',
  role_id: 'r1',
  is_demo: false,
  last_seen: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
});

const message = (id: string, body: string): Message => ({
  id,
  sender_id: 'u2',
  recipient_id: null,
  body,
  created_at: '2026-01-01T00:00:00Z',
});

const sources = {
  projects: [project('p1', 'Bahçelievler Okul Projesi', 'İlkokul tadilatı')],
  documents: [doc('d1', 'Statik Rapor.pdf')],
  tasks: [task('t1', 'Kolon donatı kontrolü')],
  profiles: [profile('u1', 'Burak Kaylı', 'Yönetici'), profile('u2', 'Ayşe Demir', 'Mimar')],
  messages: [message('m1', 'Yarın şantiyede buluşuyor muyuz?')],
  nameOf: (id: string) => (id === 'u2' ? 'Ayşe Demir' : 'Burak Kaylı'),
  messageTarget: () => 'Genel',
  meId: 'u1',
};

describe('fold', () => {
  it('Türkçe büyük/küçük harfleri doğru katlar', () => {
    expect(fold('İSTANBUL')).toBe('istanbul');
    expect(fold('Işık')).toBe('ışık');
  });
});

describe('scoreMatch', () => {
  it('baştan eşleşmeyi içeride geçmeye göre üstte tutar', () => {
    expect(scoreMatch('stat', 'Statik Rapor.pdf')).toBeGreaterThan(
      scoreMatch('rapor', 'Statik Rapor.pdf'),
    );
  });

  it('tam eşleşme en yüksek puanı alır', () => {
    expect(scoreMatch('Asana', 'asana')).toBe(100);
  });

  it('eşleşme yoksa 0 döner', () => {
    expect(scoreMatch('xyz', 'Statik Rapor.pdf')).toBe(0);
  });

  it('boş sorguda 0 döner', () => {
    expect(scoreMatch('   ', 'Herhangi')).toBe(0);
  });
});

describe('searchWorkspace', () => {
  it('2 karakterden kısa sorguda sonuç döndürmez', () => {
    expect(searchWorkspace('a', sources)).toEqual([]);
  });

  it('tüm türlerde bulur', () => {
    expect(searchWorkspace('okul', sources)[0].kind).toBe('proje');
    expect(searchWorkspace('statik', sources)[0].kind).toBe('belge');
    expect(searchWorkspace('donatı', sources)[0].kind).toBe('görev');
    expect(searchWorkspace('ayşe', sources)[0].kind).toBe('kişi');
    expect(searchWorkspace('şantiye', sources)[0].kind).toBe('mesaj');
  });

  it('kendini kişi sonuçlarında göstermez', () => {
    const hits = searchWorkspace('burak', sources);
    expect(hits.some((h) => h.kind === 'kişi')).toBe(false);
  });

  it('sonuçları limitle sınırlar', () => {
    expect(searchWorkspace('e', sources, 2).length).toBeLessThanOrEqual(2);
  });

  it('her sonuçta gezinilebilir bir href döner', () => {
    for (const hit of searchWorkspace('a', sources)) {
      expect(hit.href.startsWith('/app')).toBe(true);
    }
  });
});

describe('credsAs', () => {
  it('eksik alan varsa null döner', async () => {
    const { credsAs } = await import('@/lib/integrations/store');
    type Jira = { site: string; email: string; token: string };
    expect(credsAs<Jira>({ site: 'a.atlassian.net', email: '', token: 'x' }, ['site', 'email', 'token'])).toBeNull();
    expect(credsAs<Jira>(null, ['site'])).toBeNull();
  });

  it('tüm alanlar doluysa aynı nesneyi döner', async () => {
    const { credsAs } = await import('@/lib/integrations/store');
    type Linear = { key: string };
    const creds = { key: 'lin_123' };
    expect(credsAs<Linear>(creds, ['key'])).toBe(creds);
  });
});
