'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export function useScroll(baseKey: string, isReady: boolean) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const key = `${baseKey}-${pathname}?${searchParams.toString()}`;

  useEffect(() => {
    const handleScroll = () => {
      sessionStorage.setItem(key, window.scrollY.toString());
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [key]);

  useEffect(() => {
    if (isReady) {
      const saved = sessionStorage.getItem(key);
      if (saved) {
        setTimeout(() => {
          window.scrollTo(0, parseInt(saved, 10));
        }, 10);
      }
    }
  }, [isReady, key]);
}
