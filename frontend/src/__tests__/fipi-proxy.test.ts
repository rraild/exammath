// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/fipi-proxy/[...path]/route';

const request = new NextRequest('https://example.org/fipi-proxy/formula.png?id=7');
afterEach(() => {
  vi.unstubAllGlobals();
});

it('forwards image queries to a fixed origin without redirects', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      new Response('image', { headers: { 'Content-Type': 'image/png' } }),
    );
  vi.stubGlobal('fetch', fetcher);
  const response = await GET(request);
  expect(fetcher.mock.calls[0][0].href).toBe('https://ege.fipi.ru/formula.png?id=7');
  expect(fetcher.mock.calls[0][1].redirect).toBe('error');
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  expect(await response.text()).toBe('image');
});

it.each([
  ['text/html', 1, 502],
  ['image/png', 5 * 1024 * 1024 + 1, 413],
] as const)('rejects invalid upstream content %s', async (type, size, status) => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        new Response(new Uint8Array(size), { headers: { 'Content-Type': type } }),
      ),
  );
  expect((await GET(request)).status).toBe(status);
});
