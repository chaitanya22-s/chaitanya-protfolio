import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { MAX_IMAGE_BYTES, MAX_PDF_BYTES, UPLOADS_DIR } from './config.js';
import { db } from './db.js';

export type FileKind = 'portrait' | 'project_image' | 'certificate_image' | 'certificate_pdf';

export interface VerifiedFileInfo {
  mimeType: string;
  extension: string;
  kind: 'image' | 'pdf';
}

// Inspect file magic bytes directly (never trust client Content-Type or filename extension)
export function detectVerifiedFileType(buffer: Buffer): VerifiedFileInfo | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: '.png', kind: 'image' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: '.jpg', kind: 'image' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: '.webp', kind: 'image' };
  }

  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { mimeType: 'application/pdf', extension: '.pdf', kind: 'pdf' };
  }

  return null;
}

export function sanitizeOriginalName(name: string): string {
  const base = path.basename(name).replace(/[^\w.\- ]+/g, '_').trim();
  return (base || 'file').slice(0, 120);
}

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
});

export const certificateUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PDF_BYTES, files: 1 },
});

export function saveVerifiedFile(params: {
  buffer: Buffer;
  originalName: string;
  allowPdf: boolean;
  fileKindForImage: Exclude<FileKind, 'certificate_pdf'>;
}) {
  const detected = detectVerifiedFileType(params.buffer);
  if (!detected) {
    throw new Error('Unsupported file format. Only PNG, JPG, WebP' + (params.allowPdf ? ', or PDF' : '') + ' files are allowed.');
  }
  if (detected.kind === 'pdf' && !params.allowPdf) {
    throw new Error('Only PNG, JPG, or WebP images are permitted here.');
  }
  if (detected.kind === 'image' && params.buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds the 5 MB size limit.');
  }
  if (detected.kind === 'pdf' && params.buffer.length > MAX_PDF_BYTES) {
    throw new Error('PDF exceeds the 10 MB size limit.');
  }

  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const id = crypto.randomUUID();
  const storedName = `${id}${detected.extension}`;
  const fullPath = path.join(UPLOADS_DIR, storedName);
  fs.writeFileSync(fullPath, params.buffer, { mode: 0o600 });

  const safeName = sanitizeOriginalName(params.originalName);
  const kind: FileKind = detected.kind === 'pdf' ? 'certificate_pdf' : params.fileKindForImage;

  db.prepare(
    `INSERT INTO files (id, stored_name, original_name, mime_type, byte_size, kind, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, storedName, safeName, detected.mimeType, params.buffer.length, kind, new Date().toISOString());

  return {
    id,
    originalName: safeName,
    mimeType: detected.mimeType,
    byteSize: params.buffer.length,
    kind,
    url: `/api/files/${id}`,
  };
}

export function deleteStoredFileIfUnused(fileId: string | null | undefined) {
  if (!fileId) return;
  const inSettings = db.prepare(`SELECT 1 FROM site_settings WHERE portrait_file_id = ?`).get(fileId);
  const inProjects = db.prepare(`SELECT 1 FROM projects WHERE image_file_id = ?`).get(fileId);
  const inAchievements = db.prepare(`SELECT 1 FROM achievements WHERE certificate_file_id = ?`).get(fileId);
  if (inSettings || inProjects || inAchievements) return;

  const row = db.prepare(`SELECT stored_name FROM files WHERE id = ?`).get(fileId) as
    | { stored_name: string }
    | undefined;
  if (!row) return;

  const safeStored = path.basename(row.stored_name);
  const fullPath = path.join(UPLOADS_DIR, safeStored);
  try {
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
  } catch {
    // Non-fatal cleanup error
  }
  db.prepare(`DELETE FROM files WHERE id = ?`).run(fileId);
}
