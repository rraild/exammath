import type { GetTasksParams } from '@/entities/task/api/task-api';
import http from '@/shared/api/http';
import type { TaskListResponse } from '@/entities/task/model/types';
import type { User } from '@/entities/user/model/types';

export interface AdminStats {
  total_tasks: number;
  total_users: number;
  tasks_by_type: Record<string, number>;
}

export const adminApi = {
  updateTask: (
    id: number,
    data: {
      text: string;
      answer: string | null;
      task_type: number;
      hint: string | null;
    },
  ) => http.put('/admin/tasks/' + id, data),

  getTasks: (params: GetTasksParams) =>
    http.get<TaskListResponse>('/admin/tasks', { params }).then((r) => r.data),

  getUsers: (params: { page: number; per_page: number }) =>
    http.get<User[]>('/admin/users', { params }).then((r) => r.data),

  setRole: (userId: number, role: string) =>
    http
      .put(`/admin/users/${userId}/role`, null, { params: { role } })
      .then((r) => r.data),

  deleteUser: (userId: number) =>
    http.delete(`/admin/users/${userId}`).then((r) => r.data),

  getStats: () => http.get('/admin/stats').then((r) => r.data),
};
