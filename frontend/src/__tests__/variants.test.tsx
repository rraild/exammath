import { mount, button, route, router, reply, requests } from './support';
import {
  group,
  student,
  teacher,
  admin,
  variant,
  task,
  catalog,
  draft,
} from './fixtures';
import { screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import TeacherPage from '@/app/teacher/page';
import AdminVariants from '@/app/admin/components/admin-variants';
import VariantsPage from '@/app/variants/page';
import VariantPage from '@/app/variants/[id]/page';
import Review from '@/app/variants/[id]/student/[studentId]/page';

function prepareCard() {
  reply('GET /solutions/task/42', []);
  reply('GET /tasks/42/vote', { vote: null });
}

describe('Variant management', () => {
  it('redirects guests to login before making requests', () => {
    mount(<TeacherPage />);
    expect(router.replace).toHaveBeenCalledWith('/login');
    expect(requests).not.toHaveBeenCalled();
  });

  it('redirects students without fetching the teacher dashboard', () => {
    mount(<TeacherPage />, student);
    expect(router.replace).toHaveBeenCalledWith('/');
    expect(requests).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: 'teacher',
      panel: <TeacherPage />,
      account: teacher,
      endpoint: '/teacher/variants',
    },
    {
      name: 'administrator',
      panel: <AdminVariants />,
      account: admin,
      endpoint: '/variants',
    },
  ])(
    'creates a class assignment as $name through the corresponding endpoint',
    async ({ panel, account, endpoint }) => {
      reply('GET ' + endpoint, []);
      reply('GET /classes', [group]);
      reply('GET /tasks', catalog);
      prepareCard();
      const user = mount(panel, account);
      await screen.findByText('Вариантов пока нет');
      await user.click(button('Создать вариант'));
      const save = button('Создать вариант');
      expect(save).toBeDisabled();
      await user.type(screen.getByPlaceholderText('Название варианта'), 'Контрольная');
      expect(save).toBeDisabled();
      await user.click(button(/Выбрать из каталога/));
      await user.click(await screen.findByLabelText('В вариант'));
      expect(save).toBeEnabled();
      await user.click(screen.getByLabelText('В вариант'));
      expect(save).toBeDisabled();
      await user.click(screen.getByLabelText('В вариант'));
      await user.selectOptions(screen.getByRole('combobox'), '3');
      await user.click(screen.getByLabelText('Публичный вариант'));
      reply('POST ' + endpoint, variant);
      reply('GET ' + endpoint, [{ ...variant, title: 'Контрольная', is_public: true }]);
      await user.click(save);
      expect(requests).toHaveBeenCalledWith(
        'POST ' + endpoint,
        { title: 'Контрольная', task_ids: [42], class_id: 3, is_public: true },
        undefined,
      );
      expect(await screen.findByText('Контрольная')).toBeVisible();
      expect(screen.getByText('Публичный')).toBeVisible();
      expect(screen.queryByPlaceholderText('Название варианта')).toBeNull();
    },
  );

  function openPanel() {
    reply('GET /teacher/variants', [variant]);
    reply('GET /classes', [group]);
    return mount(<TeacherPage />, teacher);
  }

  it('shows only students in the review list and routes by user id', async () => {
    const user = openPanel();
    await user.click(await screen.findByText('Ответы'));
    expect(screen.queryByText(teacher.username)).toBeNull();
    await user.click(button('Вера Орлова'));
    expect(router.push).toHaveBeenCalledWith('/variants/6/student/7');
    await user.click(button('Ответы'));
    expect(screen.queryByText('Вера Орлова')).toBeNull();
    await user.click(button('Открыть'));
    expect(router.push).toHaveBeenLastCalledWith('/variants/6');
  });

  it('retries a rejected edit without losing selected tasks and unassigns the class', async () => {
    const user = openPanel();
    await user.click(await screen.findByText('Изменить'));
    const title = screen.getByPlaceholderText('Название варианта');
    await user.type(title, ' 2');
    await user.selectOptions(screen.getByRole('combobox'), '');
    reply('PUT /variants/6', { detail: 'Вариант занят' }, 409);
    await user.click(button('Сохранить изменения'));
    expect(await screen.findByText('Вариант занят')).toBeVisible();
    expect(title).toHaveValue('Пробный ЕГЭ 2');
    reply('PUT /variants/6', variant);
    await user.click(button('Сохранить изменения'));
    expect(requests).toHaveBeenCalledWith(
      'PUT /variants/6',
      {
        title: 'Пробный ЕГЭ 2',
        description: variant.description,
        class_id: null,
        is_public: false,
        task_ids: [42],
      },
      undefined,
    );
    expect(await screen.findByText('Вариант успешно обновлен')).toBeVisible();
    await user.click(button('Отмена'));
    expect(screen.queryByText('Редактирование варианта')).toBeNull();
  });

  it('keeps selection across catalog filters and failed creation', async () => {
    const user = openPanel();
    prepareCard();
    reply('GET /tasks', catalog);
    await user.click(await screen.findByText('Создать вариант'));
    await user.type(screen.getByPlaceholderText('Название варианта'), 'Тест');
    await user.click(button(/Выбрать из каталога/));
    await user.click(await screen.findByLabelText('В вариант'));
    await user.click(screen.getByText('▶'));
    await user.click(button('19'));
    expect(requests).toHaveBeenCalledWith('GET /tasks', undefined, {
      page: 1,
      per_page: 10,
      task_type: 19,
    });
    await user.click(button('Скрыть каталог'));
    reply('POST /teacher/variants', { detail: 'Нет доступа к классу' }, 403);
    await user.click(button('Создать вариант'));
    expect(await screen.findByText('Нет доступа к классу')).toBeVisible();
    expect(button('Создать вариант')).toBeEnabled();
    await user.click(button('Отмена'));
    expect(screen.getByText(variant.title)).toBeVisible();
  });

  it('requires confirmation and refreshes the list on delete', async () => {
    vi.stubGlobal(
      'confirm',
      vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true),
    );
    const user = openPanel();
    await user.click(await screen.findByText('Удалить'));
    expect(screen.getByText(variant.title)).toBeVisible();
    reply('DELETE /variants/6', {});
    reply('GET /teacher/variants', []);
    await user.click(button('Удалить'));
    expect(await screen.findByText('Вариантов пока нет')).toBeVisible();
  });
});

describe('Student variant pages', () => {
  it('sends a guest to login', () => {
    mount(<VariantsPage />);
    expect(screen.getByText('Войдите')).toHaveAttribute('href', '/login');
    expect(requests).not.toHaveBeenCalled();
  });
  it('links to the assigned variant with its task count', async () => {
    reply('GET /variants', [variant]);
    mount(<VariantsPage />, student);
    expect(await screen.findByText('Открыть')).toHaveAttribute('href', '/variants/6');
    expect(screen.getByText('Заданий: 1')).toBeVisible();
  });
  it('shows the assigned task and hides teacher controls', async () => {
    prepareCard();
    route.params = { id: '6' };
    reply('GET /variants/6', variant);
    mount(<VariantPage />, student);
    expect(await screen.findByText(task.text)).toBeVisible();
    expect(screen.queryByText(/Решения учеников/)).toBeNull();
  });
  it('rejects invalid identifiers locally', () => {
    route.params = { id: 'none' };
    mount(<VariantPage />, student);
    expect(screen.getByText('Некорректный ID варианта')).toBeVisible();
    expect(requests).not.toHaveBeenCalled();
  });
  it('does not render a private variant on a rejected request', async () => {
    route.params = { id: '6' };
    reply('GET /variants/6', {}, 403);
    mount(<VariantPage />, student);
    expect(await screen.findByText('Вариант не найден')).toBeVisible();
    expect(screen.queryByText(task.text)).toBeNull();
  });
});

describe('Student review', () => {
  function reviewAsTeacher(solutions: unknown[], status = 200) {
    route.params = { id: '6', studentId: '7' };
    reply('GET /variants/6', variant);
    reply('GET /variants/6/student/7/solutions', solutions, status);
    reply('GET /profile/user/7', student);
    mount(<Review />, teacher);
  }
  it('does not fetch solutions for a student visiting a review URL', () => {
    route.params = { id: '6', studentId: '7' };
    mount(<Review />, student);
    expect(screen.getByText('Нет доступа')).toBeVisible();
    expect(requests).not.toHaveBeenCalled();
  });
  it('distinguishes correct, incorrect and missing attempts', async () => {
    reviewAsTeacher([
      { ...draft, task_type: 7, is_correct: true, answer: '12' },
      { task_id: 43, task_type: 1, is_correct: false, answer: '0' },
      { task_id: 44, task_type: 9 },
    ]);
    expect(await screen.findByText('vera')).toBeVisible();
    expect(screen.getByText('✓ Верно')).toBeVisible();
    expect(screen.getByText('✗ Неверно')).toBeVisible();
    expect(screen.getByText('0')).toBeVisible();
    expect(screen.getByText('Ученик не приступал к заданию')).toBeVisible();
    expect(screen.getByText(draft.content[0].value)).toBeVisible();
  });
  it('treats a file-only solution as started and links by attachment id', async () => {
    reviewAsTeacher([{ ...draft, task_type: 7, content: [] }]);
    const link = await screen.findByRole('link', { name: 'notes.txt' });
    expect(link.getAttribute('href')).toMatch(/\/solutions\/files\/64$/);
    expect(screen.queryByText('Ученик не приступал к заданию')).toBeNull();
  });
  it('handles a missing profile independently of the solutions', async () => {
    route.params = { id: '6', studentId: '7' };
    reply('GET /variants/6', variant);
    reply('GET /variants/6/student/7/solutions', []);
    reply('GET /profile/user/7', {}, 404);
    mount(<Review />, admin);
    expect(await screen.findByText('#7')).toBeVisible();
  });
  it('handles denied review access without exposing the profile', async () => {
    reviewAsTeacher([], 403);
    await waitFor(() =>
      expect(screen.getByText('Ошибка загрузки решений')).toBeVisible(),
    );
    expect(screen.queryByText('vera')).toBeNull();
  });
});
