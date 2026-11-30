-- Ortak Alan — tam veritabanı şeması
-- Supabase SQL Editor'de bir kez çalıştırın. (Rol, demo ekip ve örnek belgeler dahil.)
create extension if not exists pgcrypto;

-- ============ ROLES ============
create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text not null default '#6366f1',
  is_system boolean not null default false,
  is_admin boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now()
);

-- ============ PROFILES ============
-- Real üyelerde id = auth.users.id; demo üyeler rastgele id alır.
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  title text not null default '',
  avatar_color text not null default '#6366f1',
  role_id uuid not null references public.roles(id),
  is_demo boolean not null default false,
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  role_id uuid not null references public.roles(id),
  invited_by uuid references public.profiles(id) on delete set null,
  note text not null default '',
  used_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  used_at timestamptz,
  expires_at timestamptz
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  assignee_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  due_date date,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  done boolean not null default false,
  due_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  -- NULL = tüm ekip için plan (yalnız yönetici oluşturabilir)
  member_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  start_at timestamptz not null,
  end_at timestamptz,
  location text not null default '',
  kind text not null default 'meeting' check (kind in ('meeting','task','personal','other')),
  created_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'note' check (kind in ('note','file')),
  mime text not null default 'text/plain',
  size bigint not null default 0,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  allowed_role_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- İçerik ayrı tabloda: kilitli belge listelenir ama içeriği yetkisiz üyeye dönmez.
create table if not exists public.document_bodies (
  doc_id uuid primary key references public.documents(id) on delete cascade,
  content text not null default '',
  storage_path text,
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_assignee on public.tasks(assignee_id);
create index if not exists idx_tasks_created_by on public.tasks(created_by);
create index if not exists idx_todos_member on public.todos(member_id);
create index if not exists idx_activities_member on public.activities(member_id, created_at desc);
create index if not exists idx_events_member on public.events(member_id, start_at);
create index if not exists idx_documents_owner on public.documents(owner_id);

-- ============ YARDIMCI FONKSİYONLAR ============
create or replace function public.is_admin(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    join public.roles r on r.id = p.role_id
    where p.id = uid and r.is_admin
  );
$$;

create or replace function public.can_view_document(doc_id uuid, uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.documents d
    where d.id = doc_id
      and (
        d.owner_id = uid
        or public.is_admin(uid)
        or d.allowed_role_ids = '{}'
        or exists (select 1 from public.profiles p where p.id = uid and p.role_id = any(d.allowed_role_ids))
      )
  );
$$;

-- ============ AUTH TETİKLEYİCİLERİ ============
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_role uuid;
  v_inv uuid;
  v_name text;
begin
  v_name := coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(coalesce(new.email,''),'@',1), 'Üye');

  -- İlk GERÇEK üye yönetici olur (demo üyeler sayılmaz)
  if not exists (select 1 from public.profiles where not is_demo) then
    select id into v_role from public.roles where is_admin limit 1;
    insert into public.profiles (id, full_name, title, role_id)
    values (new.id, v_name, 'Yönetici', v_role);
    insert into public.activities (member_id, text) values (new.id, 'Çalışma alanını oluşturdu');
    return new;
  end if;

  -- Geçerli davet kodu verildiyse → kodun rolü (yönetici, çalışan, …)
  if coalesce(new.raw_user_meta_data->>'invite_code','') <> '' then
    select id into v_inv from public.invitations
     where code = upper(new.raw_user_meta_data->>'invite_code')
       and used_by is null
       and (expires_at is null or expires_at > now())
     limit 1 for update;
    if v_inv is not null then
      insert into public.profiles (id, full_name, title, role_id)
      select new.id, v_name, r.name, i.role_id
      from public.invitations i join public.roles r on r.id = i.role_id
      where i.id = v_inv;
      update public.invitations set used_by = new.id, used_at = now() where id = v_inv;
      insert into public.activities (member_id, text)
      select new.id, 'Ekibe katıldı' from public.profiles where id = new.id;
      return new;
    end if;
    -- kod var ama geçersiz → katılım yok
    return new;
  end if;

  -- Kodsuz katılım (Odayı aç / Odaya katıl): varsayılan Çalışan rolü
  select id into v_role from public.roles where name = 'Çalışan' and is_system limit 1;
  if v_role is null then
    select id into v_role from public.roles where not is_admin limit 1;
  end if;
  insert into public.profiles (id, full_name, title, role_id)
  values (new.id, v_name, 'Çalışan', v_role);
  insert into public.activities (member_id, text) values (new.id, 'Odaya katıldı');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_deleted()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.profiles where id = old.id;
  return old;
end;
$$;

drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted
  after delete on auth.users
  for each row execute function public.handle_user_deleted();

-- ============ ROW LEVEL SECURITY ============
alter table public.roles enable row level security;
alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
alter table public.tasks enable row level security;
alter table public.todos enable row level security;
alter table public.activities enable row level security;
alter table public.events enable row level security;
alter table public.documents enable row level security;
alter table public.document_bodies enable row level security;

drop policy if exists roles_read on public.roles;
create policy roles_read on public.roles for select to authenticated using (true);
drop policy if exists roles_insert on public.roles;
create policy roles_insert on public.roles for insert to authenticated with check (public.is_admin(auth.uid()));
drop policy if exists roles_update on public.roles;
create policy roles_update on public.roles for update to authenticated using (public.is_admin(auth.uid()));
drop policy if exists roles_delete on public.roles;
create policy roles_delete on public.roles for delete to authenticated using (public.is_admin(auth.uid()) and not is_system);

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (true);
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin(auth.uid()));
drop policy if exists profiles_delete on public.profiles;
create policy profiles_delete on public.profiles for delete to authenticated using (public.is_admin(auth.uid()));

drop policy if exists invitations_read on public.invitations;
create policy invitations_read on public.invitations for select to authenticated using (true);
drop policy if exists invitations_insert on public.invitations;
create policy invitations_insert on public.invitations for insert to authenticated with check (invited_by = auth.uid());
drop policy if exists invitations_claim on public.invitations;
create policy invitations_claim on public.invitations for update to authenticated using (used_by is null) with check (used_by = auth.uid());
drop policy if exists invitations_delete on public.invitations;
create policy invitations_delete on public.invitations for delete to authenticated using (invited_by = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists tasks_read on public.tasks;
create policy tasks_read on public.tasks for select to authenticated using (true);
drop policy if exists tasks_insert on public.tasks;
create policy tasks_insert on public.tasks for insert to authenticated with check (created_by = auth.uid());
drop policy if exists tasks_update on public.tasks;
create policy tasks_update on public.tasks for update to authenticated using (created_by = auth.uid() or assignee_id = auth.uid() or public.is_admin(auth.uid()));
drop policy if exists tasks_delete on public.tasks;
create policy tasks_delete on public.tasks for delete to authenticated using (created_by = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists todos_read on public.todos;
create policy todos_read on public.todos for select to authenticated using (true);
drop policy if exists todos_insert on public.todos;
create policy todos_insert on public.todos for insert to authenticated with check (member_id = auth.uid());
drop policy if exists todos_update on public.todos;
create policy todos_update on public.todos for update to authenticated using (member_id = auth.uid());
drop policy if exists todos_delete on public.todos;
create policy todos_delete on public.todos for delete to authenticated using (member_id = auth.uid());

drop policy if exists activities_read on public.activities;
create policy activities_read on public.activities for select to authenticated using (true);
drop policy if exists activities_insert on public.activities;
create policy activities_insert on public.activities for insert to authenticated with check (member_id = auth.uid());
drop policy if exists activities_delete on public.activities;
create policy activities_delete on public.activities for delete to authenticated using (member_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists events_read on public.events;
create policy events_read on public.events for select to authenticated using (true);
drop policy if exists events_insert on public.events;
-- üye kendi etkinliğini ekler; yönetici başkaları ve tüm ekip (NULL) için plan yapabilir
create policy events_insert on public.events for insert to authenticated with check (member_id = auth.uid() or public.is_admin(auth.uid()));
drop policy if exists events_update on public.events;
create policy events_update on public.events for update to authenticated using (member_id = auth.uid() or public.is_admin(auth.uid()));
drop policy if exists events_delete on public.events;
create policy events_delete on public.events for delete to authenticated using (member_id = auth.uid() or public.is_admin(auth.uid()));

-- Belgeler: meta veri herkese (kilit görünür), içerik korumalı
drop policy if exists documents_read on public.documents;
create policy documents_read on public.documents for select to authenticated using (true);
drop policy if exists documents_insert on public.documents;
create policy documents_insert on public.documents for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists documents_update on public.documents;
create policy documents_update on public.documents for update to authenticated using (owner_id = auth.uid() or public.is_admin(auth.uid()));
drop policy if exists documents_delete on public.documents;
create policy documents_delete on public.documents for delete to authenticated using (owner_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists bodies_read on public.document_bodies;
create policy bodies_read on public.document_bodies for select to authenticated using (public.can_view_document(doc_id, auth.uid()));
drop policy if exists bodies_insert on public.document_bodies;
create policy bodies_insert on public.document_bodies for insert to authenticated with check (exists (select 1 from public.documents d where d.id = doc_id and d.owner_id = auth.uid()));
drop policy if exists bodies_update on public.document_bodies;
create policy bodies_update on public.document_bodies for update to authenticated using (public.can_view_document(doc_id, auth.uid()));
drop policy if exists bodies_delete on public.document_bodies;
create policy bodies_delete on public.document_bodies for delete to authenticated using (exists (select 1 from public.documents d where d.id = doc_id and (d.owner_id = auth.uid() or public.is_admin(auth.uid()))));

-- ============ STORAGE ============
insert into storage.buckets (id, name, public) values ('documents', 'documents', false)
on conflict (id) do nothing;

drop policy if exists "doc_files_read" on storage.objects;
create policy "doc_files_read" on storage.objects for select to authenticated using (
  bucket_id = 'documents'
  and case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.can_view_document(((storage.foldername(name))[1])::uuid, auth.uid())
    else false end
);

drop policy if exists "doc_files_upload" on storage.objects;
create policy "doc_files_upload" on storage.objects for insert to authenticated with check (
  bucket_id = 'documents'
  and case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then exists (select 1 from public.documents d where d.id::text = (storage.foldername(name))[1] and d.owner_id = auth.uid())
    else false end
);

drop policy if exists "doc_files_delete" on storage.objects;
create policy "doc_files_delete" on storage.objects for delete to authenticated using (
  bucket_id = 'documents'
  and case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then exists (select 1 from public.documents d where d.id::text = (storage.foldername(name))[1] and (d.owner_id = auth.uid() or public.is_admin(auth.uid())))
    else false end
);

-- ============ REALTIME ============
do $$
declare t text;
begin
  foreach t in array array['profiles','roles','invitations','tasks','todos','activities','events','documents','document_bodies']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when others then null;
    end;
  end loop;
end $$;

-- ============ VARSAYILAN ROLLER ============
insert into public.roles (name, color, is_system, is_admin) values
  ('Yönetici', '#4f46e5', true, true),
  ('Proje Yöneticisi', '#0891b2', true, false),
  ('Çalışan', '#059669', true, false),
  ('Stajyer', '#d97706', true, false)
on conflict (name) do nothing;

-- ============ PROJELER (başlıklı çalışma alanları) ============
-- Örn. "Bahçelievler Okul Projesi" — dosyalar projeye ait olur, null = Genel
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  color text not null default '#4f46e5',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.projects enable row level security;

drop policy if exists projects_read on public.projects;
create policy projects_read on public.projects for select to authenticated using (true);
drop policy if exists projects_insert on public.projects;
create policy projects_insert on public.projects for insert to authenticated with check (created_by = auth.uid());
drop policy if exists projects_update on public.projects;
create policy projects_update on public.projects for update to authenticated using (created_by = auth.uid() or public.is_admin(auth.uid()));
drop policy if exists projects_delete on public.projects;
create policy projects_delete on public.projects for delete to authenticated using (created_by = auth.uid() or public.is_admin(auth.uid()));

alter table public.documents add column if not exists project_id uuid references public.projects(id) on delete set null;
create index if not exists idx_documents_project on public.documents(project_id);

do $$
begin
  begin
    alter publication supabase_realtime add table public.projects;
  exception when others then null;
  end;
end $$;

-- ============ MESAJLAR (genel duyuru + özel yazışma) ============
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid references public.profiles(id) on delete cascade, -- null = Genel (herkese açık)
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists idx_messages_created on public.messages (created_at desc);
create index if not exists idx_messages_recipient on public.messages (recipient_id, created_at desc);
alter table public.messages enable row level security;
drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages for select to authenticated using (
  recipient_id is null or sender_id = auth.uid() or recipient_id = auth.uid()
);
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated with check (sender_id = auth.uid());
drop policy if exists messages_delete on public.messages;
create policy messages_delete on public.messages for delete to authenticated using (
  sender_id = auth.uid() or public.is_admin(auth.uid())
);

-- ============ TOPLANTILAR (canlı WebRTC odası) ============
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Toplantı',
  started_by uuid not null references public.profiles(id) on delete cascade,
  last_ping timestamptz not null default now(), -- canlılık göstergesi (30 sn'de bir)
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.meetings enable row level security;
drop policy if exists meetings_read on public.meetings;
create policy meetings_read on public.meetings for select to authenticated using (true);
drop policy if exists meetings_insert on public.meetings;
create policy meetings_insert on public.meetings for insert to authenticated with check (started_by = auth.uid());
drop policy if exists meetings_update on public.meetings;
create policy meetings_update on public.meetings for update to authenticated
  using (started_by = auth.uid() or public.is_admin(auth.uid()))
  with check (started_by = auth.uid() or public.is_admin(auth.uid()));

do $$
begin
  begin
    alter publication supabase_realtime add table public.messages;
  exception when others then null;
  end;
  begin
    alter publication supabase_realtime add table public.meetings;
  exception when others then null;
  end;
end $$;
