import http from '@/shared/api/http';
import type { UserStats, TypeStatItem, User, PublicUser } from '../model/types';

export interface HistoryItem {
  id: number;
  task_id: number;
  is_correct: boolean;
  answer?: string | null;
  created_at: string;
}

export const profileApi = {
  getMyStats: () => http.get<UserStats>('/profile/stats').then((r) => r.data),
  getMyTypeStats: () =>
    http.get<TypeStatItem[]>('/profile/type-stats').then((r) => r.data),
  getMyHistory: () => http.get<HistoryItem[]>('/profile/history').then((r) => r.data),

  deleteAccount: () => http.delete('/profile/me').then((r) => r.data),
  updateProfile: (data: { full_name: string }) =>
    http.put<User>('/profile/me', data).then((r) => r.data),

  changePassword: (data: { old_password: string; new_password: string }) =>
    http.post('/profile/change-password', data).then((r) => r.data),

  getUserProfile: (userId: number) =>
    http.get<PublicUser>(`/profile/user/${userId}`).then((r) => r.data),
  getUserStats: (userId: number) =>
    http.get<UserStats>(`/profile/user/${userId}/stats`).then((r) => r.data),
  getUserTypeStats: (userId: number) =>
    http.get<TypeStatItem[]>(`/profile/user/${userId}/type-stats`).then((r) => r.data),
  getUserHistory: (userId: number) =>
    http.get<HistoryItem[]>(`/profile/user/${userId}/history`).then((r) => r.data),
};
