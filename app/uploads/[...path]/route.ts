import { readFile } from 'fs/promises';
import path from 'path';

// `next start` only serves public/ files that existed at build time; this serves later uploads.
const TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
};

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const root = path.join(process.cwd(), 'public', 'uploads');
  const file = path.join(root, ...(await params).path);
  const type = TYPES[path.extname(file).toLowerCase()];
  const notFound = new Response('Not found', { status: 404 });
  if (!type || !file.startsWith(root + path.sep)) return notFound;

  try {
    return new Response(new Uint8Array(await readFile(file)), {
      headers: {
        'Content-Type': type,
        'Cache-Control': 'public, max-age=31536000, immutable',
        // Stops scripts inside an uploaded SVG from running.
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch {
    return notFound;
  }
}
