import { button, reply, requests, router } from './support';
import { student, teacher } from './fixtures';
import { describe, it, expect, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSWRConfig } from 'swr';
import { AuthProvider, useAuth } from '@/features/auth/model/auth-context';
import { AuthForm } from '@/features/auth/ui/auth-form';
import http from '@/shared/api/http';

vi.mock('@/components/turnstile', () => ({
  TurnstileWidget: ({ onSuccess }: { onSuccess: (value: string) => void }) => (
    <button type="button" onClick={() => onSuccess('one-use-token')}>
      Проверка
    </button>
  ),
}));

function Session() {
  const { user, loading, logout, refetch } = useAuth();
  const { cache } = useSWRConfig();
  if (loading) return <p>Loading</p>;
  return (
    <>
      <p>{user?.username ?? 'Guest'}</p>
      <p>{cache.get('private')?.data ?? 'Empty'}</p>
      <button onClick={() => cache.set('private', { data: 'secret' })}>Cache</button>
      <button onClick={refetch}>Refresh</button>
      <button onClick={logout}>Logout</button>
    </>
  );
}

describe('Session and private cache', () => {
  it('restores a user and clears the private cache when the account changes', async () => {
    reply('GET /auth/me', student);
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <Session />
      </AuthProvider>,
    );
    await screen.findByText('vera');
    await user.click(button('Cache'));
    reply('GET /auth/me', { ...student });
    await user.click(button('Refresh'));
    expect(await screen.findByText('secret')).toBeVisible();
    reply('GET /auth/me', teacher);
    await user.click(button('Refresh'));
    expect(await screen.findByText('oleg')).toBeVisible();
    expect(screen.queryByText('secret')).toBeNull();
  });

  it('ends a session and replaces the private page in history', async () => {
    const user = userEvent.setup();
    reply('GET /auth/me', student);
    reply('POST /auth/logout', {});
    render(
      <AuthProvider>
        <Session />
      </AuthProvider>,
    );
    await screen.findByText('vera');
    await user.click(button('Logout'));
    expect(await screen.findByText('Guest')).toBeVisible();
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  it('reacts to 401 on a private page and removes the listener on unmount', async () => {
    window.history.replaceState({}, '', '/profile');
    reply('GET /auth/me', student);
    reply('GET /profile/stats', {}, 401);
    const view = render(
      <AuthProvider>
        <Session />
      </AuthProvider>,
    );
    try {
      await screen.findByText('vera');
      await act(async () => {
        await expect(http.get('/profile/stats')).rejects.toMatchObject({
          response: { status: 401 },
        });
      });
      expect(screen.getByText('Guest')).toBeVisible();
      expect(router.push).toHaveBeenCalledWith('/login');
      view.unmount();
      window.dispatchEvent(new Event('auth-unauthorized'));
      expect(router.push).toHaveBeenCalledOnce();
    } finally {
      window.history.replaceState({}, '', '/');
    }
  });

  it.each(['/login', '/register', '/tasks', '/'])(
    'allows anonymous access to %s without a redirect loop',
    async (path) => {
      window.history.replaceState({}, '', path);
      try {
        reply('GET /auth/me', {}, 401);
        render(
          <AuthProvider>
            <Session />
          </AuthProvider>,
        );
        expect(await screen.findByText('Guest')).toBeVisible();
        expect(router.push).not.toHaveBeenCalled();
      } finally {
        window.history.replaceState({}, '', '/');
      }
    },
  );
});

describe('Submitting authentication forms', () => {
  async function fill(mode: 'register' | 'login') {
    reply('GET /auth/me', {}, 401);
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <Session />
        <AuthForm mode={mode} />
      </AuthProvider>,
    );
    await screen.findByText('Guest');
    await user.type(screen.getByLabelText('Имя пользователя'), 'vera');
    if (mode === 'register')
      await user.type(screen.getByLabelText('Email'), student.email);
    await user.type(screen.getByLabelText('Пароль'), 'Example123!');
    await user.click(button('Проверка'));
    return user;
  }
  it('registers with email and a fresh verification token', async () => {
    reply('POST /auth/register', student);
    const user = await fill('register');
    await user.click(button('Зарегистрироваться'));
    expect(requests).toHaveBeenCalledWith(
      'POST /auth/register',
      {
        username: 'vera',
        email: student.email,
        password: 'Example123!',
        turnstile_token: 'one-use-token',
      },
      undefined,
    );
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/tasks'));
    expect(screen.getByText('vera')).toBeVisible();
  });
  it('clears a used token on rejection and keeps form values for retry', async () => {
    reply('POST /auth/login', { detail: 'Неверный пароль' }, 401);
    const user = await fill('login');
    await user.click(button('Войти'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Неверный пароль');
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Имя пользователя')).toHaveValue('vera');
    reply('POST /auth/login', { detail: 'Повторите проверку' }, 400);
    await user.click(button('Войти'));
    expect(requests).toHaveBeenLastCalledWith(
      'POST /auth/login',
      { username: 'vera', password: 'Example123!', turnstile_token: '' },
      undefined,
    );
    reply('POST /auth/login', student);
    await user.click(button('Проверка'));
    await user.click(button('Войти'));
    expect(await screen.findByText('vera')).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(router.push).toHaveBeenCalledWith('/tasks');
  });
});
