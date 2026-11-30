'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, GitBranch, Plus } from 'lucide-react';
import { useWorkspace } from '@/lib/store';
import { credsAs, type Creds } from '@/lib/integrations/store';
import {
  ghCreateIssue,
  ghIssues,
  ghMe,
  ghRepos,
  type GhIssue,
  type GhMe,
  type GhRepo,
} from '@/lib/integrations/github';
import {
  confPages,
  jiraCreateIssue,
  jiraIssues,
  jiraMe,
  jiraTransition,
  jiraTransitions,
  type ConfPage,
  type JiraCreds,
  type JiraIssue,
  type JiraTransition,
} from '@/lib/integrations/jira';
import {
  trelloBoards,
  trelloCards,
  trelloCreateCard,
  trelloLists,
  trelloMe,
  type TrelloBoard,
  type TrelloCard,
  type TrelloCreds,
  type TrelloList,
} from '@/lib/integrations/trello';
import {
  asanaCreateTask,
  asanaMe,
  asanaProjects,
  asanaTasks,
  type AsanaCreds,
  type AsanaProject,
  type AsanaTask,
} from '@/lib/integrations/asana';
import {
  linearCreateIssue,
  linearIssues,
  linearMe,
  linearTeams,
  type LinearCreds,
  type LinearIssue,
  type LinearTeam,
} from '@/lib/integrations/linear';
import {
  ntBlocks,
  ntCreatePage,
  ntSearch,
  ntTitle,
  type NtPage,
} from '@/lib/integrations/notion';
import {
  EmptyLine,
  ErrBox,
  ListRow,
  LoadingLine,
  MiniBtn,
  TextInput,
} from './card';
import { cn } from '@/lib/utils';

const err = (e: unknown, fallback: string) =>
  e instanceof Error ? e.message : fallback;

/* ================= GITHUB ================= */

export function GitHubPanel({ creds }: { creds: Creds }) {
  const token = creds.token;
  const { toast } = useWorkspace();
  const [me, setMe] = useState<GhMe | null>(null);
  const [repos, setRepos] = useState<GhRepo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [issues, setIssues] = useState<GhIssue[]>([]);
  const [issuesLoading, setIssuesLoading] = useState(false);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [u, r] = await Promise.all([ghMe(token), ghRepos(token)]);
        if (!alive) return;
        setMe(u);
        setRepos(r);
      } catch (e) {
        if (alive) setError(err(e, 'Depolar yüklenemedi.'));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [token]);

  const openRepo = async (full: string) => {
    if (sel === full) {
      setSel(null);
      return;
    }
    setSel(full);
    setIssuesLoading(true);
    setError('');
    try {
      setIssues(await ghIssues(token, full));
    } catch (e) {
      setIssues([]);
      setError(err(e, 'Issue listesi alınamadı.'));
    } finally {
      setIssuesLoading(false);
    }
  };

  const createIssue = async () => {
    if (!sel || !title.trim() || busy) return;
    setBusy(true);
    try {
      const issue = await ghCreateIssue(token, sel, title.trim());
      setIssues((l) => [issue, ...l]);
      setTitle('');
      toast(`#${issue.number} oluşturuldu.`);
    } catch (e) {
      toast(err(e, 'Issue oluşturulamadı.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingLine label="Depolar yükleniyor…" />;
  if (error && !repos.length) return <ErrBox msg={error} />;

  return (
    <div className="space-y-3">
      <p className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
        <GitBranch size={13} className="text-muted" />
        {me ? `@${me.login}` : 'GitHub'} · {repos.length} depo
      </p>
      <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
        {repos.length === 0 ? (
          <EmptyLine label="Erişilebilir depo yok." />
        ) : (
          repos.map((r) => (
            <ListRow
              key={r.id}
              active={sel === r.full_name}
              onClick={() => void openRepo(r.full_name)}
              title={r.full_name}
              sub={r.description || (r.private ? 'Özel depo' : 'Herkese açık')}
              right={
                <span className="flex shrink-0 items-center gap-2 text-[11px] font-bold text-muted">
                  {r.private ? (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                      Özel
                    </span>
                  ) : null}
                  ★ {r.stargazers_count}
                </span>
              }
            />
          ))
        )}
      </div>

      {sel ? (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5">
          <p className="truncate text-xs font-extrabold uppercase tracking-wider text-brand">
            {sel} · açık işler
          </p>
          {issuesLoading ? (
            <LoadingLine label="Issue'lar yükleniyor…" />
          ) : (
            <div className="space-y-2">
              {issues.length === 0 ? (
                <EmptyLine label="Açık issue yok." />
              ) : (
                issues.map((i) => (
                  <ListRow
                    key={i.id}
                    title={
                      <span className="flex items-center gap-1.5">
                        <span className="text-muted">#{i.number}</span>
                        {i.title}
                      </span>
                    }
                    sub={new Date(i.created_at).toLocaleDateString('tr-TR')}
                    right={
                      <a
                        href={i.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 text-muted hover:text-brand"
                      >
                        <ExternalLink size={14} />
                      </a>
                    }
                  />
                ))
              )}
            </div>
          )}
          <div className="flex gap-2">
            <TextInput
              value={title}
              onChange={setTitle}
              placeholder="Yeni issue başlığı…"
              className="flex-1"
              onKeyDown={(e) => {
                if (e.key === 'Enter') void createIssue();
              }}
            />
            <MiniBtn primary disabled={busy || !title.trim()} onClick={() => void createIssue()}>
              <Plus size={12} className="inline" /> Oluştur
            </MiniBtn>
          </div>
        </div>
      ) : (
        <p className="text-center text-[11px] text-muted">
          Issue görmek/yaratmak için bir depo seç.
        </p>
      )}
      {error ? <ErrBox msg={error} /> : null}
    </div>
  );
}

/* ================= JIRA / CONFLUENCE ================= */

export function JiraPanel({ creds }: { creds: Creds }) {
  // Eksik/boş alan varsa panel "kimlik bilgisi geçersiz" durumuna düşer
  const jc = credsAs<JiraCreds>(creds, ['site', 'email', 'token'])!;
  const { toast } = useWorkspace();
  const [tab, setTab] = useState<'jira' | 'conf'>('jira');
  const [issues, setIssues] = useState<JiraIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [transitions, setTransitions] = useState<JiraTransition[]>([]);
  const [pages, setPages] = useState<ConfPage[]>([]);
  const [projKey, setProjKey] = useState('');
  const [summary, setSummary] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [me, list] = await Promise.all([jiraMe(jc), jiraIssues(jc)]);
      setIssues(list);
      if (me.emailAddress && !projKey) setProjKey('');
    } catch (e) {
      setError(err(e, 'Jira yüklenemedi.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleIssue = async (key: string) => {
    if (openKey === key) {
      setOpenKey(null);
      return;
    }
    setOpenKey(key);
    try {
      const res = await jiraTransitions(jc, key);
      setTransitions(res.transitions ?? []);
    } catch (e) {
      setTransitions([]);
      toast(err(e, 'Geçişler alınamadı.'), 'error');
    }
  };

  const doTransition = async (key: string, id: string) => {
    try {
      await jiraTransition(jc, key, id);
      toast(`${key} durumu güncellendi.`);
      setOpenKey(null);
      await load();
    } catch (e) {
      toast(err(e, 'Durum değiştirilemedi.'), 'error');
    }
  };

  const createIssue = async () => {
    if (!projKey.trim() || !summary.trim() || busy) return;
    setBusy(true);
    try {
      const res = await jiraCreateIssue(jc, projKey, summary.trim());
      toast(`${res.key} oluşturuldu.`);
      setSummary('');
      await load();
    } catch (e) {
      toast(err(e, 'Issue oluşturulamadı.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const openConf = async () => {
    setTab('conf');
    if (pages.length || loading) return;
    setLoading(true);
    try {
      setPages(await confPages(jc));
    } catch (e) {
      setError(err(e, 'Confluence yüklenemedi.'));
    } finally {
      setLoading(false);
    }
  };

  const site = jc.site.trim().replace(/\/$/, '');
  const siteUrl = site.startsWith('http') ? site : `https://${site}.atlassian.net`;

  return (
    <div className="space-y-3">
      <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
        <button
          onClick={() => setTab('jira')}
          className={cn(
            'flex-1 rounded-lg px-3 py-1.5 text-xs font-extrabold transition',
            tab === 'jira' ? 'bg-white text-brand shadow-sm' : 'text-slate-500',
          )}
        >
          Jira
        </button>
        <button
          onClick={() => void openConf()}
          className={cn(
            'flex-1 rounded-lg px-3 py-1.5 text-xs font-extrabold transition',
            tab === 'conf' ? 'bg-white text-brand shadow-sm' : 'text-slate-500',
          )}
        >
          Confluence
        </button>
      </div>

      {error ? <ErrBox msg={error} /> : null}

      {tab === 'jira' ? (
        <>
          {loading ? (
            <LoadingLine label="Jira işleri yükleniyor…" />
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {issues.length === 0 ? (
                <EmptyLine label="Sana atanmış açık iş yok." />
              ) : (
                issues.map((i) => (
                  <div key={i.id}>
                    <ListRow
                      active={openKey === i.key}
                      onClick={() => void toggleIssue(i.key)}
                      title={
                        <span className="flex items-center gap-1.5">
                          <span className="font-mono text-brand">{i.key}</span>
                          {i.fields.summary}
                        </span>
                      }
                      sub={
                        [
                          i.fields.status?.name,
                          i.fields.priority?.name,
                          i.fields.issuetype?.name,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Jira'
                      }
                    />
                    {openKey === i.key ? (
                      <div className="mt-1.5 rounded-xl border border-brand/15 bg-brand-soft/60 p-2.5">
                        <p className="mb-1.5 text-[11px] font-extrabold text-brand">
                          Durumu değiştir
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {transitions.length === 0 ? (
                            <span className="text-[11px] text-muted">
                              Geçiş yok veya yükleniyor…
                            </span>
                          ) : (
                            transitions.map((t) => (
                              <MiniBtn
                                key={t.id}
                                onClick={() => void doTransition(i.key, t.id)}
                              >
                                → {t.name}
                              </MiniBtn>
                            ))
                          )}
                        </div>
                        <a
                          href={`${siteUrl}/browse/${i.key}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-brand"
                        >
                          Jira’da aç <ExternalLink size={11} />
                        </a>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          )}
          <div className="flex gap-2">
            <TextInput
              value={projKey}
              onChange={setProjKey}
              placeholder="Proje anahtarı (örn. PRO)"
              className="w-36 uppercase"
            />
            <TextInput
              value={summary}
              onChange={setSummary}
              placeholder="Yeni iş başlığı…"
              className="flex-1"
              onKeyDown={(e) => {
                if (e.key === 'Enter') void createIssue();
              }}
            />
            <MiniBtn
              primary
              disabled={busy || !projKey.trim() || !summary.trim()}
              onClick={() => void createIssue()}
            >
              <Plus size={12} className="inline" /> Oluştur
            </MiniBtn>
          </div>
        </>
      ) : (
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {loading ? (
            <LoadingLine label="Confluence sayfaları yükleniyor…" />
          ) : pages.length === 0 ? (
            <EmptyLine label="Son düzenlenen sayfa bulunamadı." />
          ) : (
            pages.map((p) => (
              <ListRow
                key={p.id}
                title={p.title}
                sub="Confluence sayfası"
                right={
                  <a
                    href={`${siteUrl}${p._links?.webui ?? ''}`}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 text-muted hover:text-brand"
                  >
                    <ExternalLink size={14} />
                  </a>
                }
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

/* ================= TRELLO ================= */

export function TrelloPanel({ creds }: { creds: Creds }) {
  const tc = credsAs<TrelloCreds>(creds, ['key', 'token'])!;
  const { toast } = useWorkspace();
  const [me, setMe] = useState<{ username: string } | null>(null);
  const [boards, setBoards] = useState<TrelloBoard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [board, setBoard] = useState<TrelloBoard | null>(null);
  const [lists, setLists] = useState<TrelloList[]>([]);
  const [list, setList] = useState<TrelloList | null>(null);
  const [cards, setCards] = useState<TrelloCard[]>([]);
  const [cardTitle, setCardTitle] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [u, b] = await Promise.all([trelloMe(tc), trelloBoards(tc)]);
        if (!alive) return;
        setMe(u);
        setBoards(b);
      } catch (e) {
        if (alive) setError(err(e, 'Panolar yüklenemedi.'));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [tc]);

  const openBoard = async (b: TrelloBoard) => {
    setBoard(b);
    setList(null);
    setCards([]);
    try {
      setLists(await trelloLists(tc, b.id));
    } catch (e) {
      toast(err(e, 'Listeler alınamadı.'), 'error');
    }
  };

  const openList = async (l: TrelloList) => {
    setList(l);
    try {
      setCards(await trelloCards(tc, l.id));
    } catch (e) {
      setCards([]);
      toast(err(e, 'Kartlar alınamadı.'), 'error');
    }
  };

  const createCard = async () => {
    if (!list || !cardTitle.trim() || busy) return;
    setBusy(true);
    try {
      const c = await trelloCreateCard(tc, list.id, cardTitle.trim());
      setCards((x) => [c, ...x]);
      setCardTitle('');
      toast('Kart oluşturuldu.');
    } catch (e) {
      toast(err(e, 'Kart oluşturulamadı.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingLine label="Trello panoları yükleniyor…" />;
  if (error && !boards.length) return <ErrBox msg={error} />;

  return (
    <div className="space-y-3">
      <p className="text-xs font-bold text-slate-500">
        {me ? `@${me.username}` : 'Trello'} · {boards.length} pano
      </p>
      {!board ? (
        <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
          {boards.length === 0 ? (
            <EmptyLine label="Açık pano bulunamadı." />
          ) : (
            boards.map((b) => (
              <ListRow
                key={b.id}
                title={b.name}
                sub={b.dateLastActivity ? `Son hareket: ${new Date(b.dateLastActivity).toLocaleDateString('tr-TR')}` : 'Pano'}
                onClick={() => void openBoard(b)}
                right={<ExternalLink size={14} className="text-slate-300" />}
              />
            ))
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <MiniBtn onClick={() => setBoard(null)}>← Panolar</MiniBtn>
            <span className="truncate text-xs font-extrabold text-slate-700">
              {board.name}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {lists.map((l) => (
              <MiniBtn
                key={l.id}
                primary={list?.id === l.id}
                onClick={() => void openList(l)}
              >
                {l.name}
              </MiniBtn>
            ))}
            {lists.length === 0 ? (
              <span className="text-[11px] text-muted">Liste yok.</span>
            ) : null}
          </div>
          {list ? (
            <div className="space-y-2">
              <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                {cards.length === 0 ? (
                  <EmptyLine label="Bu listede kart yok." />
                ) : (
                  cards.map((c) => (
                    <ListRow
                      key={c.id}
                      title={c.name}
                      sub={c.due ? `Son teslim: ${new Date(c.due).toLocaleDateString('tr-TR')}` : 'Kart'}
                      right={
                        <a
                          href={c.url}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 text-muted hover:text-brand"
                        >
                          <ExternalLink size={14} />
                        </a>
                      }
                    />
                  ))
                )}
              </div>
              <div className="flex gap-2">
                <TextInput
                  value={cardTitle}
                  onChange={setCardTitle}
                  placeholder="Yeni kart…"
                  className="flex-1"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void createCard();
                  }}
                />
                <MiniBtn
                  primary
                  disabled={busy || !cardTitle.trim()}
                  onClick={() => void createCard()}
                >
                  <Plus size={12} className="inline" /> Kart
                </MiniBtn>
              </div>
            </div>
          ) : (
            <p className="text-center text-[11px] text-muted">
              Kartları görmek için bir liste seç.
            </p>
          )}
        </>
      )}
      {error ? <ErrBox msg={error} /> : null}
    </div>
  );
}

/* ================= ASANA ================= */

export function AsanaPanel({ creds }: { creds: Creds }) {
  const ac = credsAs<AsanaCreds>(creds, ['token'])!;
  const { toast } = useWorkspace();
  const [me, setMe] = useState<{ name: string } | null>(null);
  const [projects, setProjects] = useState<AsanaProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [proj, setProj] = useState<AsanaProject | null>(null);
  const [tasks, setTasks] = useState<AsanaTask[]>([]);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [u, p] = await Promise.all([asanaMe(ac), asanaProjects(ac)]);
        if (!alive) return;
        setMe(u);
        setProjects(p);
      } catch (e) {
        if (alive) setError(err(e, 'Projeler yüklenemedi.'));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [ac]);

  const openProject = async (p: AsanaProject) => {
    setProj(p);
    try {
      setTasks(await asanaTasks(ac, p.gid));
    } catch (e) {
      setTasks([]);
      toast(err(e, 'Görevler alınamadı.'), 'error');
    }
  };

  const createTask = async () => {
    if (!proj || !title.trim() || busy) return;
    setBusy(true);
    try {
      await asanaCreateTask(ac, proj.gid, title.trim());
      setTasks((t) => [
        { gid: String(Date.now()), name: title.trim(), completed: false },
        ...t,
      ]);
      setTitle('');
      toast('Görev oluşturuldu.');
    } catch (e) {
      toast(err(e, 'Görev oluşturulamadı.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingLine label="Asana projeleri yükleniyor…" />;
  if (error && !projects.length) return <ErrBox msg={error} />;

  return (
    <div className="space-y-3">
      <p className="text-xs font-bold text-slate-500">
        {me?.name ?? 'Asana'} · {projects.length} proje
      </p>
      {!proj ? (
        <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
          {projects.length === 0 ? (
            <EmptyLine label="Erişilebilir proje yok." />
          ) : (
            projects.map((p) => (
              <ListRow
                key={p.gid}
                title={p.name}
                sub="Asana projesi"
                onClick={() => void openProject(p)}
                right={<ExternalLink size={14} className="text-slate-300" />}
              />
            ))
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <MiniBtn onClick={() => setProj(null)}>← Projeler</MiniBtn>
            <span className="truncate text-xs font-extrabold text-slate-700">
              {proj.name}
            </span>
          </div>
          <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
            {tasks.length === 0 ? (
              <EmptyLine label="Bu projede görev yok." />
            ) : (
              tasks.map((t) => (
                <ListRow
                  key={t.gid}
                  title={
                    <span className={cn(t.completed && 'line-through opacity-60')}>
                      {t.name}
                    </span>
                  }
                  sub={
                    t.due_on
                      ? `Son teslim: ${new Date(t.due_on).toLocaleDateString('tr-TR')}`
                      : t.completed
                        ? 'Tamamlandı'
                        : 'Açık'
                  }
                  right={
                    t.permalink_url ? (
                      <a
                        href={t.permalink_url}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 text-muted hover:text-brand"
                      >
                        <ExternalLink size={14} />
                      </a>
                    ) : undefined
                  }
                />
              ))
            )}
          </div>
          <div className="flex gap-2">
            <TextInput
              value={title}
              onChange={setTitle}
              placeholder="Yeni görev…"
              className="flex-1"
              onKeyDown={(e) => {
                if (e.key === 'Enter') void createTask();
              }}
            />
            <MiniBtn primary disabled={busy || !title.trim()} onClick={() => void createTask()}>
              <Plus size={12} className="inline" /> Görev
            </MiniBtn>
          </div>
        </>
      )}
    </div>
  );
}

/* ================= LINEAR ================= */

export function LinearPanel({ creds }: { creds: Creds }) {
  const lc = credsAs<LinearCreds>(creds, ['key'])!;
  const { toast } = useWorkspace();
  const [me, setMe] = useState<{ name: string } | null>(null);
  const [issues, setIssues] = useState<LinearIssue[]>([]);
  const [teams, setTeams] = useState<LinearTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [team, setTeam] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [u, i, t] = await Promise.all([
          linearMe(lc),
          linearIssues(lc),
          linearTeams(lc),
        ]);
        if (!alive) return;
        setMe(u.viewer);
        setIssues(i);
        setTeams(t);
        if (t[0]) setTeam(t[0].id);
      } catch (e) {
        if (alive) setError(err(e, 'Linear yüklenemedi.'));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [lc]);

  const createIssue = async () => {
    if (!team || !title.trim() || busy) return;
    setBusy(true);
    try {
      const issue = await linearCreateIssue(lc, team, title.trim());
      setIssues((l) => [
        { identifier: issue.identifier, title: title.trim(), url: issue.url },
        ...l,
      ]);
      setTitle('');
      toast(`${issue.identifier} oluşturuldu.`);
    } catch (e) {
      toast(err(e, 'Issue oluşturulamadı.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingLine label="Linear işleri yükleniyor…" />;
  if (error && !issues.length) return <ErrBox msg={error} />;

  return (
    <div className="space-y-3">
      <p className="text-xs font-bold text-slate-500">
        {me?.name ?? 'Linear'} · {issues.length} iş
      </p>
      <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
        {issues.length === 0 ? (
          <EmptyLine label="Açık iş bulunamadı." />
        ) : (
          issues.map((i) => (
            <ListRow
              key={i.identifier}
              title={
                <span className="flex items-center gap-1.5">
                  <span className="font-mono text-brand">{i.identifier}</span>
                  {i.title}
                </span>
              }
              sub={i.state?.name ?? 'Linear'}
              right={
                <a
                  href={i.url}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-muted hover:text-brand"
                >
                  <ExternalLink size={14} />
                </a>
              }
            />
          ))
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <select
          value={team}
          onChange={(e) => setTeam(e.target.value)}
          className="w-40 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600"
        >
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <TextInput
          value={title}
          onChange={setTitle}
          placeholder="Yeni iş başlığı…"
          className="min-w-40 flex-1"
          onKeyDown={(e) => {
            if (e.key === 'Enter') void createIssue();
          }}
        />
        <MiniBtn primary disabled={busy || !title.trim() || !team} onClick={() => void createIssue()}>
          <Plus size={12} className="inline" /> Oluştur
        </MiniBtn>
      </div>
    </div>
  );
}

/* ================= NOTION ================= */

export function NotionPanel({ creds }: { creds: Creds }) {
  const token = creds.token;
  const { toast } = useWorkspace();
  const [pages, setPages] = useState<NtPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<string[]>([]);
  const [blocksLoading, setBlocksLoading] = useState(false);
  const [dbId, setDbId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await ntSearch(token);
        if (alive) setPages(res);
      } catch (e) {
        if (alive) setError(err(e, 'Notion yüklenemedi.'));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [token]);

  const togglePage = async (p: NtPage) => {
    if (openId === p.id) {
      setOpenId(null);
      return;
    }
    setOpenId(p.id);
    setBlocksLoading(true);
    try {
      setBlocks(await ntBlocks(token, p.id));
    } catch (e) {
      setBlocks([]);
      toast(err(e, 'Sayfa içeriği okunamadı.'), 'error');
    } finally {
      setBlocksLoading(false);
    }
  };

  const createPage = async () => {
    if (!dbId.trim() || !newTitle.trim() || busy) return;
    setBusy(true);
    try {
      const p = await ntCreatePage(token, dbId, newTitle.trim());
      setPages((l) => [
        { id: p.id, url: p.url, last_edited_time: new Date().toISOString(), object: 'page' },
        ...l,
      ]);
      setNewTitle('');
      toast('Notion sayfası oluşturuldu.');
    } catch (e) {
      toast(err(e, 'Sayfa oluşturulamadı.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingLine label="Notion yükleniyor…" />;
  if (error && !pages.length) return <ErrBox msg={error} />;

  return (
    <div className="space-y-3">
      <p className="text-xs font-bold text-slate-500">{pages.length} sayfa/veritabanı</p>
      <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
        {pages.length === 0 ? (
          <EmptyLine label="Erişilebilir sayfa yok — entegrasyona sayfa/veritabanı erişimi ver." />
        ) : (
          pages.map((p) => (
            <div key={p.id}>
              <ListRow
                active={openId === p.id}
                onClick={() => void togglePage(p)}
                title={
                  <span className="flex items-center gap-1.5">
                    <span>{p.icon?.emoji ?? (p.object === 'database' ? '🗂️' : '📄')}</span>
                    {ntTitle(p)}
                  </span>
                }
                sub={
                  p.object === 'database' ? 'Veritabanı' : `Son düzenleme: ${new Date(p.last_edited_time).toLocaleDateString('tr-TR')}`
                }
                right={
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="shrink-0 text-muted hover:text-brand"
                  >
                    <ExternalLink size={14} />
                  </a>
                }
              />
              {openId === p.id ? (
                <div className="mt-1.5 rounded-xl border border-brand/15 bg-brand-soft/60 p-3">
                  {blocksLoading ? (
                    <LoadingLine label="İçerik okunuyor…" />
                  ) : blocks.length === 0 ? (
                    <p className="text-[11px] text-slate-500">İçerik boş veya okunamadı.</p>
                  ) : (
                    <ul className="space-y-1">
                      {blocks.slice(0, 12).map((b, idx) => (
                        <li key={idx} className="text-xs leading-relaxed text-slate-700">
                          {b.length > 180 ? `${b.slice(0, 180)}…` : b}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>
          ))
        )}
      </div>
      <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">
          Yeni sayfa (veritabanına)
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <TextInput
            value={dbId}
            onChange={setDbId}
            placeholder="Veritabanı ID (Notion URL’inden)"
            className="flex-1 font-mono text-xs"
          />
          <TextInput
            value={newTitle}
            onChange={setNewTitle}
            placeholder="Sayfa başlığı…"
            className="flex-1"
            onKeyDown={(e) => {
              if (e.key === 'Enter') void createPage();
            }}
          />
          <MiniBtn
            primary
            disabled={busy || !dbId.trim() || !newTitle.trim()}
            onClick={() => void createPage()}
          >
            <Plus size={12} className="inline" /> Oluştur
          </MiniBtn>
        </div>
      </div>
    </div>
  );
}
