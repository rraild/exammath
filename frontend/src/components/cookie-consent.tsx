'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export function CookieConsent() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('cookie-consent');
    if (!consent) {
      setShow(true);
    }
  }, []);

  const accept = () => {
    localStorage.setItem('cookie-consent', 'true');
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg shadow-lg p-4 flex flex-col gap-3 transition-in slide-in-from-bottom-5">
      <div className="text-sm text-zinc-600 dark:text-zinc-400">
        Мы используем файлы cookie для улучшения работы сайта. Продолжая использовать
        сайт, вы соглашаетесь с нашей{' '}
        <Link
          href="/privacy"
          className="underline hover:text-zinc-900 dark:hover:text-zinc-50"
        >
          Политикой конфиденциальности
        </Link>
        .
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={() => setShow(false)}>
          Закрыть
        </Button>
        <Button size="sm" onClick={accept}>
          Принять
        </Button>
      </div>
    </div>
  );
}
