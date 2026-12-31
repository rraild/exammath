import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RegisterPage from '@/app/register/page';
import LoginPage from '@/app/login/page';

const mockLogin = vi.fn();
const mockRegister = vi.fn();
const mockPush = vi.fn();

vi.mock('@/features/auth/model/auth-context', () => ({
  useAuth: () => ({
    login: mockLogin,
    register: mockRegister,
  }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/components/turnstile', () => ({
  TurnstileWidget: ({ onSuccess }: { onSuccess: (t: string) => void }) => (
    <button
      type="button"
      data-testid="turnstile"
      onClick={() => onSuccess('test-token')}
    >
      captcha
    </button>
  ),
}));

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders login form', () => {
    render(<LoginPage />);
    expect(screen.getByText('Вход')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('username')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('••••••••')).toBeInTheDocument();
    expect(screen.getByText('Войти')).toBeInTheDocument();
  });

  it('has link to register page', () => {
    render(<LoginPage />);
    const link = screen.getByText('Регистрация');
    expect(link.closest('a')).toHaveAttribute('href', '/register');
  });

  it('calls login and redirects on success', async () => {
    mockLogin.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByPlaceholderText('username'), 'myuser');
    await user.type(screen.getByPlaceholderText('••••••••'), 'mypass');
    await user.click(screen.getByText('Войти'));

    expect(mockLogin).toHaveBeenCalledWith('myuser', 'mypass', '');
    expect(mockPush).toHaveBeenCalledWith('/tasks');
  });

  it('shows error on login failure', async () => {
    mockLogin.mockRejectedValue({
      response: { data: { detail: 'Неверный пароль' } },
    });
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByPlaceholderText('username'), 'myuser');
    await user.type(screen.getByPlaceholderText('••••••••'), 'wrong');
    await user.click(screen.getByText('Войти'));

    expect(await screen.findByText('Неверный пароль')).toBeInTheDocument();
  });

  it('shows generic error when no detail', async () => {
    mockLogin.mockRejectedValue(new Error('network'));
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByPlaceholderText('username'), 'u');
    await user.type(screen.getByPlaceholderText('••••••••'), 'p');
    await user.click(screen.getByText('Войти'));

    expect(await screen.findByText('Ошибка входа')).toBeInTheDocument();
  });
});

it('registers a student with a fresh challenge token after a validation error', async () => {
  mockRegister
    .mockRejectedValueOnce({
      response: { data: { detail: [{ msg: 'Исправьте имя' }] } },
    })
    .mockResolvedValueOnce(undefined);
  const user = userEvent.setup();
  render(<RegisterPage />);
  const password = screen.getByLabelText('Пароль');
  expect(password).toHaveAttribute('minlength', '8');
  await user.type(screen.getByLabelText('Имя пользователя'), 'student');
  await user.type(screen.getByLabelText('Email'), 'student@example.com');
  await user.type(password, 'Password1');
  await user.click(screen.getByTestId('turnstile'));
  await user.click(screen.getByText('Зарегистрироваться'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Исправьте имя');
  expect(mockRegister).toHaveBeenCalledWith(
    'student',
    'student@example.com',
    'Password1',
    'test-token',
  );
  await user.click(screen.getByText('Зарегистрироваться'));
  expect(mockRegister).toHaveBeenLastCalledWith(
    'student',
    'student@example.com',
    'Password1',
    '',
  );
  expect(mockPush).toHaveBeenCalledWith('/tasks');
});
