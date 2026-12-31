import { afterEach, beforeEach, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SWRConfig } from 'swr';
import type { ReactElement } from 'react';
import { AxiosError } from 'axios';
import http from '@/shared/api/http';
import * as auth from '@/features/auth/model/auth-context';
import type { User } from '@/entities/user/model/types';

export const router = { push: vi.fn(), replace: vi.fn() };
export const route = { params: {} as Record<string, string>, search: '' };

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useParams: () => route.params,
  usePathname: () => '/tasks',
  useSearchParams: () => new URLSearchParams(route.search),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// Only replace the transport. Keep the actual API clients, interceptors and SWR.
type Reply = { data: unknown; status: number };
const replies = new Map<string, Reply>();
const unexpected: string[] = [];
const originalAdapter = http.defaults.adapter;
export const requests =
  vi.fn<(route: string, body: unknown, params: unknown) => void>();
export function reply(route: string, data: unknown, status = 200) {
  replies.set(route, { data, status });
}

beforeEach(() => {
  vi.clearAllMocks();
  route.params = {};
  route.search = '';
  sessionStorage.clear();
  replies.clear();
  unexpected.length = 0;
  http.defaults.adapter = async (config) => {
    const key = config.method?.toUpperCase() + ' ' + config.url;
    const body =
      typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
    requests(key, body, config.params);
    const response = replies.get(key);
    if (!response) {
      unexpected.push(key);
      throw new Error('Unexpected API request: ' + key);
    }
    const result = {
      config,
      status: response.status,
      statusText: '',
      headers: {},
      data: await response.data,
    };
    if (response.status >= 400)
      throw new AxiosError('Request failed', undefined, config, undefined, result);
    return result;
  };
});

afterEach(() => {
  http.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  expect(unexpected).toEqual([]);
});

export const logout = vi.fn(async () => {});
export function mount(view: ReactElement, user: User | null = null) {
  vi.spyOn(auth, 'useAuth').mockReturnValue({
    user,
    loading: false,
    logout,
    login: vi.fn(),
    register: vi.fn(),
    refetch: vi.fn(),
  });
  const cache = new Map();
  render(
    <SWRConfig
      value={{
        provider: () => cache,
        shouldRetryOnError: false,
        revalidateOnFocus: false,
      }}
    >
      {view}
    </SWRConfig>,
  );
  return userEvent.setup();
}

export const button = (name: string | RegExp) => screen.getByRole('button', { name });
