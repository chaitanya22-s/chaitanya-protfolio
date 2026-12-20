import crypto from 'node:crypto';
import path from 'node:path';
import multer from 'multer';
import { MAX_IMAGE_BYTES, MAX_PDF_BYTES, SUPABASE_STORAGE_BUCKET } from './config.js';
import { ensureStorageBucket, requireSupabase } from './supabase.js';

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

export async function saveVerifiedFile(params: {
  buffer: Buffer;
  originalName: string;
  allowPdf: boolean;
  fileKindForImage: Exclude<FileKind, 'certificate_pdf'>;
}) {
  const detected = detectVerifiedFileType(params.buffer);
  if (!detected) {
    throw new Error(
      'Unsupported file format. Only PNG, JPG, WebP' +
        (params.allowPdf ? ', or PDF' : '') +
        ' files are allowed.'
    );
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

  const sb = requireSupabase();
  await ensureStorageBucket();

  const id = crypto.randomUUID();
  const storedName = `${id}${detected.extension}`;
  const safeName = sanitizeOriginalName(params.originalName);
  const kind: FileKind = detected.kind === 'pdf' ? 'certificate_pdf' : params.fileKindForImage;

  const { error: uploadErr } = await sb.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .upload(storedName, params.buffer, {
      contentType: detected.mimeType,
      upsert: false,
    });

  if (uploadErr) {
    throw new Error(`Supabase Storage upload failed: ${uploadErr.message}`);
  }

  const { error: dbErr } = await sb.from('files').insert({
    id,
    stored_name: storedName,
    original_name: safeName,
    mime_type: detected.mimeType,
    byte_size: params.buffer.length,
    kind,
    created_at: new Date().toISOString(),
  });

  if (dbErr) {
    // Roll back orphaned storage object
    await sb.storage.from(SUPABASE_STORAGE_BUCKET).remove([storedName]);
    throw new Error(`Failed to record file metadata in Supabase: ${dbErr.message}`);
  }

  return {
    id,
    originalName: safeName,
    mimeType: detected.mimeType,
    byteSize: params.buffer.length,
    kind,
    url: `/api/files/${id}`,
  };
}

export async function downloadStoredFileBuffer(storedName: string): Promise<Buffer> {
  const sb = requireSupabase();
  const safeStored = path.basename(storedName);
  const { data, error } = await sb.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .download(safeStored);

  if (error || !data) {
    throw new Error(error?.message || 'Stored file missing in Supabase Storage.');
  }
  const arrayBuf = await data.arrayBuffer();
  return Buffer.from(arrayBuf);
}

export async function deleteStoredFileIfUnused(fileId: string | null | undefined): Promise<void> {
  if (!fileId) return;
  const sb = requireSupabase();

  const [settingsRef, projectsRef, achRef] = await Promise.all([
    sb.from('site_settings').select('id').eq('portrait_file_id', fileId).maybeSingle(),
    sb.from('projects').select('id').eq('image_file_id', fileId).limit(1),
    sb.from('achievements').select('id').eq('certificate_file_id', fileId).limit(1),
  ]);

  if (settingsRef.data || (projectsRef.data?.length ?? 0) > 0 || (achRef.data?.length ?? 0) > 0) {
    return;
  }

  const { data: fileRow } = await sb
    .from('files')
    .select('stored_name')
    .eq('id', fileId)
    .maybeSingle();

  if (!fileRow) return;

  const safeStored = path.basename(fileRow.stored_name);
  await sb.storage.from(SUPABASE_STORAGE_BUCKET).remove([safeStored]);
  await sb.from('files').delete().eq('id', fileId);
}
