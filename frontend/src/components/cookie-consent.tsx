'use client';

import { useState, useEffect } from 'react';
import { GoogleAnalytics } from './google-analytics';
import { YandexMetrika } from './yandex-metrika';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export function CookieConsent() {
  const [consent, setConsent] = useState<string | null>(null);

  useEffect(() => {
    setConsent(localStorage.getItem('cookie-consent') ?? 'pending');
  }, []);

  const choose = (choice: 'true' | 'false') => {
    localStorage.setItem('cookie-consent', choice);
    setConsent(choice);
  };

  if (consent === 'true')
    return (
      <>
        <YandexMetrika />
        <GoogleAnalytics />
      </>
    );
  if (consent !== 'pending') return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg shadow-lg p-4 flex flex-col gap-3 transition-in slide-in-from-bottom-5">
      <div className="text-sm text-zinc-600 dark:text-zinc-400">
        Разрешить Яндекс Метрике и Google Analytics использовать cookie для анализа
        посещаемости? Подробнее в нашей{' '}
        <Link
          href="/privacy"
          className="underline hover:text-zinc-900 dark:hover:text-zinc-50"
        >
          политике конфиденциальности
        </Link>
        .
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={() => choose('false')}>
          Отклонить
        </Button>
        <Button size="sm" onClick={() => choose('true')}>
          Принять
        </Button>
      </div>
    </div>
  );
}
