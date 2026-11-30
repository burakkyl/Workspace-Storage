import type { DocMeta, Profile, Role } from '@/lib/types';

/**
 * Belge erişim kuralı — TEK kaynak.
 *
 * Öncelik sırası:
 *  1. Belge sahibi her zaman görür.
 *  2. Yönetici rolü her şeyi görür.
 *  3. `allowed_role_ids` boşsa belge tüm ekibe açıktır.
 *  4. Aksi halde yalnızca listelenen roller görür.
 *
 * Bu fonksiyon `src/lib/permissions.ts` içinde saf olarak durur (React bağımlılığı
 * yoktur) ve hem uygulama hem testler tarafından kullanılır. Supabase tarafındaki
 * `public.can_view_document()` aynı kuralı uygulamak zorundadır — ikisi birlikte
 * değiştirilmelidir.
 */
export function canViewDoc(
  doc: Pick<DocMeta, 'owner_id' | 'allowed_role_ids'>,
  profile: Pick<Profile, 'id'> | null,
  role: Pick<Role, 'is_admin' | 'id'> | null,
): boolean {
  if (!profile || !role) return false;
  if (doc.owner_id === profile.id) return true;
  if (role.is_admin) return true;
  const allowed = doc.allowed_role_ids ?? [];
  if (allowed.length === 0) return true;
  return allowed.includes(role.id);
}

/** Belgeyi yalnızca sahibi veya yönetici düzenleyebilir/silebilir. */
export function canManageDoc(
  doc: Pick<DocMeta, 'owner_id'>,
  profile: Pick<Profile, 'id'> | null,
  role: Pick<Role, 'is_admin'> | null,
): boolean {
  if (!profile) return false;
  if (doc.owner_id === profile.id) return true;
  return Boolean(role?.is_admin);
}
