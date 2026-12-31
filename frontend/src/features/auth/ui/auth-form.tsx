'use client';

import { apiErrorMessage } from '@/shared/api/error';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/model/auth-context';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { TurnstileWidget } from '@/components/turnstile';
import Link from 'next/link';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isRegister) await register(username, email, password, turnstileToken);
      else await login(username, password, turnstileToken);
      router.push('/tasks');
    } catch (err: unknown) {
      setError(
        apiErrorMessage(err, isRegister ? 'Ошибка регистрации' : 'Ошибка входа'),
      );
      setTurnstileToken('');
      setAttempt((n) => n + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <h1 className="text-2xl font-bold">{isRegister ? 'Регистрация' : 'Вход'}</h1>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="username">Имя пользователя</Label>
              <Input
                id="username"
                autoComplete="username"
                value={username}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setUsername(e.target.value)
                }
                placeholder="username"
                className="mt-1"
                required
              />
            </div>
            {isRegister && (
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  type="email"
                  autoComplete="email"
                  id="email"
                  value={email}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setEmail(e.target.value)
                  }
                  placeholder="user@example.com"
                  className="mt-1"
                  required
                />
              </div>
            )}
            <div>
              <Label htmlFor="password">Пароль</Label>
              <Input
                type="password"
                id="password"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setPassword(e.target.value)
                }
                placeholder="••••••••"
                className="mt-1"
                required
                minLength={isRegister ? 8 : undefined}
              />
            </div>

            <TurnstileWidget key={attempt} onSuccess={setTurnstileToken} />

            {error && (
              <p role="alert" className="text-red-500 text-sm text-center">
                {error}
              </p>
            )}

            <Button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white"
              disabled={loading}
            >
              {isRegister
                ? loading
                  ? 'Регистрация...'
                  : 'Зарегистрироваться'
                : loading
                  ? 'Вход...'
                  : 'Войти'}
            </Button>

            <p className="text-center text-sm text-gray-500">
              {isRegister ? 'Уже есть аккаунт?' : 'Нет аккаунта?'}{' '}
              <Link
                href={isRegister ? '/login' : '/register'}
                className="text-indigo-600 hover:underline"
              >
                {isRegister ? 'Войти' : 'Регистрация'}
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
