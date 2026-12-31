import type { Task } from '@/entities/task/model/types';
import type { User, SchoolClass } from '@/entities/user/model/types';
import type { Variant } from '@/entities/variant/model/types';
import type { Solution } from '@/entities/solution/model/types';

export const date = '2026-03-16T12:00:00Z';
export const student: User = {
  id: 7,
  username: 'vera',
  email: 'vera@example.com',
  role: 'student',
  full_name: 'Вера Орлова',
  created_at: date,
};
export const teacher: User = {
  id: 8,
  username: 'oleg',
  email: 'oleg@example.com',
  role: 'teacher',
  created_at: date,
};
export const admin: User = {
  id: 9,
  username: 'olga',
  email: 'olga@example.com',
  role: 'admin',
  created_at: date,
};
export const group: SchoolClass = {
  id: 3,
  name: '11Б',
  description: 'Алгебра',
  created_by: 9,
  created_at: date,
  members: [teacher, student].map((user, index) => ({
    ...user,
    user_id: user.id,
    id: index + 20,
  })),
};
export const task: Task = {
  id: 42,
  fipi_id: 'ALG-42',
  text: 'Вычислите 7 + 5',
  task_type: 7,
  images: [],
  inline_images: [],
  tables: [],
  likes: 9,
  dislikes: 2,
  difficulty: 36,
  total_attempts: 8,
  solved_count: 5,
};
export const catalog = { tasks: [task], page: 1, pages: 3, total: 23 };
export const variant: Variant = {
  id: 6,
  title: 'Пробный ЕГЭ',
  description: 'Первая часть',
  class_id: group.id,
  is_public: false,
  created_by: teacher.id,
  created_at: date,
  tasks: [task],
};
export const draft: Solution = {
  id: 51,
  user_id: student.id,
  task_id: task.id,
  username: student.username,
  is_correct: null,
  content: [{ type: 'text', value: 'Разложим на слагаемые' }],
  files: [
    { id: 64, filename: 'notes.txt', filepath: 'random.txt', file_type: 'text/plain' },
  ],
  created_at: date,
  updated_at: date,
};
