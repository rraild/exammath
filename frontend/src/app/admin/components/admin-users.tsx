'use client';

import { useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { adminApi } from '@/entities/admin/api/admin-api';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const ROLE_LABELS: Record<string, string> = {
  student: 'Ученик',
  teacher: 'Учитель',
  admin: 'Админ',
};

export default function AdminUsers() {
  const [page, setPage] = useState(1);
  const { data: users, mutate } = useSWR(['admin-users', page], () =>
    adminApi.getUsers({ page, per_page: 50 }),
  );

  const handleSetRole = async (userId: number, role: string) => {
    try {
      await adminApi.setRole(userId, role);
      toast.success('Роль обновлена');
      mutate();
    } catch {
      toast.error('Ошибка обновления роли');
    }
  };

  const handleDelete = async (userId: number) => {
    try {
      await adminApi.deleteUser(userId);
      toast.success('Пользователь успешно удален');
      mutate();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      toast.error(err.response?.data?.detail || 'Ошибка при удалении пользователя');
    }
  };

  if (!users) return <div className="py-10 text-center text-gray-500">Загрузка...</div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">Управление пользователями</h2>
      </div>

      <div className="flex flex-col gap-3">
        {users.map((u) => (
          <div
            key={u.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-xl bg-white shadow-sm gap-4 transition-colors hover:bg-gray-50"
          >
            <div className="flex flex-col">
              <Link href={`/profile/${u.id}`} className="group w-fit">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-lg group-hover:text-purple-600 transition-colors">
                    {u.username}
                  </span>
                  <span className="text-xs px-2 py-0.5 bg-gray-100 rounded-full text-gray-600 font-medium">
                    ID: {u.id}
                  </span>
                </div>
              </Link>
              <span className="text-sm text-gray-500 mt-1">{u.email}</span>
              {u.full_name && (
                <span className="text-sm text-gray-400 mt-0.5">{u.full_name}</span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-[110px] justify-between"
                  >
                    {ROLE_LABELS[u.role] || u.role}
                    <span className="text-[10px] opacity-50">▼</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleSetRole(u.id, 'student')}>
                    Ученик
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleSetRole(u.id, 'teacher')}>
                    Учитель
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleSetRole(u.id, 'admin')}>
                    Админ
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" variant="destructive">
                    Удалить
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Вы абсолютно уверены?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Это действие нельзя отменить. Пользователь <b>{u.username}</b>,
                      все его решения, статистика и загруженные файлы будут удалены
                      навсегда.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Отмена</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => handleDelete(u.id)}
                      className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
                    >
                      Удалить
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-center gap-2 mt-6">
        <Button
          variant="outline"
          disabled={page <= 1}
          onClick={() => setPage((p) => p - 1)}
        >
          ◀
        </Button>
        <span className="flex items-center px-4 text-sm text-gray-600 font-medium">
          Страница {page}
        </span>
        <Button
          variant="outline"
          disabled={users.length < 50}
          onClick={() => setPage((p) => p + 1)}
        >
          ▶
        </Button>
      </div>
    </div>
  );
}
