import { describe, expect, it } from 'vitest';
import { canManageDoc, canViewDoc } from '@/lib/permissions';

const owner = { id: 'owner-1' };
const member = { id: 'member-1' };
const adminRole = { id: 'role-admin', is_admin: true };
const employeeRole = { id: 'role-employee', is_admin: false };
const internRole = { id: 'role-intern', is_admin: false };

const doc = (over: Partial<{ owner_id: string; allowed_role_ids: string[] }> = {}) => ({
  owner_id: 'owner-1',
  allowed_role_ids: [] as string[],
  ...over,
});

describe('canViewDoc', () => {
  it('profil veya rol yoksa erişim vermez', () => {
    expect(canViewDoc(doc(), null, employeeRole)).toBe(false);
    expect(canViewDoc(doc(), member, null)).toBe(false);
  });

  it('sahip her zaman görür', () => {
    expect(canViewDoc(doc({ allowed_role_ids: ['role-intern'] }), owner, employeeRole)).toBe(
      true,
    );
  });

  it('yönetici her belgeyi görür', () => {
    expect(canViewDoc(doc({ allowed_role_ids: ['role-intern'] }), member, adminRole)).toBe(
      true,
    );
  });

  it('rol listesi boşsa belge tüm ekibe açıktır', () => {
    expect(canViewDoc(doc({ allowed_role_ids: [] }), member, employeeRole)).toBe(true);
  });

  it('rol listesi doluysa yalnızca listedeki roller görür', () => {
    const d = doc({ allowed_role_ids: ['role-employee'] });
    expect(canViewDoc(d, member, employeeRole)).toBe(true);
    expect(canViewDoc(d, member, internRole)).toBe(false);
  });

  it('allowed_role_ids tanımsızsa açık kabul eder (eski kayıtlar)', () => {
    const d = { owner_id: 'owner-1' } as unknown as { owner_id: string; allowed_role_ids: string[] };
    expect(canViewDoc(d, member, internRole)).toBe(true);
  });
});

describe('canManageDoc', () => {
  it('yalnızca sahip ve yönetici yönetir', () => {
    expect(canManageDoc(doc(), owner, employeeRole)).toBe(true);
    expect(canManageDoc(doc(), member, adminRole)).toBe(true);
    expect(canManageDoc(doc(), member, employeeRole)).toBe(false);
  });

  it('profil yoksa yönetim yok', () => {
    expect(canManageDoc(doc(), null, adminRole)).toBe(false);
  });
});
