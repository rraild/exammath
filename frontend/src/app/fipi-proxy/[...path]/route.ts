import type { NextRequest } from 'next/server';

const ORIGIN = 'https://ege.fipi.ru';
const MAX_BYTES = 5 * 1024 * 1024;
const IMAGES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/svg+xml',
  'image/bmp',
]);

export async function GET(request: NextRequest) {
  const path = request.nextUrl.pathname.slice('/fipi-proxy'.length);
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
    return new Response(null, { status: 400 });
  }
  const url = new URL(path, ORIGIN);
  url.search = request.nextUrl.search;
  if (url.origin !== ORIGIN) return new Response(null, { status: 403 });

  try {
    const response = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
      headers: { Accept: 'image/*' },
    });
    const type = response.headers
      .get('content-type')
      ?.split(';')[0]
      .trim()
      .toLowerCase();
    if (!response.ok || !response.body || !type || !IMAGES.has(type)) {
      await response.body?.cancel();
      return new Response(null, { status: response.status === 404 ? 404 : 502 });
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      chunks.push(new Uint8Array(value));
    }
    return new Response(new Blob(chunks, { type }), {
      headers: {
        'Cache-Control': 'public, max-age=86400',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
