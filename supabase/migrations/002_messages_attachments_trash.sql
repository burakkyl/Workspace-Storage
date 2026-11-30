-- ============================================================================
-- 002 — Mesaj ekleri, "yazıyor…" durumu, okundu bilgisi ve belge çöp kutusu
-- ----------------------------------------------------------------------------
-- Supabase SQL Editor'de bir kez çalıştırın (001'den sonra).
-- Idempotent.
-- ============================================================================

-- ------------------------------------------------------- 1) MESAJ EKLERİ
alter table public.messages
  add column if not exists attachment_doc_id uuid
    references public.documents(id) on delete set null;

comment on column public.messages.attachment_doc_id is
  'Mesaja eklenen belge; erişim kuralları belge üzerinden uygulanır.';

create index if not exists idx_messages_attachment on public.messages(attachment_doc_id);

-- ------------------------------------------------------- 2) OKUNDU / YAZIYOR
-- Yazışma bazlı okundu işareti (cihaz bazlı localStorage yerine ekip geneli).
create table if not exists public.message_reads (
  member_id uuid not null references public.profiles(id) on delete cascade,
  peer_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (member_id, peer_id)
);

alter table public.message_reads enable row level security;

drop policy if exists message_reads_read on public.message_reads;
create policy message_reads_read on public.message_reads
  for select to authenticated using (true);

drop policy if exists message_reads_upsert on public.message_reads;
create policy message_reads_upsert on public.message_reads
  for insert to authenticated with check (member_id = auth.uid());

drop policy if exists message_reads_update on public.message_reads;
create policy message_reads_update on public.message_reads
  for update to authenticated using (member_id = auth.uid())
  with check (member_id = auth.uid());

-- "yazıyor…" göstergesi: presence kanalı üzerinden taşınır (tablo gerekmez).

-- ------------------------------------------------------- 3) BELGE ÇÖP KUTUSU
-- Silme artık geri alınabilir: 30 gün çöp kutusunda bekler, sonra storage +
-- satır temizlenir. (Zamanlanmış temizlik: Supabase Cron / pg_cron örneği altta.)
alter table public.documents
  add column if not exists trashed_at timestamptz,
  add column if not exists trashed_by uuid references public.profiles(id) on delete set null;

create index if not exists idx_documents_trashed on public.documents(trashed_at)
  where trashed_at is not null;

-- Görünür belge kuralı: çöp kutusundakiler normal listelerde DÖNMEZ.
drop policy if exists documents_read on public.documents;
create policy documents_read on public.documents
  for select to authenticated
  using (
    public.can_view_document(id, auth.uid())
    and (
      trashed_at is null
      or trashed_by = auth.uid()
      or public.is_admin(auth.uid())
    )
  );

-- Çöp kutusuna taşıma / geri alma yetkisi: sahip veya yönetici
drop policy if exists documents_update on public.documents;
create policy documents_update on public.documents
  for update to authenticated
  using (owner_id = auth.uid() or public.is_admin(auth.uid()))
  with check (owner_id = auth.uid() or public.is_admin(auth.uid()));

-- ------------------------------------------------------- 4) ZAMANLANMIŞ TEMİZLİK
-- 30 günden eski çöpleri kalıcı siler. pg_cron varsa günlük çalıştırın:
--   select cron.schedule('purge-documents', '0 3 * * *',
--     $$select public.purge_trashed_documents()$$);
create or replace function public.purge_trashed_documents(days int default 30)
returns int language plpgsql security definer set search_path = public as $$
declare
  removed int := 0;
begin
  delete from public.documents
   where trashed_at is not null
     and trashed_at < now() - make_interval(days => days);
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function public.purge_trashed_documents(int) from public;
grant execute on function public.purge_trashed_documents(int) to service_role;
