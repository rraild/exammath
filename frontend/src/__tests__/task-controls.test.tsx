import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskSearch } from '@/features/task-search/ui/task-search';
import { Pagination } from '@/components/pagination';
import { AnswerChecker } from '@/features/task-check/ui/answer-checker';
import { solutionApi } from '@/entities/solution/api/solution-api';
import { CookieConsent } from '@/components/cookie-consent';

vi.mock('@/components/google-analytics', () => ({
  GoogleAnalytics: () => <span>Google Analytics</span>,
}));

vi.mock('@/components/yandex-metrika', () => ({
  YandexMetrika: () => <span>Analytics</span>,
}));

describe('Task bank', () => {
  it('trims submitted searches, rejects short queries and switches types', async () => {
    const user = userEvent.setup();
    const search = vi.fn(),
      type = vi.fn();
    render(<TaskSearch type={null} onSearch={search} onType={type} />);
    const input = screen.getByRole('textbox');
    await user.type(input, 'ab{Enter}');
    expect(search).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeVisible();
    await user.type(input, 'c  {Enter}');
    expect(search).toHaveBeenCalledWith('abc');
    await user.click(screen.getByTitle('Планиметрия'));
    expect(type).toHaveBeenCalledWith(1);
    await user.click(screen.getByText('Все'));
    expect(type).toHaveBeenLastCalledWith(null);
  });
  it('does not request previous page from page one', async () => {
    const change = vi.fn();
    render(<Pagination page={1} pages={2} onChange={change} />);
    expect(screen.getByLabelText('Предыдущая страница')).toBeDisabled();
    await userEvent.click(screen.getByLabelText('Следующая страница'));
    expect(change).toHaveBeenCalledWith(2);
  });
  it('clears stale feedback when an answer changes', async () => {
    const check = vi.spyOn(solutionApi, 'check').mockResolvedValue({ correct: true });
    const user = userEvent.setup();
    render(<AnswerChecker taskId={7} />);
    await user.type(screen.getByPlaceholderText('Ответ'), ' 4{Enter}');
    expect(await screen.findByText(/Верно!/)).toBeVisible();
    expect(check).toHaveBeenCalledWith(7, '4');
    await user.clear(screen.getByPlaceholderText('Ответ'));
    expect(screen.queryByText(/Верно!/)).toBeNull();
    check.mockRestore();
  });
});

it.each(['Принять', 'Отклонить'])(
  'loads analytics only after opt-in (%s)',
  async (choice) => {
    localStorage.clear();
    render(<CookieConsent />);
    expect(screen.queryByText('Analytics')).toBeNull();
    expect(screen.queryByText('Google Analytics')).toBeNull();
    await userEvent.click(await screen.findByText(choice));
    expect(Boolean(screen.queryByText('Analytics'))).toBe(choice === 'Принять');
    expect(Boolean(screen.queryByText('Google Analytics'))).toBe(choice === 'Принять');
    expect(localStorage.getItem('cookie-consent')).toBe(String(choice === 'Принять'));
  },
);
