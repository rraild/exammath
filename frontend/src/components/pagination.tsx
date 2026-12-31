import { Button } from '@/components/ui/button';

interface PaginationProps {
  page: number;
  pages: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, pages, onChange }: PaginationProps) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Страницы" className="flex justify-center gap-2 mt-6">
      <Button
        variant="outline"
        aria-label="Предыдущая страница"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        ◀
      </Button>
      <span className="flex items-center px-4 text-sm">
        {page} / {pages}
      </span>
      <Button
        variant="outline"
        aria-label="Следующая страница"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        ▶
      </Button>
    </nav>
  );
}
