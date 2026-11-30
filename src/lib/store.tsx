'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type {
  Activity,
  AgendaEvent,
  DocBody,
  DocMeta,
  Invitation,
  Meeting,
  Message,
  MessageRead,
  Profile,
  Project,
  Role,
  Task,
  TaskPriority,
  TaskStatus,
  Todo,
} from './types';
import { colorFor, randomInviteCode, supabaseErrorMessage } from './utils';
import { resolveMimeType, safeFileName, validateUpload } from './upload';
import { enqueue, newOpId } from './offline-queue';

type ToastItem = { id: number; message: string; kind: 'ok' | 'error' };

type NewTaskInput = {
  title: string;
  description?: string;
  assigneeId: string;
  /** Toplu atama: verilirse her üyeye ayrı görev oluşturulur */
  assigneeIds?: string[];
  priority?: TaskPriority;
  dueDate?: string | null;
};

type NewEventInput = {
  title: string;
  startAt: string;
  endAt?: string | null;
  location?: string;
  kind?: AgendaEvent['kind'];
  /** true = tüm ekip için plan (member_id NULL, yalnız yönetici) */
  team?: boolean;
  /** belirli üyelere kopya etkinlik (yönetici toplu plan) */
  memberIds?: string[];
};

type WorkspaceContextValue = {
  loading: boolean;
  session: Session | null;
  me: Profile | null;
  myRole: Role | null;
  isAdmin: boolean;
  roles: Role[];
  profiles: Profile[];
  tasks: Task[];
  todos: Todo[];
  activities: Activity[];
  events: AgendaEvent[];
  documents: DocMeta[];
  bodies: Record<string, DocBody>;
  /** Belge gövdesini gerektiğinde getirir (önbelleğe alır). */
  ensureDocBody: (docId: string) => Promise<DocBody | null>;
  invitations: Invitation[];
  projects: Project[];
  messages: Message[];
  /** Yazışma bazlı okundu işaretleri (sunucu). */
  messageReads: MessageRead[];
  meetings: Meeting[];
  online: string[];
  toasts: ToastItem[];
  toast: (message: string, kind?: 'ok' | 'error') => void;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
    inviteCode?: string,
  ) => Promise<string | null>;
  signOut: () => Promise<void>;
  /** Şifre sıfırlama bağlantısı gönderir; hata mesajı ya da null döner. */
  resetPassword: (email: string) => Promise<string | null>;
  /** Yeni şifreyi kaydeder (sıfırlama bağlantısından dönüşte). */
  updatePassword: (password: string) => Promise<string | null>;
  addActivity: (text: string) => Promise<void>;
  createTask: (input: NewTaskInput) => Promise<boolean>;
  setTaskStatus: (id: string, status: TaskStatus) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  addTodo: (title: string, dueDate?: string | null) => Promise<void>;
  toggleTodo: (id: string, done: boolean) => Promise<void>;
  deleteTodo: (id: string) => Promise<void>;
  addEvent: (input: NewEventInput) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  createNote: (
    name: string,
    content: string,
    allowedRoleIds: string[],
    projectId?: string | null,
  ) => Promise<boolean>;
  uploadFile: (
    file: File,
    allowedRoleIds: string[],
    projectId?: string | null,
  ) => Promise<boolean>;
  /** Çöp kutusuna taşır (30 gün geri alınabilir). */
  trashDocument: (doc: DocMeta) => Promise<void>;
  /** Çöp kutusundan geri getirir. */
  restoreDocument: (doc: DocMeta) => Promise<void>;
  /** Kalıcı siler — geri alınamaz. */
  deleteDocument: (doc: DocMeta) => Promise<void>;
  setDocumentRoles: (docId: string, roleIds: string[]) => Promise<void>;
  setDocumentProject: (docId: string, projectId: string | null) => Promise<void>;
  createProject: (input: {
    name: string;
    description?: string;
    color: string;
  }) => Promise<string | null>;
  updateProject: (
    id: string,
    input: { name: string; description?: string; color: string },
  ) => Promise<boolean>;
  deleteProject: (id: string) => Promise<void>;
  signedUrl: (body: DocBody) => Promise<string | null>;
  sendMessage: (
    recipientId: string | null,
    body: string,
    attachmentDocId?: string | null,
  ) => Promise<boolean>;
  /** Yazışmayı okundu olarak işaretler (sunucu tarafı). */
  markThreadRead: (peerId: string | null) => Promise<void>;
  startMeeting: (title: string) => Promise<string | null>;
  endMeeting: (id: string) => Promise<void>;
  pingMeeting: (id: string) => Promise<void>;
  createInvite: (roleId: string, note: string) => Promise<string | null>;
  revokeInvite: (id: string) => Promise<void>;
  claimInvite: (code: string, fullName: string) => Promise<string | null>;
  addRole: (name: string, color: string) => Promise<boolean>;
  deleteRole: (id: string) => Promise<void>;
  setMemberRole: (profileId: string, roleId: string) => Promise<void>;
  removeMember: (profileId: string) => Promise<void>;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}

export { canViewDoc } from './permissions';

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [documents, setDocuments] = useState<DocMeta[]>([]);
  const [bodies, setBodies] = useState<Record<string, DocBody>>({});
  const bodiesRef = useRef<Record<string, DocBody>>({});
  bodiesRef.current = bodies;
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageReads, setMessageReads] = useState<MessageRead[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [online, setOnline] = useState<string[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback((message: string, kind: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(
      () => setToasts((t) => t.filter((x) => x.id !== id)),
      3400,
    );
  }, []);

  // Sunucudaki tüm tabloları tek turda çeker. `refreshRef` üzerinden çağrılır;
  // böylece bağımlılık listesi sabit kalır (her render'da yeni fonksiyon üretmez).
  const refresh = useCallback(async () => {
    const [
      r,
      p,
      t,
      td,
      a,
      e,
      d,
      b,
      inv,
      pj,
      msg,
      mtg,
      reads,
    ] = await Promise.all([
      supabase.from('roles').select('*').order('created_at'),
      supabase.from('profiles').select('*').order('created_at'),
      supabase.from('tasks').select('*').order('created_at', { ascending: false }),
      supabase.from('todos').select('*').order('created_at', { ascending: false }),
      supabase
        .from('activities')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(600),
      supabase.from('events').select('*').order('start_at'),
      // Çöp kutusundakiler ayrı sekmeye gitsin diye dahil; gövde getirilmez.
      supabase
        .from('documents')
        .select('*')
        .order('created_at', { ascending: false }),
      // Belge gövdeleri bilinçli olarak çekilmez: büyük içerik listeyi ağırlaştırır.
      // İçerik `ensureDocBody()` ile açıldığında tek satır olarak gelir.
      Promise.resolve({ data: [] as DocBody[] }),
      supabase
        .from('invitations')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase.from('projects').select('*').order('created_at'),
      supabase
        .from('messages')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000),
      supabase
        .from('meetings')
        .select('*')
        .order('created_at', { ascending: false }),
      // Migration 002 öncesinde tablo yoksa hata yutulur (boş liste döner).
      supabase.from('message_reads').select('*'),
    ]);

    if (r.data) setRoles(r.data as Role[]);
    if (p.data) setProfiles(p.data as Profile[]);
    if (t.data) setTasks(t.data as Task[]);
    if (td.data) setTodos(td.data as Todo[]);
    if (a.data) setActivities(a.data as Activity[]);
    if (e.data) setEvents(e.data as AgendaEvent[]);
    if (d.data) setDocuments(d.data as DocMeta[]);
    // Gövdeler artık toplu çekilmiyor; gelen varsa (ileride) önbelleğe eklenir.
    if (b.data) {
      setBodies((prev) => {
        const next = { ...prev };
        for (const row of b.data as DocBody[]) next[row.doc_id] = row;
        return next;
      });
    }
    if (inv.data) setInvitations(inv.data as Invitation[]);
    if (pj.data) setProjects(pj.data as Project[]);
    if (msg.data) setMessages(msg.data as Message[]);
    if (mtg.data) setMeetings(mtg.data as Meeting[]);
    if (reads.data) setMessageReads(reads.data as MessageRead[]);
  }, []);

  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  // auth session
  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session);
        setLoading(false);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setLoading(false);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // initial data load whenever session appears
  useEffect(() => {
    if (!session) {
      setRoles([]);
      setProfiles([]);
      setTasks([]);
      setTodos([]);
      setActivities([]);
      setEvents([]);
      setDocuments([]);
      setBodies({});
      setInvitations([]);
      setProjects([]);
      setMessages([]);
      setMeetings([]);
      setOnline([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    refresh().finally(() => setLoading(false));
  }, [session, refresh]);

  const me = session
    ? (profiles.find((p) => p.id === session.user.id) ?? null)
    : null;
  const myRole = me ? (roles.find((r) => r.id === me.role_id) ?? null) : null;
  const isAdmin = !!myRole?.is_admin;

  // Realtime: dinlenen tabloları TEK kanalda topla, olayları 400 ms'de bir
  // birleştirip tek bir veri yenilemesi yap (önce her olay ayrı sorgu açıyordu).
  //
  // `document_bodies` bilinçli olarak dinlenmez: belge içeriği büyük olabilir ve
  // yetki kontrolü zaten okuma anında (`can_view_document`) uygulanıyor.
  useEffect(() => {
    if (!session) return;
    const channel = supabase.channel('ws-db-changes');
    const tables = [
      'profiles',
      'roles',
      'invitations',
      'tasks',
      'todos',
      'activities',
      'events',
      'documents',
      'projects',
      'messages',
      'meetings',
      'message_reads',
    ] as const;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        refreshRef.current();
      }, 400);
    };
    for (const table of tables) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        schedule,
      );
    }
    channel.subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [session]);

  // presence: who is online right now + heartbeat
  useEffect(() => {
    if (!me) {
      setOnline([]);
      return;
    }
    const channel = supabase.channel('ws-presence', {
      config: { presence: { key: me.id } },
    });
    channel
      .on('presence', { event: 'sync' }, () => {
        setOnline(Object.keys(channel.presenceState()));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ user_id: me.id, at: Date.now() });
          supabase
            .from('profiles')
            .update({ last_seen: new Date().toISOString() })
            .eq('id', me.id)
            .then(() => undefined);
        }
      });
    const hb = setInterval(() => {
      supabase
        .from('profiles')
        .update({ last_seen: new Date().toISOString() })
        .eq('id', me.id)
        .then(() => undefined);
    }, 30000);
    return () => {
      clearInterval(hb);
      void channel.untrack();
      supabase.removeChannel(channel);
    };
  }, [me?.id]);

  // typed as `never` so `return fail(...)` satisfies both void and boolean actions
  const fail = useCallback(
    (error: unknown, fallback: string): never => {
      // Ağ hatasında kullanıcıya "çevrimdışı" bilgisini ver; kuyruk bandı
      // zaten gönderilmeyi bekleyenleri gösterir.
      const offline =
        typeof navigator !== 'undefined' &&
        (!navigator.onLine || /fetch|network|Failed to fetch/i.test(String((error as Error)?.message ?? '')));
      toast(
        offline
          ? 'Bağlantı yok — işlem kuyruğa alınacak, çevrimiçi olunca gönderilecek.'
          : supabaseErrorMessage(error) || fallback,
        'error',
      );
      return undefined as never;
    },
    [toast],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) return supabaseErrorMessage(error);
      return null;
    },
    [],
  );

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      fullName: string,
      inviteCode?: string,
    ) => {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            ...(inviteCode ? { invite_code: inviteCode.trim().toUpperCase() } : {}),
          },
        },
      });
      if (error) return supabaseErrorMessage(error);
      return null;
    },
    [],
  );

  const resetPassword = useCallback(async (email: string) => {
    const redirectTo =
      typeof window !== 'undefined'
        ? `${window.location.origin}/sifre-yenile`
        : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });
    if (error) return supabaseErrorMessage(error);
    return null;
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    if (password.length < 8) return 'Şifre en az 8 karakter olmalı.';
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return supabaseErrorMessage(error);
    return null;
  }, []);

  const signOut = useCallback(async () => {
    try {
      localStorage.removeItem('ortak-alan-device');
    } catch {
      /* yoksay */
    }
    await supabase.auth.signOut();
    setSession(null);
  }, []);

  const addActivity = useCallback(
    async (text: string) => {
      if (!me) return;
      const { error } = await supabase
        .from('activities')
        .insert({ member_id: me.id, text });
      if (error) fail(error, 'Not eklenemedi.');
    },
    [me, fail],
  );

  const createTask = useCallback(
    async (input: NewTaskInput) => {
      if (!me) return false;
      const ids =
        input.assigneeIds && input.assigneeIds.length > 0
          ? input.assigneeIds
          : [input.assigneeId];
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (!me) return false;
        await enqueue({
          id: newOpId(),
          kind: 'task.create',
          at: Date.now(),
          payload: {
            title: input.title.trim(),
            description: (input.description ?? '').trim(),
            priority: input.priority ?? 'normal',
            dueDate: input.dueDate ?? null,
          },
        });
        toast('Çevrimdışısın — görev kuyruğa alındı.');
        return true;
      }
      const { error } = await supabase.from('tasks').insert(
        ids.map((aid) => ({
          title: input.title.trim(),
          description: (input.description ?? '').trim(),
          assignee_id: aid,
          created_by: me.id,
          priority: input.priority ?? 'normal',
          due_date: input.dueDate || null,
        })),
      );
      if (error) return fail(error, 'Görev oluşturulamadı.');
      if (ids.length > 1) {
        toast(`${ids.length} görev oluşturuldu.`);
        await addActivity(
          `"${input.title.trim()}" görevini ${ids.length} kişiye atadı`,
        );
      } else {
        toast('Görev oluşturuldu.');
      }
      await refreshRef.current();
      return true;
    },
    [me, fail, toast, addActivity],
  );

  const setTaskStatus = useCallback(
    async (id: string, status: TaskStatus) => {
      const task = tasks.find((t) => t.id === id);
      const { error } = await supabase
        .from('tasks')
        .update({
          status,
          completed_at: status === 'done' ? new Date().toISOString() : null,
        })
        .eq('id', id);
      if (error) return fail(error, 'Görev güncellenemedi.');
      if (status === 'done' && task && me && task.assignee_id === me.id) {
        await addActivity(`"${task.title}" görevini tamamladı`);
      }
      await refreshRef.current();
    },
    [tasks, me, fail, addActivity],
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('tasks').delete().eq('id', id);
      if (error) return fail(error, 'Görev silinemedi.');
      toast('Görev silindi.');
      await refreshRef.current();
    },
    [fail, toast],
  );

  const addTodo = useCallback(
    async (title: string, dueDate?: string | null) => {
      if (!me) return;
      const { error } = await supabase.from('todos').insert({
        member_id: me.id,
        title: title.trim(),
        due_date: dueDate || null,
      });
      if (error) return fail(error, 'Listeye eklenemedi.');
      await refreshRef.current();
    },
    [me, fail],
  );

  const toggleTodo = useCallback(
    async (id: string, done: boolean) => {
      const { error } = await supabase
        .from('todos')
        .update({ done })
        .eq('id', id);
      if (error) return fail(error, 'Güncellenemedi.');
      await refreshRef.current();
    },
    [fail],
  );

  const deleteTodo = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('todos').delete().eq('id', id);
      if (error) return fail(error, 'Silinemedi.');
      await refreshRef.current();
    },
    [fail],
  );

  const addEvent = useCallback(
    async (input: NewEventInput) => {
      if (!me) return;
      const base = {
        title: input.title.trim(),
        start_at: input.startAt,
        end_at: input.endAt || null,
        location: (input.location ?? '').trim(),
        kind: input.kind ?? 'meeting',
      };
      const rows = input.team
        ? [{ ...base, member_id: null as string | null }]
        : input.memberIds && input.memberIds.length > 0
          ? input.memberIds.map((id) => ({ ...base, member_id: id }))
          : [{ ...base, member_id: me.id }];
      const { error } = await supabase.from('events').insert(rows);
      if (error) return fail(error, 'Etkinlik eklenemedi.');
      if (input.team) {
        await addActivity(`"${base.title}" etkinliğini tüm ekip için planladı`);
        toast('Ekip planı ajandaya eklendi.');
      } else if (rows.length > 1) {
        await addActivity(
          `"${base.title}" etkinliğini ${rows.length} üye için planladı`,
        );
        toast(`${rows.length} üyeye plan eklendi.`);
      } else {
        await addActivity(`"${base.title}" etkinliğini ajandasına ekledi`);
        toast('Ajandaya eklendi.');
      }
      await refreshRef.current();
    },
    [me, fail, addActivity, toast],
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('events').delete().eq('id', id);
      if (error) return fail(error, 'Etkinlik silinemedi.');
      await refreshRef.current();
    },
    [fail],
  );

  const createNote = useCallback(
    async (
      name: string,
      content: string,
      allowedRoleIds: string[],
      projectId?: string | null,
    ) => {
      if (!me) return false;
      const { data, error } = await supabase
        .from('documents')
        .insert({
          name: name.trim(),
          kind: 'note',
          mime: 'text/markdown',
          size: new Blob([content]).size,
          owner_id: me.id,
          allowed_role_ids: allowedRoleIds,
          project_id: projectId ?? null,
        })
        .select('id')
        .single();
      if (error) return fail(error, 'Belge oluşturulamadı.');
      const { error: bodyErr } = await supabase
        .from('document_bodies')
        .insert({ doc_id: data.id, content });
      if (bodyErr) {
        await supabase.from('documents').delete().eq('id', data.id);
        return fail(bodyErr, 'Belge içeriği kaydedilemedi.');
      }
      const proj = projectId
        ? projects.find((x) => x.id === projectId)
        : null;
      await addActivity(
        proj
          ? `"${name.trim()}" belgesini "${proj.name}" projesine ekledi`
          : `"${name.trim()}" belgesini oluşturdu`,
      );
      toast('Belge oluşturuldu.');
      await refreshRef.current();
      return true;
    },
    [me, fail, addActivity, toast, projects],
  );

  const uploadFile = useCallback(
    async (
      file: File,
      allowedRoleIds: string[],
      projectId?: string | null,
    ) => {
      if (!me) return false;
      const invalid = validateUpload(file.name, file.size, file.type);
      if (invalid) return fail(new Error(invalid), invalid);
      const docId = crypto.randomUUID();
      const fileName = safeFileName(file.name);
      const mime = resolveMimeType(file.name, file.type);
      // Yol: <docId>/<güvenli dosya adı> — storage policy ilk klasörü docId olarak doğrular
      const path = `${docId}/${fileName}`;
      const { error } = await supabase.from('documents').insert({
        id: docId,
        name: fileName,
        kind: 'file',
        mime,
        size: file.size,
        owner_id: me.id,
        allowed_role_ids: allowedRoleIds,
        project_id: projectId ?? null,
      });
      if (error) return fail(error, 'Belge kaydedilemedi.');

      const { error: upErr } = await supabase.storage
        .from('documents')
        .upload(path, file, { upsert: false });
      if (upErr) {
        await supabase.from('documents').delete().eq('id', docId);
        return fail(upErr, 'Dosya yüklenemedi.');
      }

      const { error: bodyErr } = await supabase
        .from('document_bodies')
        .insert({ doc_id: docId, content: '', storage_path: path });
      if (bodyErr) {
        await supabase.storage.from('documents').remove([path]);
        await supabase.from('documents').delete().eq('id', docId);
        return fail(bodyErr, 'Belge kaydedilemedi.');
      }

      const proj = projectId
        ? projects.find((x) => x.id === projectId)
        : null;
      await addActivity(
        proj
          ? `"${file.name}" dosyasını "${proj.name}" projesine yükledi`
          : `"${file.name}" dosyasını yükledi`,
      );
      toast('Dosya yüklendi.');
      await refreshRef.current();
      return true;
    },
    [me, fail, addActivity, toast, projects],
  );

  /**
   * Belge gövdesini yalnızca gerektiğinde çeker.
   *
   * Önce tüm `document_bodies` satırlarını indirmek (yükleme anında) büyük
   * belgelerde sayfayı ağırlaştırıyordu. Artık içerik açıldığında tek satır
   * çekilir ve bellekte tutulur.
   */
  const ensureDocBody = useCallback(
    async (docId: string): Promise<DocBody | null> => {
      const cached = bodiesRef.current[docId];
      if (cached) return cached;
      const { data, error } = await supabase
        .from('document_bodies')
        .select('doc_id, content, storage_path, updated_at')
        .eq('doc_id', docId)
        .maybeSingle();
      if (error || !data) return null;
      const body = data as DocBody;
      setBodies((prev) => ({ ...prev, [docId]: body }));
      return body;
    },
    [],
  );

  /** Belgeyi çöp kutusuna taşır (30 gün geri alınabilir). */
  const trashDocument = useCallback(
    async (doc: DocMeta) => {
      if (!me) return;
      const { error } = await supabase
        .from('documents')
        .update({ trashed_at: new Date().toISOString(), trashed_by: me.id })
        .eq('id', doc.id);
      if (error) return fail(error, 'Belge çöp kutusuna taşınamadı.');
      await addActivity(`"${doc.name}" belgesini çöp kutusuna taşıdı`);
      toast('Belge çöp kutusuna taşındı.');
      await refreshRef.current();
    },
    [me, fail, toast, addActivity],
  );

  /** Çöp kutusundaki belgeyi geri getirir. */
  const restoreDocument = useCallback(
    async (doc: DocMeta) => {
      const { error } = await supabase
        .from('documents')
        .update({ trashed_at: null, trashed_by: null })
        .eq('id', doc.id);
      if (error) return fail(error, 'Belge geri getirilemedi.');
      toast('Belge geri getirildi.');
      await refreshRef.current();
    },
    [fail, toast],
  );

  /** Kalıcı silme: storage nesnesi + satır. */
  const deleteDocument = useCallback(
    async (doc: DocMeta) => {
      // Gövde belleğe alınmamış olabilir; silmeden önce yolu getir.
      const body = bodies[doc.id] ?? (await ensureDocBody(doc.id));
      if (body?.storage_path) {
        await supabase.storage.from('documents').remove([body.storage_path]);
      }
      const { error } = await supabase
        .from('documents')
        .delete()
        .eq('id', doc.id);
      if (error) return fail(error, 'Belge silinemedi.');
      toast('Belge kalıcı olarak silindi.');
      await refreshRef.current();
    },
    [bodies, ensureDocBody, fail, toast],
  );

  const setDocumentRoles = useCallback(
    async (docId: string, roleIds: string[]) => {
      const { error } = await supabase
        .from('documents')
        .update({ allowed_role_ids: roleIds, updated_at: new Date().toISOString() })
        .eq('id', docId);
      if (error) return fail(error, 'Erişim güncellenemedi.');
      toast('Belge erişimi güncellendi.');
      await refreshRef.current();
    },
    [fail, toast],
  );

  const setDocumentProject = useCallback(
    async (docId: string, projectId: string | null) => {
      const { error } = await supabase
        .from('documents')
        .update({ project_id: projectId, updated_at: new Date().toISOString() })
        .eq('id', docId);
      if (error) return fail(error, 'Proje güncellenemedi.');
      toast('Belge projesi güncellendi.');
      await refreshRef.current();
    },
    [fail, toast],
  );

  const createProject = useCallback(
    async (input: { name: string; description?: string; color: string }) => {
      if (!me) return null;
      const { data, error } = await supabase
        .from('projects')
        .insert({
          name: input.name.trim(),
          description: (input.description ?? '').trim(),
          color: input.color,
          created_by: me.id,
        })
        .select('id')
        .single();
      if (error) return fail(error, 'Proje oluşturulamadı.');
      await addActivity(`"${input.name.trim()}" projesini oluşturdu`);
      toast('Proje oluşturuldu.');
      await refreshRef.current();
      return data.id as string;
    },
    [me, fail, addActivity, toast],
  );

  const updateProject = useCallback(
    async (
      id: string,
      input: { name: string; description?: string; color: string },
    ) => {
      const { error } = await supabase
        .from('projects')
        .update({
          name: input.name.trim(),
          description: (input.description ?? '').trim(),
          color: input.color,
        })
        .eq('id', id);
      if (error) return fail(error, 'Proje güncellenemedi.');
      toast('Proje güncellendi.');
      await refreshRef.current();
      return true;
    },
    [fail, toast],
  );

  const deleteProject = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('projects').delete().eq('id', id);
      if (error) return fail(error, 'Proje silinemedi.');
      toast('Proje silindi. Dosyaları “Genel”e taşındı.');
      await refreshRef.current();
    },
    [fail, toast],
  );

  const signedUrl = useCallback(async (body: DocBody) => {
    if (!body.storage_path) return null;
    const { data } = await supabase.storage
      .from('documents')
      .createSignedUrl(body.storage_path, 604800); // 7 gün — önizlemeler için
    return data?.signedUrl ?? null;
  }, []);

  const sendMessage = useCallback(
    async (recipientId: string | null, body: string, attachmentDocId?: string | null) => {
      const text = body.trim();
      if (!text || !me) return false;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        await enqueue({
          id: newOpId(),
          kind: 'message.send',
          at: Date.now(),
          payload: { recipientId, body: text },
        });
        toast('Çevrimdışısın — mesaj kuyruğa alındı.');
        return true;
      }
      const { error } = await supabase.from('messages').insert({
        sender_id: me.id,
        recipient_id: recipientId,
        body: text,
        attachment_doc_id: attachmentDocId ?? null,
      });
      if (error) return fail(error, 'Mesaj gönderilemedi.');
      await refreshRef.current();
      return true;
    },
    [fail, me],
  );

  const markThreadRead = useCallback(
    async (peerId: string | null) => {
      if (!me || !peerId) return;
      const { error } = await supabase.from('message_reads').upsert(
        {
          member_id: me.id,
          peer_id: peerId,
          last_read_at: new Date().toISOString(),
        },
        { onConflict: 'member_id,peer_id' },
      );
      // Tablo henüz oluşturulmadıysa (migration 002) sessizce geç.
      if (error && !/does not exist|schema cache/i.test(error.message)) {
        console.warn('[messages] okundu kaydedilemedi:', error.message);
      }
    },
    [me],
  );

  const startMeeting = useCallback(
    async (title: string) => {
      if (!me) return null;
      const { data, error } = await supabase
        .from('meetings')
        .insert({ title: title.trim() || 'Toplantı', started_by: me.id })
        .select('id')
        .maybeSingle();
      if (error) return fail(error, 'Toplantı başlatılamadı.');
      await refreshRef.current();
      return (data?.id as string | undefined) ?? null;
    },
    [fail, me],
  );

  const endMeeting = useCallback(
    async (id: string) => {
      const { error } = await supabase
        .from('meetings')
        .update({ ended_at: new Date().toISOString() })
        .eq('id', id);
      if (error) return fail(error, 'Toplantı bitirilemedi.');
      await refreshRef.current();
    },
    [fail],
  );

  const pingMeeting = useCallback(async (id: string) => {
    await supabase
      .from('meetings')
      .update({ last_ping: new Date().toISOString() })
      .eq('id', id)
      .then(() => undefined);
  }, []);

  const createInvite = useCallback(
    async (roleId: string, note: string) => {
      if (!me) return null;
      for (let attempt = 0; attempt < 4; attempt++) {
        const code = randomInviteCode();
        const { error } = await supabase.from('invitations').insert({
          code,
          role_id: roleId,
          invited_by: me.id,
          note: note.trim(),
        });
        if (!error) {
          toast('Davet kodu oluşturuldu.');
          await refreshRef.current();
          return code;
        }
        if (!String(error.message).includes('code')) {
          fail(error, 'Davet oluşturulamadı.');
          return null;
        }
      }
      toast('Davet kodu üretilemedi, tekrar deneyin.', 'error');
      return null;
    },
    [me, fail, toast],
  );

  const revokeInvite = useCallback(
    async (id: string) => {
      const { error } = await supabase
        .from('invitations')
        .delete()
        .eq('id', id);
      if (error) return fail(error, 'Davet silinemedi.');
      toast('Davet iptal edildi.');
      await refreshRef.current();
    },
    [fail, toast],
  );

  const claimInvite = useCallback(
    async (code: string, fullName: string) => {
      if (!session) return 'Önce giriş yapın.';
      const normalized = code.trim().toUpperCase();
      const { data: inv, error: invErr } = await supabase
        .from('invitations')
        .select('*')
        .eq('code', normalized)
        .is('used_by', null)
        .maybeSingle();
      if (invErr) return supabaseErrorMessage(invErr);
      if (!inv) return 'Davet kodu geçersiz, kullanılmış veya süresi dolmuş.';
      const { data: role } = await supabase
        .from('roles')
        .select('*')
        .eq('id', inv.role_id)
        .single();
      const name =
        fullName.trim() ||
        (session.user.user_metadata?.full_name as string) ||
        (session.user.email ?? 'Üye');
      const { error } = await supabase.from('profiles').insert({
        id: session.user.id,
        full_name: name,
        title: role?.name ?? 'Çalışan',
        avatar_color: colorFor(name),
        role_id: inv.role_id,
      });
      if (error) return supabaseErrorMessage(error);
      await supabase
        .from('invitations')
        .update({
          used_by: session.user.id,
          used_at: new Date().toISOString(),
        })
        .eq('id', inv.id);
      await addActivity('Ekibe katıldı');
      await refreshRef.current();
      return null;
    },
    [session, addActivity],
  );

  const addRole = useCallback(
    async (name: string, color: string) => {
      if (!me) return false;
      const { error } = await supabase
        .from('roles')
        .insert({ name: name.trim(), color, created_by: me.id });
      if (error) {
        if (String(error.message).includes('duplicate'))
          return fail(error, 'Bu rol adı zaten var.');
        return fail(error, 'Rol oluşturulamadı.');
      }
      toast('Rol oluşturuldu.');
      await refreshRef.current();
      return true;
    },
    [me, fail, toast],
  );

  const deleteRole = useCallback(
    async (id: string) => {
      const inUse = profiles.some((p) => p.role_id === id);
      if (inUse) {
        toast('Bu rolü kullanan üyeler var; önce rolü değiştirin.', 'error');
        return;
      }
      const { error } = await supabase.from('roles').delete().eq('id', id);
      if (error) return fail(error, 'Rol silinemedi.');
      toast('Rol silindi.');
      await refreshRef.current();
    },
    [profiles, fail, toast],
  );

  const setMemberRole = useCallback(
    async (profileId: string, roleId: string) => {
      const role = roles.find((r) => r.id === roleId);
      const { error } = await supabase
        .from('profiles')
        .update({ role_id: roleId, title: role?.name ?? undefined })
        .eq('id', profileId);
      if (error) return fail(error, 'Rol atanamadı.');
      toast('Rol güncellendi.');
      await refreshRef.current();
    },
    [roles, fail, toast],
  );

  const removeMember = useCallback(
    async (profileId: string) => {
      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', profileId);
      if (error) return fail(error, 'Üye silinemedi.');
      toast('Üye çalışma alanından çıkarıldı.');
      await refreshRef.current();
    },
    [fail, toast],
  );

  const value: WorkspaceContextValue = {
    loading,
    session,
    me,
    myRole,
    isAdmin,
    roles,
    profiles,
    tasks,
    todos,
    activities,
    events,
    documents,
    bodies,
    ensureDocBody,
    invitations,
    projects,
    messages,
    messageReads,
    meetings,
    online,
    toasts,
    toast,
    refresh,
    signIn,
    signUp,
    signOut,
    resetPassword,
    updatePassword,
    addActivity,
    createTask,
    setTaskStatus,
    deleteTask,
    addTodo,
    toggleTodo,
    deleteTodo,
    addEvent,
    deleteEvent,
    createNote,
    uploadFile,
    deleteDocument,
    setDocumentRoles,
    setDocumentProject,
    createProject,
    updateProject,
    deleteProject,
    signedUrl,
    sendMessage,
    markThreadRead,
    trashDocument,
    restoreDocument,
    startMeeting,
    endMeeting,
    pingMeeting,
    createInvite,
    revokeInvite,
    claimInvite,
    addRole,
    deleteRole,
    setMemberRole,
    removeMember,
  };

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}
