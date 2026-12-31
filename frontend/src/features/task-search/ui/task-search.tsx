import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TYPE_NAMES, PART2_TYPES } from '@/shared/config/task-types';

interface TaskSearchProps {
  type: number | null;
  onType: (type: number | null) => void;
  onSearch: (search: string) => void;
  admin?: boolean;
  filtered?: boolean;
  initialSearch?: string;
}

export function TaskSearch({
  type,
  onType,
  onSearch,
  admin = false,
  filtered = false,
  initialSearch = '',
}: TaskSearchProps) {
  const [input, setInput] = useState(initialSearch);
  const [error, setError] = useState('');

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const search = input.trim();
    if (!admin && search && search.length < 3) {
      setError('Минимальная длина поиска — 3 символа');
      return;
    }
    if (search.length > 100) {
      setError('Максимальная длина поиска — 100 символов');
      return;
    }
    setError('');
    onSearch(search);
  }

  return (
    <>
      <form role="search" className="flex gap-3 mb-4" onSubmit={submit}>
        <Input
          aria-label="Поиск по тексту"
          placeholder={admin ? 'Поиск...' : '🔍 Поиск по тексту...'}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          className="flex-1"
        />
        <Button type="submit">Найти</Button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-red-500 mb-4">
          {error}
        </p>
      )}
      {!admin && (
        <p className="text-sm text-gray-500 mb-2 font-semibold">Тип задания:</p>
      )}
      <div className="flex flex-wrap gap-1.5 mb-4">
        <Button
          size="sm"
          variant={type === null && !filtered ? 'default' : 'outline'}
          onClick={() => onType(null)}
        >
          Все
        </Button>
        {Object.keys(TYPE_NAMES)
          .map(Number)
          .filter((n) => n > 0)
          .map((n) => (
            <Button
              key={n}
              size="sm"
              aria-pressed={type === n}
              variant={type === n ? 'default' : 'outline'}
              title={TYPE_NAMES[n]}
              onClick={() => onType(n)}
              className={
                !admin && PART2_TYPES.has(n)
                  ? type === n
                    ? 'bg-purple-600 hover:bg-purple-700 text-white'
                    : 'border-dashed'
                  : undefined
              }
            >
              {n}
            </Button>
          ))}
      </div>
    </>
  );
}
