/** Yükleme kuralları — istemci ve sunucu tarafı aynı sınırları kullanır. */

/** Bucket'taki `file_size_limit` ile aynı olmalı (supabase/schema.sql). */
export const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

/** Bucket'taki `allowed_mime_types` ile aynı olmalı (supabase/schema.sql). */
export const RAW_ALLOWED_MIME_TYPES = [
  // belgeler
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
  // görsel
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  // arşiv
  'application/zip',
  // AutoCAD / 3B (OneDrive'dan aktarılanlar)
  'application/acad',
  'application/x-acad',
  'image/vnd.dwg',
  'image/vnd.dxf',
  'model/gltf-binary',
];

/** Uzantı → MIME eşlemesi. Tarayıcı bazen boş/dotless MIME döner. */
const EXT_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  txt: 'text/plain',
  md: 'text/markdown',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  zip: 'application/zip',
  dwg: 'image/vnd.dwg',
  dxf: 'image/vnd.dxf',
  glb: 'model/gltf-binary',
};

export function extensionOf(name: string): string {
  const clean = name.trim().toLowerCase();
  const i = clean.lastIndexOf('.');
  return i > 0 && i < clean.length - 1 ? clean.slice(i + 1) : '';
}

/**
 * Dosya MIME'ını güvenilir biçimde çözer: tarayıcının verdiği değer
 * boş/genel (`application/octet-stream`) ise uzantıdan türetir.
 */
export function resolveMimeType(name: string, declared?: string): string {
  const d = (declared ?? '').split(';')[0].trim().toLowerCase();
  if (d && d !== 'application/octet-stream') return d;
  return EXT_MIME[extensionOf(name)] ?? 'application/octet-stream';
}

export function isAllowedMimeType(mime: string): boolean {
  return RAW_ALLOWED_MIME_TYPES.includes(mime);
}

/**
 * Storage yolunda kullanılacak güvenli dosya adı.
 * Yol ayırıcıları, `..`, kontrol karakterleri ve baştaki noktalar temizlenir.
 */
export function safeFileName(name: string, fallback = 'dosya'): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/]/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/^[.\s]+/, '')
    .trim()
    .slice(0, 120);
  return cleaned || fallback;
}

/** Kullanıcıya gösterilecek hata; geçerliyse null. */
export function validateUpload(
  name: string,
  size: number,
  declaredMime?: string,
): string | null {
  if (!name.trim()) return 'Dosya adı boş olamaz.';
  if (size <= 0) return 'Boş dosya yüklenemez.';
  if (size > MAX_FILE_BYTES)
    return `Dosya çok büyük (en fazla ${MAX_FILE_BYTES / (1024 * 1024)} MB).`;
  const mime = resolveMimeType(name, declaredMime);
  if (!isAllowedMimeType(mime))
    return 'Bu dosya türü desteklenmiyor. PDF, Office, görsel, ZIP veya DWG/DXF yükleyin.';
  return null;
}
