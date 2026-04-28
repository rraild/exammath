'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { taskApi } from '@/entities/task/api/task-api';
import { TaskCard } from '@/widgets/task-card/ui/task-card';
import { TYPE_NAMES } from '@/shared/config/task-types';
import type { SchoolClass } from '@/entities/user/model/types';
import type { VariantCreate, VariantUpdate } from '@/entities/variant/api/variant-api';
import type { Variant } from '@/entities/variant/model/types';

interface VariantEditorProps {
  classes: SchoolClass[];
  initialData?: Variant;
  createMsg: string;
  createLoading: boolean;
  onSubmit: (data: VariantCreate | VariantUpdate) => Promise<boolean>;
  onCancel?: () => void;
  onSuccess?: () => void;
}

export function VariantEditor({
  classes,
  initialData,
  createMsg,
  createLoading,
  onSubmit,
  onCancel,
  onSuccess,
}: VariantEditorProps) {
  const [title, setTitle] = useState(initialData?.title || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [selectedTaskIds, setSelectedTaskIds] = useState<number[]>(
    initialData?.tasks.map((t) => t.id) || [],
  );
  const [selectedClassId, setSelectedClassId] = useState<number | null>(
    initialData?.class_id || null,
  );
  const [isPublic, setIsPublic] = useState(initialData?.is_public || false);

  const [showCatalog, setShowCatalog] = useState(false);
  const [page, setPage] = useState(1);
  const [taskType, setTaskType] = useState<number | null>(null);

  const { data, isLoading } = useSWR(
    showCatalog ? ['tasks-catalog', page, taskType] : null,
    () => taskApi.getList({ page, per_page: 10, task_type: taskType ?? undefined }),
    { keepPreviousData: true },
  );

  const tasks = data?.tasks || [];
  const pages = data?.pages || 1;

  const toggleTask = (id: number) => {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((tid) => tid !== id) : [...prev, id],
    );
  };

  const handleSubmit = async () => {
    const ok = await onSubmit({
      title,
      description: description || undefined,
      task_ids: selectedTaskIds,
      class_id: selectedClassId,
      is_public: isPublic,
    });

    if (ok && !initialData) {
      setTitle('');
      setDescription('');
      setSelectedTaskIds([]);
      setSelectedClassId(null);
      setIsPublic(false);
      setShowCatalog(false);
      onSuccess?.();
    }
  };

  return (
    <Card className="mb-8 border-purple-200">
      <CardHeader>
        <h2 className="font-bold text-lg">
          {initialData ? 'Редактирование варианта' : 'Новый вариант'}
        </h2>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Input
          placeholder="Название варианта"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Input
          placeholder="Описание (необязательно)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="flex gap-4 items-center flex-wrap">
          <Button variant="secondary" onClick={() => setShowCatalog(!showCatalog)}>
            {showCatalog ? 'Скрыть каталог' : 'Выбрать из каталога заданий'}
          </Button>
          <span className="text-sm text-gray-600">
            Выбрано заданий: <b>{selectedTaskIds.length}</b>
          </span>
        </div>

        {showCatalog && (
          <div className="border rounded-md p-4 bg-gray-50 flex flex-col gap-4 shadow-inner">
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant={taskType === null ? 'default' : 'outline'}
                onClick={() => {
                  setTaskType(null);
                  setPage(1);
                }}
              >
                Все
              </Button>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((t) => (
                <Button
                  key={t}
                  size="sm"
                  variant={taskType === t ? 'default' : 'outline'}
                  onClick={() => {
                    setTaskType(t);
                    setPage(1);
                  }}
                  title={TYPE_NAMES[t]}
                >
                  {t}
                </Button>
              ))}
              <div className="w-px bg-gray-300 mx-1" />
              {Array.from({ length: 7 }, (_, i) => i + 13).map((t) => (
                <Button
                  key={t}
                  size="sm"
                  variant={taskType === t ? 'default' : 'outline'}
                  className={
                    taskType === t
                      ? 'bg-purple-600 text-white hover:bg-purple-700'
                      : 'border-dashed'
                  }
                  onClick={() => {
                    setTaskType(t);
                    setPage(1);
                  }}
                  title={TYPE_NAMES[t]}
                >
                  {t}
                </Button>
              ))}
            </div>

            {isLoading && tasks.length === 0 ? (
              <div className="text-center py-4 text-gray-500">Загрузка...</div>
            ) : (
              <div className="flex flex-col gap-4 mt-2">
                {tasks.map((task, i) => {
                  const isSelected = selectedTaskIds.includes(task.id);
                  return (
                    <div
                      key={task.id}
                      className={`relative border-2 rounded-xl transition-colors ${
                        isSelected
                          ? 'border-purple-500 bg-purple-50/50'
                          : 'border-transparent'
                      }`}
                    >
                      <TaskCard task={task} index={(page - 1) * 10 + i + 1} />
                      <div className="absolute top-4 right-4 flex items-center gap-2 bg-white/95 p-2 rounded shadow border">
                        <label className="text-sm font-bold cursor-pointer flex items-center gap-2 select-none">
                          <input
                            type="checkbox"
                            className="w-5 h-5 accent-purple-600 cursor-pointer"
                            checked={isSelected}
                            onChange={() => toggleTask(task.id)}
                          />
                          В вариант
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {pages > 1 && (
              <div className="flex justify-center gap-2 mt-4">
                <Button
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  ◀
                </Button>
                <span className="flex items-center px-4 text-sm text-gray-600">
                  {page} / {pages}
                </span>
                <Button
                  variant="outline"
                  disabled={page >= pages}
                  onClick={() => setPage(page + 1)}
                >
                  ▶
                </Button>
              </div>
            )}
          </div>
        )}

        <div>
          <label className="text-sm font-medium mb-1 block">Класс</label>
          <select
            className="border rounded px-3 py-2 text-sm w-full max-w-sm"
            value={selectedClassId ?? ''}
            onChange={(e) =>
              setSelectedClassId(e.target.value ? Number(e.target.value) : null)
            }
          >
            <option value="">Без класса</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm cursor-pointer w-fit">
          <input
            type="checkbox"
            className="w-4 h-4"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
          />
          Публичный вариант
        </label>

        {createMsg && (
          <p
            className={
              createMsg.includes('успешно')
                ? 'text-green-600 text-sm font-medium'
                : 'text-red-500 text-sm font-medium'
            }
          >
            {createMsg}
          </p>
        )}

        <div className="flex gap-2 pt-2">
          <Button
            onClick={handleSubmit}
            disabled={createLoading || !title || selectedTaskIds.length === 0}
          >
            {createLoading
              ? 'Сохранение...'
              : initialData
                ? 'Сохранить изменения'
                : 'Создать вариант'}
          </Button>
          {onCancel && (
            <Button variant="outline" onClick={onCancel} disabled={createLoading}>
              Отмена
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
