-- ============================================================================
-- 001 — Belge gizliliği, yükleme limitleri ve performans
-- ----------------------------------------------------------------------------
-- Supabase SQL Editor'de (veya `supabase db push`) bir kez çalıştırın.
-- Idempotent: tekrar çalıştırmak güvenlidir.
--
-- ⚠️ Davranış değişikliği: erişim hakkı olmayan belgeler artık listede
--    GÖRÜNMEZ (önceden adı/boyutu/sahibi herkese açıktı). Arayüz metinleri bu
--    değişikliğe göre güncellendi.
-- ============================================================================

-- ---------------------------------------------------------------- 1) BELGELER
-- Eski kural: `documents_read using (true)` → kilitli belgenin ADI, BOYUTU ve
-- SAHİBİ tüm ekibe açıktı; yalnızca gövde korunuyordu.
-- Yeni kural: yalnızca sahibi, yönetici ve izinli roller belgeyi görür.
drop policy if exists documents_read on public.documents;
create policy documents_read on public.documents
  for select to authenticated
  using (public.can_view_document(id, auth.uid()));

-- ---------------------------------------------------------------- 2) STORAGE
-- Boyut ve tür sınırı sunucuda da uygulanır (istemci kontrolü tek başına yetmez).
update storage.buckets
   set file_size_limit = 26214400, -- 25 MB
       allowed_mime_types = array[
         'application/pdf',
         'text/plain',
         'text/markdown',
         'text/csv',
         'application/msword',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
         'application/vnd.ms-excel',
         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
         'application/vnd.ms-powerpoint',
         'application/vnd.openxmlformats-officedocument.presentationml.presentation',
         'application/vnd.oasis.opendocument.text',
         'application/vnd.oasis.opendocument.spreadsheet',
         'image/png',
         'image/jpeg',
         'image/webp',
         'image/gif',
         'image/svg+xml',
         'application/zip',
         'application/acad',
         'application/x-acad',
         'image/vnd.dwg',
         'image/vnd.dxf',
         'model/gltf-binary'
       ]
 where id = 'documents';

-- ---------------------------------------------------------------- 3) DAVETLER
-- Katılım kodları yalnızca yöneticiler ve kodu üreten kişi tarafından
-- listelenebilsin. `check_invite_code` / `claim_invite` SECURITY DEFINER
-- olduğu için kod doğrulama ve kodla katılma akışı etkilenmez.
drop policy if exists invitations_read on public.invitations;
create policy invitations_read on public.invitations
  for select to authenticated
  using (public.is_admin(auth.uid()) or invited_by = auth.uid());

-- ---------------------------------------------------------------- 4) İNDEKSLER
-- Realtime yenilemeleri ve mesaj/görev listeleri için.
create index if not exists idx_messages_created_at on public.messages(created_at desc);
create index if not exists idx_messages_recipient on public.messages(recipient_id, created_at desc);
create index if not exists idx_meetings_last_ping on public.meetings(last_ping desc);
create index if not exists idx_documents_created_at on public.documents(created_at desc);
create index if not exists idx_documents_project on public.documents(project_id);
create index if not exists idx_invitations_code on public.invitations(code);
create index if not exists idx_activities_created_at on public.activities(created_at desc);
create index if not exists idx_tasks_status on public.tasks(status);

-- ---------------------------------------------------------------- 5) DOĞRULAMA
-- Erişim hakkı olmayan bir belge artık dönmemeli:
--   select count(*) from public.documents
--    where not public.can_view_document(id, auth.uid());
--   → beklenen: 0
