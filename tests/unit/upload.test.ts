import { describe, expect, it } from 'vitest';
import {
  MAX_FILE_BYTES,
  extensionOf,
  isAllowedMimeType,
  resolveMimeType,
  safeFileName,
  validateUpload,
} from '@/lib/upload';

describe('extensionOf', () => {
  it('uzantıyı küçük harfle döner', () => {
    expect(extensionOf('Rapor.PDF')).toBe('pdf');
    expect(extensionOf('a.b.c.docx')).toBe('docx');
  });

  it('uzantısız ve gizli dosyalarda boş döner', () => {
    expect(extensionOf('README')).toBe('');
    expect(extensionOf('.env')).toBe('');
    expect(extensionOf('sondaki.')).toBe('');
  });
});

describe('resolveMimeType', () => {
  it('bildirilen MIME geçerliyse onu kullanır', () => {
    expect(resolveMimeType('x.png', 'image/png')).toBe('image/png');
  });

  it('boş veya octet-stream ise uzantıdan türetir', () => {
    expect(resolveMimeType('plan.dwg', 'application/octet-stream')).toBe('image/vnd.dwg');
    expect(resolveMimeType('tablo.xlsx', '')).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  });

  it('bilinmeyen uzantıda octet-stream döner', () => {
    expect(resolveMimeType('bilinmeyen.xyz', '')).toBe('application/octet-stream');
  });
});

describe('isAllowedMimeType', () => {
  it('izinli türleri kabul eder', () => {
    expect(isAllowedMimeType('application/pdf')).toBe(true);
    expect(isAllowedMimeType('image/png')).toBe(true);
  });

  it('yürütülebilir ve bilinmeyen türleri reddeder', () => {
    expect(isAllowedMimeType('application/x-msdownload')).toBe(false);
    expect(isAllowedMimeType('text/html')).toBe(false);
    expect(isAllowedMimeType('application/octet-stream')).toBe(false);
  });
});

describe('safeFileName', () => {
  it('yol ayırıcılarını temizler', () => {
    expect(safeFileName('../../etc/passwd')).toBe('passwd');
    expect(safeFileName('klasör/dosya.pdf')).toBe('dosya.pdf');
    expect(safeFileName('C:\\Users\\x\\rapor.docx')).toBe('rapor.docx');
  });

  it('kontrol karakterleri ve baştaki noktaları temizler', () => {
    expect(safeFileName('..gizli.txt')).toBe('gizli.txt');
    expect(safeFileName('a\u0000b\u001f.pdf')).toBe('ab.pdf');
  });

  it('boş ada düşerse yedek ad kullanır', () => {
    expect(safeFileName('   ')).toBe('dosya');
    expect(safeFileName('...')).toBe('dosya');
  });

  it('çok uzun adları kısaltır', () => {
    const long = `${'a'.repeat(300)}.pdf`;
    expect(safeFileName(long).length).toBeLessThanOrEqual(120);
  });

  it('Türkçe karakterleri korur', () => {
    expect(safeFileName('Ödeme Şartları.pdf')).toBe('Ödeme Şartları.pdf');
  });
});

describe('validateUpload', () => {
  it('geçerli dosyada null döner', () => {
    expect(validateUpload('rapor.pdf', 1024, 'application/pdf')).toBeNull();
    expect(validateUpload('plan.dwg', 1024, '')).toBeNull();
  });

  it('boş ad ve boş dosyayı reddeder', () => {
    expect(validateUpload('  ', 10, 'application/pdf')).toBeTruthy();
    expect(validateUpload('a.pdf', 0, 'application/pdf')).toBeTruthy();
  });

  it('boyut sınırını uygular', () => {
    expect(validateUpload('a.pdf', MAX_FILE_BYTES + 1, 'application/pdf')).toContain('çok büyük');
    expect(validateUpload('a.pdf', MAX_FILE_BYTES, 'application/pdf')).toBeNull();
  });

  it('desteklenmeyen türü reddeder', () => {
    expect(validateUpload('kurulum.exe', 1024, 'application/x-msdownload')).toContain(
      'desteklenmiyor',
    );
    expect(validateUpload('sayfa.html', 1024, 'text/html')).toContain('desteklenmiyor');
  });

  it('MIME boşsa uzantıya göre karar verir', () => {
    expect(validateUpload('resim.png', 1024, '')).toBeNull();
    expect(validateUpload('script.sh', 1024, '')).toContain('desteklenmiyor');
  });
});
