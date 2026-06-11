import Link from 'next/link';
import Image from 'next/image';

export function Footer() {
  return (
    <footer className="bg-gray-800 text-gray-400 py-6">
      <div className="max-w-6xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-6 md:gap-4">
        <div className="text-center md:text-left text-xs space-y-2 md:space-y-1 order-2 md:order-1">
          <p>&copy; 2026 exammath.ru</p>
          <Link href="/privacy" className="hover:text-white underline transition block">
            Политика конфиденциальности
          </Link>
        </div>

        <div className="text-center order-1 md:order-2">
          <p className="text-sm">Разработано учеником школы 1576</p>
          <p className="text-xs mt-1">
            при поддержке эксперта ЕГЭ по информатике{' '}
            <Link
              href="https://examinf.ru"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-300 hover:text-white underline transition"
            >
              Талачева Зарифа Рафаэльевича
            </Link>
          </p>
        </div>

        <div className="order-3 flex justify-center md:justify-end md:w-32">
          <Link
            href="https://github.com/Vovadm/exammath.ru"
            target="_blank"
            rel="noopener noreferrer"
            className="opacity-70 hover:opacity-100 transition"
            aria-label="GitHub"
          >
            <Image src="/github-mark-white.svg" alt="GitHub" width={24} height={24} />
          </Link>
        </div>
      </div>
    </footer>
  );
}
