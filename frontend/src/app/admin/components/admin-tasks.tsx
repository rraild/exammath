'use client';

import useSWR from 'swr';
import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TaskSearch } from '@/features/task-search/ui/task-search';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { adminApi } from '@/entities/admin/api/admin-api';
import { TYPE_NAMES } from '@/shared/config/task-types';
import type { Task } from '@/entities/task/model/types';
import EditTaskModal from './edit-task-modal';

function truncateText(text: string, max: number) {
  const clean = text
    .replace(/\[IMG:[^\]]+\]/g, '[картинка]')
    .replace(/vec\([^)]+\)/g, '→')
    .replace(/\([^/]+\/[^)]+\)/g, '(дробь)');
  return clean.length <= max ? clean : clean.substring(0, max) + '...';
}

export default function AdminTasks() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [taskType, setTaskType] = useState<number | null>(null);
  const [activeFilter, setActiveFilter] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const { data, error, mutate } = useSWR(
    ['admin-tasks', page, taskType, activeFilter, search],
    () =>
      adminApi.getTasks({
        page,
        per_page: 10,
        task_type: taskType ?? undefined,
        search: search || undefined,
        filter: activeFilter ?? undefined,
      }),
  );
  const { tasks = [], pages = 1, total = 0 } = data ?? {};

  const handleFilterClick = (filter: string) => {
    setActiveFilter((prev) => (prev === filter ? null : filter));
    setTaskType(null);
    setPage(1);
  };

  const handleTypeClick = (t: number | null) => {
    setTaskType(t);
    setActiveFilter(null);
    setPage(1);
  };

  return (
    <div>
      <TaskSearch
        admin
        filtered={!!activeFilter}
        type={taskType}
        onType={handleTypeClick}
        onSearch={(query) => {
          setPage(1);
          setSearch(query);
        }}
      />
      {error && <p role="alert">Не удалось загрузить задания</p>}
      <div className="flex flex-wrap gap-1.5 mb-4">
        <Button
          size="sm"
          variant={activeFilter === 'untyped' ? 'default' : 'outline'}
          className={
            activeFilter === 'untyped'
              ? 'bg-orange-600 hover:bg-orange-700'
              : 'border-orange-400 text-orange-600 hover:bg-orange-50'
          }
          onClick={() => handleFilterClick('untyped')}
        >
          ⚠️ Без типа
        </Button>
        <Button
          size="sm"
          variant={activeFilter === 'no_answer' ? 'default' : 'outline'}
          className={
            activeFilter === 'no_answer'
              ? 'bg-red-600 hover:bg-red-700'
              : 'border-red-400 text-red-600 hover:bg-red-50'
          }
          onClick={() => handleFilterClick('no_answer')}
        >
          ❌ Без ответа (1-12)
        </Button>
      </div>

      <p className="text-sm text-gray-500 mb-4">
        Всего: <b>{total}</b> | Стр. {page}/{pages}
      </p>

      {editingTask && (
        <EditTaskModal
          task={editingTask}
          onClose={() => setEditingTask(null)}
          onSaved={() => {
            setEditingTask(null);
            void mutate();
          }}
        />
      )}

      <div className="space-y-3">
        {tasks.map((task) => (
          <Card key={task.id}>
            <CardContent className="py-3 px-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <Badge variant="outline">#{task.id}</Badge>
                    <Badge>
                      №{task.task_type} {TYPE_NAMES[task.task_type] ?? '???'}
                    </Badge>
                    <span className="text-xs text-gray-400 font-mono">
                      {task.fipi_id}
                    </span>
                    {task.task_type >= 1 && task.task_type <= 12 && !task.answer && (
                      <Badge variant="secondary" className="bg-red-100 text-red-800">
                        ❌ нет ответа
                      </Badge>
                    )}
                    {task.answer && (
                      <Badge
                        variant="secondary"
                        className="bg-green-100 text-green-800"
                      >
                        ✓ {task.answer}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-gray-700">
                    {truncateText(task.text, 150)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditingTask(task)}
                >
                  ✏️
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Pagination page={page} pages={pages} onChange={setPage} />
    </div>
  );
}
