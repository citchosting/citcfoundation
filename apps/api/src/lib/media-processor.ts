import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { loadConfig } from '@citcf/config';

export type DetectedFileType =
  | { kind: 'IMAGE'; mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; ext: 'jpg' | 'png' | 'webp' }
  | { kind: 'PDF'; mimeType: 'application/pdf'; ext: 'pdf' };

const MAX_PIXEL_DIMENSION = 10000;
const MAX_TOTAL_PIXELS = 80_000_000;

export function detectMagicBytes(buffer: Buffer): DetectedFileType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { kind: 'IMAGE', mimeType: 'image/jpeg', ext: 'jpg' };
  }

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
    return { kind: 'IMAGE', mimeType: 'image/png', ext: 'png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { kind: 'IMAGE', mimeType: 'image/webp', ext: 'webp' };
  }

  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { kind: 'PDF', mimeType: 'application/pdf', ext: 'pdf' };
  }

  return null;
}

export interface ProcessedMediaResult {
  filename: string;
  kind: 'IMAGE' | 'PDF';
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  variants: Record<string, string>;
}

export async function processAndSaveUpload(buffer: Buffer): Promise<ProcessedMediaResult> {
  const detected = detectMagicBytes(buffer);
  if (!detected) {
    throw new Error('UNSUPPORTED_FILE_TYPE: Only JPG, PNG, WebP images and PDFs are allowed');
  }

  const config = loadConfig();
  const baseDir = config.UPLOAD_DIR;
  const originalsDir = join(baseDir, 'originals');
  const publicDir = join(baseDir, 'public');
  await mkdir(originalsDir, { recursive: true });
  await mkdir(publicDir, { recursive: true });

  const id = randomUUID();

  if (detected.kind === 'PDF') {
    const filename = `${id}.pdf`;
    await writeFile(join(publicDir, filename), buffer);
    return {
      filename,
      kind: 'PDF',
      mimeType: detected.mimeType,
      sizeBytes: buffer.length,
      width: null,
      height: null,
      variants: { pdf: `/uploads/${filename}` },
    };
  }

  // Image: inspect metadata & enforce pixel limits
  const image = sharp(buffer, { limitInputPixels: MAX_TOTAL_PIXELS });
  const meta = await image.metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;

  if (!width || !height || width > MAX_PIXEL_DIMENSION || height > MAX_PIXEL_DIMENSION) {
    throw new Error(
      `IMAGE_DIMENSIONS_EXCEEDED: Image must be between 1x1 and ${MAX_PIXEL_DIMENSION}x${MAX_PIXEL_DIMENSION} pixels`,
    );
  }

  // Save private original (never served publicly)
  const originalFilename = `${id}.${detected.ext}`;
  await writeFile(join(originalsDir, originalFilename), buffer);

  // Create EXIF-stripped WebP variants (rotate() applies EXIF orientation then strips metadata)
  const basePipeline = sharp(buffer, { limitInputPixels: MAX_TOTAL_PIXELS }).rotate();

  const sizes: Array<{ key: 'thumb' | 'medium' | 'large'; width: number; quality: number }> = [
    { key: 'thumb', width: 320, quality: 78 },
    { key: 'medium', width: 800, quality: 82 },
    { key: 'large', width: 1600, quality: 84 },
  ];

  const variants: Record<string, string> = {};
  for (const s of sizes) {
    const outName = `${id}-${s.key}.webp`;
    await basePipeline
      .clone()
      .resize({ width: s.width, withoutEnlargement: true })
      .webp({ quality: s.quality })
      .toFile(join(publicDir, outName));
    variants[s.key] = `/uploads/${outName}`;
  }

  return {
    filename: originalFilename,
    kind: 'IMAGE',
    mimeType: detected.mimeType,
    sizeBytes: buffer.length,
    width,
    height,
    variants,
  };
}

export async function removeMediaFiles(
  filename: string,
  variants: Record<string, unknown>,
): Promise<void> {
  const config = loadConfig();
  const baseDir = config.UPLOAD_DIR;
  const targets = [join(baseDir, 'originals', filename)];

  for (const val of Object.values(variants)) {
    if (typeof val === 'string' && val.startsWith('/uploads/')) {
      targets.push(join(baseDir, 'public', val.replace('/uploads/', '')));
    }
  }

  await Promise.all(
    targets.map(async (p) => {
      try {
        await unlink(p);
      } catch {
        // ignore missing files
      }
    }),
  );
}
