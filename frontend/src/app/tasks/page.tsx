'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import useSWR from 'swr';
import { taskApi } from '@/entities/task/api/task-api';
import { TaskCard } from '@/widgets/task-card/ui/task-card';
import { TYPE_NAMES } from '@/shared/config/task-types';
import { TaskSearch } from '@/features/task-search/ui/task-search';
import { Pagination } from '@/components/pagination';
import { useScroll } from '@/lib/use-scroll';

function TasksContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const selected = Number(searchParams.get('type'));
  const taskType =
    selected > 0 && Object.hasOwn(TYPE_NAMES, selected) ? selected : null;
  const requestedPage = Number(searchParams.get('page'));
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const appliedSearch = searchParams.get('search')?.slice(0, 100) ?? '';

  const { data, error, isLoading } = useSWR(
    ['tasks', page, taskType, appliedSearch],
    () =>
      taskApi.getList({
        page,
        per_page: 10,
        task_type: taskType ?? undefined,
        search: appliedSearch || undefined,
      }),
    { revalidateOnFocus: false, keepPreviousData: true },
  );

  const tasks = data?.tasks || [];
  const total = data?.total || 0;
  const pages = data?.pages || 1;

  useScroll('tasks', !isLoading);

  const updateUrl = (
    newPage: number,
    newType: number | null,
    search = appliedSearch,
  ) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', newPage.toString());
    if (search) params.set('search', search);
    else params.delete('search');
    if (newType !== null) {
      params.set('type', newType.toString());
    } else {
      params.delete('type');
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Банк заданий</h1>

      <TaskSearch
        key={appliedSearch}
        initialSearch={appliedSearch}
        type={taskType}
        onSearch={(search) => updateUrl(1, taskType, search)}
        onType={(t) => updateUrl(1, t)}
      />
      {error && (
        <p role="alert" className="text-red-500 text-sm mb-4">
          Ошибка при загрузке заданий
        </p>
      )}

      <p className="text-sm text-gray-500 mb-4">
        Показано: <b>{tasks.length}</b> из {total}
      </p>

      {isLoading && !tasks.length ? (
        <div className="text-center py-10 text-gray-500">Загрузка заданий...</div>
      ) : (
        <>
          {tasks.map((task, i) => (
            <TaskCard key={task.id} task={task} index={(page - 1) * 10 + i + 1} />
          ))}

          <Pagination
            page={page}
            pages={pages}
            onChange={(next) => updateUrl(next, taskType)}
          />
        </>
      )}
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense
      fallback={<div className="text-center py-20 text-gray-500">Загрузка...</div>}
    >
      <TasksContent />
    </Suspense>
  );
}
