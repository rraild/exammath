import { button, mount, reply, requests } from './support';
import { catalog, group, student, teacher, task } from './fixtures';
import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import AdminClasses from '@/app/admin/components/admin-classes';
import AdminTasks from '@/app/admin/components/admin-tasks';
import AdminUsers from '@/app/admin/components/admin-users';
import AdminStats from '@/app/admin/components/admin-stats';
import EditTaskModal from '@/app/admin/components/edit-task-modal';

describe('Class administration', () => {
  function openClasses() {
    reply('GET /classes', [group]);
    reply('GET /admin/users', [
      teacher,
      student,
      { ...teacher, id: 11, username: 'newteacher' },
    ]);
    vi.stubGlobal('alert', vi.fn());
    return mount(<AdminClasses />);
  }

  it('rejects a blank class name without writing to the API', async () => {
    const user = openClasses();
    await user.type(screen.getByPlaceholderText('11А'), '   ');
    await user.click(button('Создать'));
    expect(requests.mock.calls.map(([url]) => url)).not.toContain('POST /classes');
  });

  it('refreshes the list and clears the form after creation', async () => {
    const user = openClasses();
    await screen.findByText(group.name);
    reply('POST /classes', {});
    reply('GET /classes', [group, { ...group, id: 4, name: '10В' }]);
    const name = screen.getByPlaceholderText('11А');
    await user.type(name, '10В');
    await user.type(screen.getByPlaceholderText('Профильная математика'), 'Геометрия');
    await user.click(button('Создать'));
    expect(await screen.findByText('10В')).toBeVisible();
    expect(name).toHaveValue('');
    expect(requests).toHaveBeenCalledWith(
      'POST /classes',
      { name: '10В', description: 'Геометрия' },
      undefined,
    );
  });

  it('keeps unsaved details after a server error', async () => {
    const user = openClasses();
    reply('POST /classes', {}, 500);
    const name = screen.getByPlaceholderText('11А');
    await user.type(name, '10А');
    await user.click(button('Создать'));
    expect(alert).toHaveBeenCalledWith('Ошибка создания класса');
    expect(name).toHaveValue('10А');
  });

  it('links to profiles, excludes existing members and validates the selection', async () => {
    const user = openClasses();
    await user.click(await screen.findByText('Управление'));
    expect(screen.getByRole('link', { name: 'vera' })).toHaveAttribute(
      'href',
      '/profile/7',
    );
    expect(screen.queryByRole('option', { name: /vera/ })).not.toBeInTheDocument();
    await user.click(button('+'));
    expect(alert).toHaveBeenCalledWith('Выберите пользователя');
    await user.click(button('Свернуть'));
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('adds a teacher using a numeric user id and clears the selection', async () => {
    const user = openClasses();
    reply('POST /classes/3/members', {});
    await user.click(await screen.findByText('Управление'));
    const [member, role] = screen.getAllByRole('combobox');
    await user.selectOptions(member, '11');
    await user.selectOptions(role, 'teacher');
    await user.click(button('+'));
    expect(requests).toHaveBeenCalledWith(
      'POST /classes/3/members',
      { user_id: 11, role: 'teacher' },
      undefined,
    );
    expect(member).toHaveValue('');
  });

  it('shows the server reason for a rejected membership', async () => {
    const user = openClasses();
    reply('POST /classes/3/members', { detail: 'Уже в классе' }, 409);
    await user.click(await screen.findByText('Управление'));
    await user.selectOptions(screen.getAllByRole('combobox')[0], '11');
    await user.click(button('+'));
    expect(alert).toHaveBeenCalledWith('Уже в классе');
  });

  it('removes membership by user id, not the membership record id', async () => {
    const user = openClasses();
    await user.click(await screen.findByText('Управление'));
    reply('DELETE /classes/3/members/7', {});
    reply('GET /classes', [{ ...group, members: group.members.slice(0, 1) }]);
    await user.click(screen.getAllByText('✕')[1]);
    expect(await screen.findByText('Участников: 1')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'vera' })).toBeNull();
  });

  it('only removes a class after confirmation', async () => {
    const user = openClasses();
    vi.stubGlobal(
      'confirm',
      vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true),
    );
    const remove = await screen.findByText('🗑');
    await user.click(remove);
    expect(screen.getByText(group.name)).toBeVisible();
    reply('DELETE /classes/3', {});
    reply('GET /classes', []);
    await user.click(remove);
    await waitFor(() => expect(screen.queryByText(group.name)).toBeNull());
  });
});

describe('Task moderation', () => {
  it('switches between type and missing-answer filters and resets pagination', async () => {
    reply('GET /admin/tasks', catalog);
    const user = mount(<AdminTasks />);
    expect(await screen.findByText(/нет ответа/)).toBeVisible();
    await user.click(screen.getByLabelText('Следующая страница'));
    expect(requests).toHaveBeenLastCalledWith(
      'GET /admin/tasks',
      undefined,
      expect.objectContaining({ page: 2 }),
    );
    await user.click(button(/Без ответа/));
    expect(requests).toHaveBeenLastCalledWith(
      'GET /admin/tasks',
      undefined,
      expect.objectContaining({ page: 1, filter: 'no_answer', task_type: undefined }),
    );
    await user.click(screen.getByTitle('Планиметрия'));
    await user.type(screen.getByRole('textbox'), '  угол{Enter}');
    expect(requests).toHaveBeenLastCalledWith(
      'GET /admin/tasks',
      undefined,
      expect.objectContaining({ task_type: 1, filter: undefined, search: 'угол' }),
    );
  });

  it('shows errors from the task list', async () => {
    reply('GET /admin/tasks', {}, 503);
    mount(<AdminTasks />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Не удалось загрузить задания',
    );
  });

  it('saves an answer of zero and refreshes the task preview', async () => {
    reply('GET /admin/tasks', catalog);
    const user = mount(<AdminTasks />);
    await user.click(await screen.findByText(/✏/));
    await user.type(screen.getByPlaceholderText('29'), '0');
    await user.type(
      screen.getByPlaceholderText('Впишите правильный ответ.'),
      'Проверь знак',
    );
    reply('PUT /admin/tasks/42', {});
    reply('GET /admin/tasks', { ...catalog, tasks: [{ ...task, answer: '0' }] });
    await user.click(button('Сохранить'));
    expect(requests).toHaveBeenCalledWith(
      'PUT /admin/tasks/42',
      { text: task.text, task_type: 7, answer: '0', hint: 'Проверь знак' },
      undefined,
    );
    expect(await screen.findByText('✓ 0')).toBeVisible();
    expect(screen.queryByText(/Редактирование/)).toBeNull();
  });

  it('defaults to no short answer on part two and never sends a hidden value', async () => {
    const saved = vi.fn();
    const user = mount(<EditTaskModal task={task} onSaved={saved} onClose={vi.fn()} />);
    await user.click(button('13'));
    expect(screen.queryByPlaceholderText('29')).toBeNull();
    const toggle = screen.getByRole('checkbox');
    await user.click(toggle);
    await user.type(screen.getByPlaceholderText('29'), '100');
    await user.click(toggle);
    reply('PUT /admin/tasks/42', {});
    await user.click(button('Сохранить'));
    expect(requests).toHaveBeenCalledWith(
      'PUT /admin/tasks/42',
      { text: task.text, task_type: 13, answer: null, hint: null },
      undefined,
    );
    expect(saved).toHaveBeenCalledOnce();
  });

  it('preserves edits on failed save and allows cancel', async () => {
    const saved = vi.fn(),
      close = vi.fn();
    reply('PUT /admin/tasks/42', {}, 500);
    const user = mount(<EditTaskModal task={task} onSaved={saved} onClose={close} />);
    const text = screen.getByDisplayValue(task.text);
    await user.clear(text);
    await user.type(text, 'Обновлённый текст');
    await user.click(button('Сохранить'));
    expect(await screen.findByText('Ошибка сохранения')).toBeVisible();
    expect(text).toHaveValue('Обновлённый текст');
    expect(saved).not.toHaveBeenCalled();
    await user.click(button('Отмена'));
    expect(close).toHaveBeenCalledOnce();
  });

  it('maps statistics to task type names and totals', async () => {
    reply('GET /admin/stats', {
      total_tasks: 250,
      total_users: 42,
      tasks_by_type: { 1: 32, 19: 18 },
    });
    mount(<AdminStats />);
    expect(await screen.findByText('250')).toBeVisible();
    expect(screen.getByText('42')).toBeVisible();
    expect(screen.getByText('№1 Планиметрия')).toBeVisible();
    expect(screen.getByText('32')).toBeVisible();
  });
});

describe('User administration', () => {
  it('changes a role through the dropdown and reloads the list', async () => {
    reply('GET /admin/users', [student]);
    const user = mount(<AdminUsers />);
    await user.click(await screen.findByRole('button', { name: /Ученик/ }));
    reply('PUT /admin/users/7/role', {});
    reply('GET /admin/users', [{ ...student, role: 'teacher' }]);
    await user.click(await screen.findByRole('menuitem', { name: 'Учитель' }));
    expect(requests).toHaveBeenCalledWith('PUT /admin/users/7/role', null, {
      role: 'teacher',
    });
    expect(await screen.findByRole('button', { name: /Учитель/ })).toBeVisible();
    expect(toast.success).toHaveBeenCalledWith('Роль обновлена');
  });

  it('keeps the user on cancel and displays a deletion conflict', async () => {
    reply('GET /admin/users', [student]);
    const user = mount(<AdminUsers />);
    await user.click(await screen.findByText('Удалить'));
    await user.click(button('Отмена'));
    expect(screen.getByText('vera')).toBeVisible();
    reply('DELETE /admin/users/7', { detail: 'Есть связанные записи' }, 409);
    await user.click(button('Удалить'));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByText('Удалить'),
    );
    expect(toast.error).toHaveBeenCalledWith('Есть связанные записи');
    expect(screen.getByText('vera')).toBeVisible();
  });

  it('paginates full pages and disables next on a short page', async () => {
    reply(
      'GET /admin/users',
      Array.from({ length: 50 }, (_, i) => ({
        ...student,
        id: i + 20,
        username: 'user' + i,
      })),
    );
    const user = mount(<AdminUsers />);
    await screen.findByText('user49');
    expect(screen.getByText('◀')).toBeDisabled();
    reply('GET /admin/users', [teacher]);
    await user.click(screen.getByText('▶'));
    expect(await screen.findByText('oleg')).toBeVisible();
    expect(requests).toHaveBeenLastCalledWith('GET /admin/users', undefined, {
      page: 2,
      per_page: 50,
    });
    expect(screen.getByText('▶')).toBeDisabled();
  });
});
