import { mount, button, route, reply, requests, router } from './support';
import { student, task, catalog } from './fixtures';
import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import Tasks from '@/app/tasks/page';
import TaskView from '@/app/tasks/[id]/page';
import { TaskCard } from '@/widgets/task-card/ui/task-card';

describe('Task bank navigation', () => {
  function showBank(params: string) {
    route.search = params;
    reply('GET /tasks', catalog);
    return mount(<Tasks />);
  }
  function pushed() {
    const url = new URL(router.push.mock.lastCall?.[0], 'https://example.org');
    expect(url.pathname).toBe('/tasks');
    return Object.fromEntries(url.searchParams);
  }
  it('restores filters from the URL and preserves them across page changes', async () => {
    const user = showBank('page=2&type=7&search=сумма');
    expect(await screen.findByText('Задание #11')).toBeVisible();
    expect(requests).toHaveBeenCalledWith('GET /tasks', undefined, {
      page: 2,
      per_page: 10,
      task_type: 7,
      search: 'сумма',
    });
    expect(screen.getByText('ALG-42')).toHaveAttribute('href', '/tasks/42');
    await user.click(button('Следующая страница'));
    expect(pushed()).toEqual({ page: '3', type: '7', search: 'сумма' });
    await user.click(button('Предыдущая страница'));
    expect(pushed()).toEqual({ page: '1', type: '7', search: 'сумма' });
  });
  it('resets the page when changing type and preserves unrelated query params', async () => {
    const user = showBank('page=3&search=угол&src=home');
    await screen.findByText(task.text);
    await user.click(screen.getByTitle('Планиметрия'));
    expect(pushed()).toEqual({ page: '1', type: '1', search: 'угол', src: 'home' });
  });
  it('removes cleared search terms and type filters independently', async () => {
    const user = showBank('type=7&search=число&page=2');
    await screen.findByText(task.text);
    await user.click(button('Все'));
    expect(pushed()).toEqual({ page: '1', search: 'число' });
    await user.clear(screen.getByLabelText('Поиск по тексту'));
    await user.click(button('Найти'));
    expect(pushed()).toEqual({ page: '1', type: '7' });
  });
  it('keeps special characters in the search term instead of injecting URL parameters', async () => {
    const user = showBank('page=2');
    await screen.findByText(task.text);
    await user.type(screen.getByLabelText('Поиск по тексту'), 'x + y & z=1{Enter}');
    expect(pushed()).toEqual({ page: '1', search: 'x + y & z=1' });
  });
  it('bounds untrusted URL parameters and rejects overlong form input', async () => {
    const user = showBank('page=-2.5&type=123&search=' + 'q'.repeat(160));
    await screen.findByText(task.text);
    expect(requests).toHaveBeenCalledWith('GET /tasks', undefined, {
      page: 1,
      per_page: 10,
      search: 'q'.repeat(100),
      task_type: undefined,
    });
    await user.type(screen.getByLabelText('Поиск по тексту'), 'x{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('100 символов');
    expect(router.push).not.toHaveBeenCalled();
  });
  it('restores the scroll position for this exact query after loading', async () => {
    sessionStorage.setItem('tasks-/tasks?page=3', '105');
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    showBank('page=3');
    await waitFor(() => expect(scroll).toHaveBeenCalledWith(0, 105));
    expect(button('Следующая страница')).toBeDisabled();
    fireEvent.scroll(window);
    expect(sessionStorage.getItem('tasks-/tasks?page=3')).toBe(String(window.scrollY));
  });
  it('does not render a pager for an empty result', async () => {
    reply('GET /tasks', { tasks: [], total: 0, pages: 0, page: 1 });
    mount(<Tasks />);
    await waitFor(() => expect(screen.queryByText('Загрузка заданий...')).toBeNull());
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByText(/Показано/)).toHaveTextContent('0 из 0');
  });
  it('displays fetch failures', async () => {
    reply('GET /tasks', {}, 503);
    mount(<Tasks />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ошибка при загрузке заданий',
    );
  });
});

describe('Task details', () => {
  it('shows tables, long tasks and a link back to the catalog', async () => {
    route.params = { id: '42' };
    reply('GET /tasks/42', {
      ...task,
      task_type: 13,
      tables: ['<table><tr><td>57</td></tr></table>'],
    });
    mount(<TaskView />);
    expect(await screen.findByRole('cell', { name: '57' })).toBeVisible();
    expect(screen.getByText(/Вернуться к банку/)).toHaveAttribute('href', '/tasks');
    expect(screen.queryByPlaceholderText('Ответ')).toBeNull();
    expect(button(/Решение/)).toBeEnabled();
  });
  it('rejects invalid identifiers before requesting a task', () => {
    route.params = { id: 'abc' };
    mount(<TaskView />);
    expect(screen.getByText('Некорректный ID задания')).toBeVisible();
    expect(requests).not.toHaveBeenCalled();
  });
  it('reports a missing task', async () => {
    route.params = { id: '42' };
    reply('GET /tasks/42', {}, 404);
    mount(<TaskView />);
    expect(await screen.findByText('Задание не найдено')).toBeVisible();
  });
});

describe('Votes and answers', () => {
  function card(vote: string | null = null) {
    reply('GET /tasks/42/vote', { vote });
    reply('GET /solutions/task/42', []);
    return mount(<TaskCard task={task} index={1} />, student);
  }
  it('asks a guest to sign in before voting', async () => {
    const user = mount(<TaskCard task={task} index={1} />);
    await user.click(button('9'));
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('войдите'));
    expect(requests).not.toHaveBeenCalled();
  });
  it('locks voting during the request and accepts authoritative counts', async () => {
    const pending = Promise.withResolvers<unknown>();
    reply('POST /tasks/42/vote', pending.promise);
    const user = card();
    await user.click(button('9'));
    expect(button('10')).toBeDisabled();
    expect(button('2')).toBeDisabled();
    await act(async () =>
      pending.resolve({ likes: 12, dislikes: 3, user_vote: 'like' }),
    );
    expect(button('12')).toBeEnabled();
    expect(button('3')).toBeEnabled();
    reply('POST /tasks/42/vote', { likes: 11, dislikes: 3, user_vote: null });
    await user.click(button('12'));
    expect(requests).toHaveBeenLastCalledWith(
      'POST /tasks/42/vote',
      { vote: null },
      undefined,
    );
    expect(button('11')).toBeEnabled();
  });
  it('rolls back both counters when changing a vote fails', async () => {
    const user = card('like');
    reply('POST /tasks/42/vote', {}, 503);
    await user.click(button('2'));
    expect(requests).toHaveBeenLastCalledWith(
      'POST /tasks/42/vote',
      { vote: 'dislike' },
      undefined,
    );
    expect(button('9')).toBeEnabled();
    expect(button('2')).toBeEnabled();
    expect(toast.error).toHaveBeenCalledWith('Не удалось сохранить оценку');
  });
  it('ignores blank answers and locks the input while checking', async () => {
    const user = card();
    const field = screen.getByPlaceholderText('Ответ');
    await user.type(field, '  {Enter}');
    const pending = Promise.withResolvers<unknown>();
    reply('POST /solutions/check', pending.promise);
    await user.type(field, '-1,5{Enter}');
    expect(requests).toHaveBeenLastCalledWith(
      'POST /solutions/check',
      { task_id: 42, answer: '-1,5' },
      undefined,
    );
    expect(field).toBeDisabled();
    expect(button('Проверить')).toBeDisabled();
    await act(async () =>
      pending.resolve({ correct: false, correct_answer: 'hidden' }),
    );
    expect(screen.getByText(/Неверно/)).toBeVisible();
    expect(screen.queryByText('hidden')).toBeNull();
    expect(field).toBeEnabled();
  });
  it('allows retry after an answer check fails', async () => {
    const user = card();
    reply('POST /solutions/check', {}, 500);
    await user.type(screen.getByPlaceholderText('Ответ'), '12{Enter}');
    expect(toast.error).toHaveBeenCalledWith('Ошибка проверки');
    reply('POST /solutions/check', { correct: true });
    await user.click(button('Проверить'));
    expect(await screen.findByText(/Верно!/)).toBeVisible();
  });
});
