export type Role = {
  id: string;
  name: string;
  color: string;
  is_system: boolean;
  is_admin: boolean;
  created_by: string | null;
  created_at: string;
};

export type Profile = {
  id: string;
  full_name: string;
  title: string;
  avatar_color: string;
  role_id: string;
  is_demo: boolean;
  last_seen: string;
  created_at: string;
};

export type Invitation = {
  id: string;
  code: string;
  role_id: string;
  invited_by: string | null;
  note: string;
  used_by: string | null;
  created_at: string;
  used_at: string | null;
  expires_at: string | null;
};

export type TaskStatus = 'todo' | 'doing' | 'done';
export type TaskPriority = 'low' | 'normal' | 'high';

export type Task = {
  id: string;
  title: string;
  description: string;
  assignee_id: string;
  created_by: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  created_at: string;
  completed_at: string | null;
};

export type Todo = {
  id: string;
  member_id: string;
  title: string;
  done: boolean;
  due_date: string | null;
  created_at: string;
};

export type Activity = {
  id: string;
  member_id: string;
  text: string;
  created_at: string;
};

export type EventKind = 'meeting' | 'task' | 'personal' | 'other';

export type AgendaEvent = {
  id: string;
  /** null = tüm ekip için planlanmış etkinlik */
  member_id: string | null;
  title: string;
  start_at: string;
  end_at: string | null;
  location: string;
  kind: EventKind;
  created_at: string;
};

export type DocKind = 'note' | 'file';

export type Project = {
  id: string;
  name: string;
  description: string;
  color: string;
  created_by: string | null;
  created_at: string;
};

export type DocMeta = {
  id: string;
  name: string;
  kind: DocKind;
  mime: string;
  size: number;
  owner_id: string;
  allowed_role_ids: string[];
  project_id: string | null;
  created_at: string;
  updated_at: string;
  /** Dolu ise belge çöp kutusundadır (30 gün sonra kalıcı silinir). */
  trashed_at?: string | null;
  trashed_by?: string | null;
};

export type DocBody = {
  doc_id: string;
  content: string;
  storage_path: string | null;
  updated_at: string;
};

/** Özel mesaj (recipient null = Genel duyuru) */
export type Message = {
  id: string;
  sender_id: string;
  recipient_id: string | null;
  body: string;
  created_at: string;
  /** Mesaja eklenen belge (opsiyonel). */
  attachment_doc_id?: string | null;
};

/** Yazışma bazlı okundu bilgisi. */
export type MessageRead = {
  member_id: string;
  peer_id: string;
  last_read_at: string;
};

/** Canlı toplantı odası (WebRTC) */
export type Meeting = {
  id: string;
  title: string;
  started_by: string;
  last_ping: string;
  ended_at: string | null;
  created_at: string;
};
