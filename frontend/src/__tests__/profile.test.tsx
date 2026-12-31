import { mount, button, route, reply, requests, logout } from './support';
import { student, teacher, admin, date, group, variant } from './fixtures';
import { screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { toast } from 'sonner';
import Profile from '@/app/profile/page';
import PublicProfile from '@/app/profile/[id]/page';
import { ProfileClasses } from '@/features/profile/ui/profile-classes';
import { AccountSettings } from '@/features/profile/ui/account-settings';

const stats = {
  total_attempts: 8,
  correct_attempts: 6,
  tasks_solved: 5,
  accuracy: 75,
  streak_current: 2,
  streak_max: 4,
  stats_by_type: {},
};
const types = [{ task_type: 1, attempts: 8, correct: 6, success_rate: 75 }];
const history = [
  { id: 1, task_id: 42, answer: '0', is_correct: true, created_at: date },
  { id: 2, task_id: 52, answer: null, is_correct: false, created_at: date },
];

describe('Profile', () => {
  function showProfile() {
    reply('GET /profile/stats', stats);
    reply('GET /profile/type-stats', types);
    reply('GET /profile/history', history);
    reply('GET /classes/details', [
      {
        ...group,
        assignments: [{ variant_id: 6, title: variant.title, created_at: date }],
      },
    ]);
    return mount(<Profile />, student);
  }

  it('does not request private data while signed out', () => {
    mount(<Profile />);
    expect(screen.getByText('Войдите в аккаунт')).toBeVisible();
    expect(requests).not.toHaveBeenCalled();
  });

  it('shows accuracy, streak, successes and missed answers without dropping zero', async () => {
    showProfile();
    expect(await screen.findByText('75%')).toBeVisible();
    expect(screen.getByText('6 из 8 попыток')).toBeVisible();
    expect(screen.getByText('Серия: 2 (макс: 4)')).toBeVisible();
    expect(screen.getByText('Ответ: 0')).toBeVisible();
    expect(screen.getByText('Ответ: —')).toBeVisible();
    expect(screen.getByText('✓')).toBeVisible();
    expect(screen.getByText('✗')).toBeVisible();
    expect(screen.getByTitle('Тип 1: 8')).toBeInTheDocument();
    expect(screen.getByTitle('Тип 1: 75')).toBeInTheDocument();
  });

  it('renders names, username fallbacks and assignments from one request', async () => {
    showProfile();
    expect(await screen.findByText(group.name)).toBeVisible();
    expect(screen.getByText(teacher.username)).toBeVisible();
    expect(screen.getByText('Вера Орлова')).toBeVisible();
    expect(screen.getByText(variant.title)).toHaveAttribute('href', '/variants/6');
    expect(
      requests.mock.calls.filter(([url]) => url.includes('/classes')),
    ).toHaveLength(1);
  });

  it('distinguishes no assignments from a failed request', async () => {
    reply('GET /classes/details', [{ ...group, assignments: [] }]);
    mount(<ProfileClasses />, student);
    expect(await screen.findByText('Нет выданных вариантов')).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows a loading error when class details are unavailable', async () => {
    reply('GET /classes/details', {}, 503);
    mount(<ProfileClasses />, student);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Не удалось загрузить классы',
    );
  });

  it('does not delete an account without confirmation', async () => {
    vi.stubGlobal(
      'confirm',
      vi.fn(() => false),
    );
    const user = showProfile();
    await user.click(button('Удалить аккаунт'));
    expect(confirm).toHaveBeenCalledOnce();
    expect(logout).not.toHaveBeenCalled();
  });

  it('logs out after confirmed deletion', async () => {
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    );
    reply('DELETE /profile/me', { ok: true });
    const user = showProfile();
    await user.click(button('Удалить аккаунт'));
    expect(requests).toHaveBeenCalledWith('DELETE /profile/me', undefined, undefined);
    expect(logout).toHaveBeenCalledOnce();
  });

  it('retains the session when deletion is refused', async () => {
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    );
    reply('DELETE /profile/me', { detail: 'Сначала передайте класс' }, 409);
    const user = showProfile();
    await user.click(button('Удалить аккаунт'));
    expect(toast.error).toHaveBeenCalledWith('Сначала передайте класс');
    expect(logout).not.toHaveBeenCalled();
  });

  it('keeps unsaved display name visible after an error', async () => {
    reply('PUT /profile/me', {}, 500);
    const user = mount(<AccountSettings onDeleteAccount={vi.fn()} />, student);
    const input = screen.getByDisplayValue('Вера Орлова');
    await user.clear(input);
    await user.type(input, 'Вера');
    await user.click(button('Сохранить'));
    expect(requests).toHaveBeenCalledWith(
      'PUT /profile/me',
      { full_name: 'Вера' },
      undefined,
    );
    expect(toast.error).toHaveBeenCalledWith('Ошибка при сохранении профиля');
    expect(input).toHaveValue('Вера');
  });
});

describe('Password change', () => {
  async function change(next: string) {
    const user = mount(<AccountSettings onDeleteAccount={vi.fn()} />, student);
    await user.type(screen.getByPlaceholderText('Текущий пароль'), 'OldPass123');
    await user.type(screen.getByPlaceholderText('Новый пароль'), next);
    await user.click(button('Изменить пароль'));
  }
  it('rejects short passwords locally', async () => {
    await change('short');
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('8 символов'));
    expect(requests).not.toHaveBeenCalled();
  });
  it('clears the fields and ends the session on success', async () => {
    reply('POST /profile/change-password', { ok: true });
    await change('NewPass456');
    expect(requests).toHaveBeenCalledWith(
      'POST /profile/change-password',
      { old_password: 'OldPass123', new_password: 'NewPass456' },
      undefined,
    );
    expect(logout).toHaveBeenCalledOnce();
    expect(screen.getByPlaceholderText('Текущий пароль')).toHaveValue('');
    expect(screen.getByPlaceholderText('Новый пароль')).toHaveValue('');
  });
  it('shows the validation message without signing out', async () => {
    reply(
      'POST /profile/change-password',
      { detail: [{ msg: 'Старый пароль не совпадает' }] },
      422,
    );
    await change('NewPass456');
    expect(toast.error).toHaveBeenCalledWith('Старый пароль не совпадает');
    expect(logout).not.toHaveBeenCalled();
  });
});

describe('History permissions', () => {
  function publicData() {
    route.params = { id: '7' };
    reply('GET /profile/user/7', student);
    reply('GET /profile/user/7/stats', stats);
    reply('GET /profile/user/7/type-stats', []);
  }
  it('never asks for another student’s history', async () => {
    publicData();
    mount(<PublicProfile />, { ...student, id: 11 });
    expect(await screen.findByText('Профиль — vera')).toBeVisible();
    expect(screen.getByText(/История ответов доступна/)).toBeVisible();
    expect(screen.queryByText('Последние ответы')).toBeNull();
  });
  it.each([student, admin, teacher])(
    'requests permitted history for $role',
    async (account) => {
      publicData();
      reply('GET /profile/user/7/history', history);
      mount(<PublicProfile />, account);
      expect(await screen.findByText('Ответ: 0')).toBeVisible();
      expect(
        screen.getByText(account === student ? 'Личный кабинет' : 'Профиль — vera'),
      ).toBeVisible();
    },
  );
  it('keeps an unrelated teacher out of history after a server denial', async () => {
    publicData();
    reply('GET /profile/user/7/history', {}, 403);
    mount(<PublicProfile />, teacher);
    await waitFor(() => expect(screen.getByText('75%')).toBeVisible());
    expect(screen.queryByText('Последние ответы')).toBeNull();
  });
  it('handles a missing profile', async () => {
    publicData();
    reply('GET /profile/user/7', {}, 404);
    mount(<PublicProfile />);
    expect(await screen.findByText('Пользователь не найден')).toBeVisible();
  });
});
