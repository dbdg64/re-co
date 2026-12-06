import { randomBytes } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { dev } from '$app/env';
import { BLOB_READ_WRITE_TOKEN } from '$app/env/private';

const MAX_BYTES = 3 * 1024 * 1024;
const ALLOWED = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/avif', '.avif']
]);

export class ImageError extends Error {}

/** Reads the file signature so a renamed text file cannot pass as an image. */
async function sniffType(file: File): Promise<string | null> {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const ascii = (offset: number, text: string) =>
    [...text].every((char, index) => bytes[offset + index] === char.charCodeAt(0));

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value)) {
    return 'image/png';
  }
  if (ascii(0, 'RIFF') && ascii(8, 'WEBP')) return 'image/webp';
  if (ascii(4, 'ftyp') && (ascii(8, 'avif') || ascii(8, 'avis'))) return 'image/avif';
  return null;
}

function filenameFor(type: string): string {
  const extension = ALLOWED.get(type);
  return `products/${Date.now().toString(36)}-${randomBytes(6).toString('hex')}${extension}`;
}

/**
 * Stores an uploaded product photo. Vercel Blob in production; a local
 * `static/uploads` folder in development when no Blob token is configured.
 */
export async function saveProductImage(file: unknown): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;

  if (file.size > MAX_BYTES) {
    throw new ImageError('The image must be smaller than 3 MB.');
  }

  const type = await sniffType(file);
  if (!type || !ALLOWED.has(type)) {
    throw new ImageError('Use a real JPG, PNG, WebP or AVIF image.');
  }

  const pathname = filenameFor(type);

  if (BLOB_READ_WRITE_TOKEN) {
    const { put } = await import('@vercel/blob');
    const blob = await put(pathname, file, {
      access: 'public',
      token: BLOB_READ_WRITE_TOKEN,
      addRandomSuffix: false,
      contentType: type
    });
    return blob.url;
  }

  if (!dev) {
    throw new ImageError('Image storage is not configured.');
  }

  const directory = join(process.cwd(), 'static', 'uploads');
  await mkdir(directory, { recursive: true });
  const filename = pathname.split('/').pop() ?? pathname;
  await writeFile(join(directory, filename), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${filename}`;
}

/** Removes a previously uploaded photo when its product is deleted. */
export async function deleteProductImage(url: string | null | undefined): Promise<void> {
  if (!url) return;

  if (BLOB_READ_WRITE_TOKEN && /^https:\/\/[^/]+\.blob\.vercel-storage\.com\//.test(url)) {
    const { del } = await import('@vercel/blob');
    await del(url, { token: BLOB_READ_WRITE_TOKEN }).catch(() => {
      // The product is already gone; an orphaned blob is not worth failing over.
    });
    return;
  }

  if (dev && url.startsWith('/uploads/')) {
    await unlink(join(process.cwd(), 'static', url)).catch(() => {
      // Already removed or not a local upload.
    });
  }
}
