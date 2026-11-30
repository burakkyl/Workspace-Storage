import { describe, expect, it } from 'vitest';
import {
  formatSize,
  initials,
  isToday,
  randomInviteCode,
  relativeTime,
  supabaseErrorMessage,
} from '@/lib/utils';

describe('initials', () => {
  it('ad ve soyadın baş harflerini alır', () => {
    expect(initials('Burak Kaylı')).toBe('BK');
    expect(initials('ayşe nur demir')).toBe('AD');
  });

  it('tek kelimede ilk iki harfi alır', () => {
    expect(initials('Burak')).toBe('BU');
  });

  it('boş girdide ? döner', () => {
    expect(initials('   ')).toBe('?');
  });
});

describe('formatSize', () => {
  it('birimleri doğru seçer', () => {
    expect(formatSize(0)).toBe('—');
    expect(formatSize(900)).toBe('900 B');
    expect(formatSize(2048)).toBe('2 KB');
    expect(formatSize(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});

describe('relativeTime', () => {
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

  it('dakika/saat/gün ölçeğini kullanır', () => {
    expect(relativeTime(ago(30 * 1000))).toBe('az önce');
    expect(relativeTime(ago(5 * 60 * 1000))).toBe('5 dakika önce');
    expect(relativeTime(ago(3 * 60 * 60 * 1000))).toBe('3 saat önce');
    expect(relativeTime(ago(2 * 24 * 60 * 60 * 1000))).toBe('2 gün önce');
  });
});

describe('isToday', () => {
  it('bugünü ayırt eder', () => {
    expect(isToday(new Date().toISOString())).toBe(true);
    expect(isToday(new Date('2000-01-01T10:00:00Z').toISOString())).toBe(false);
  });
});

describe('randomInviteCode', () => {
  it('XXXX-XXXX biçiminde ve karışmayan karakterlerden üretir', () => {
    const code = randomInviteCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });

  it('büyük örneklemde tekrar etmez', () => {
    const codes = new Set(Array.from({ length: 200 }, () => randomInviteCode()));
    expect(codes.size).toBeGreaterThan(190);
  });
});

describe('supabaseErrorMessage', () => {
  it('bilinen hataları Türkçeleştirir', () => {
    expect(supabaseErrorMessage(new Error('Invalid login credentials'))).toBe(
      'E-posta veya şifre hatalı.',
    );
    expect(supabaseErrorMessage({ message: 'User already registered' })).toContain('zaten kayıtlı');
  });

  it('rate limit hatasını yakalar', () => {
    expect(supabaseErrorMessage({ message: 'email rate limit exceeded' })).toContain(
      'Çok fazla deneme',
    );
  });

  it('bilinmeyen girdide genel mesaj döner', () => {
    expect(supabaseErrorMessage(null)).toBe('Bir şeyler ters gitti. Tekrar deneyin.');
  });
});
