import http from '@/shared/api/http';
import type { SchoolClass, ClassMember } from '@/entities/user/model/types';

export interface ClassCreate {
  name: string;
  description?: string | null;
}

export interface ClassAddMember {
  user_id: number;
  role: string;
}

export interface ClassMemberDetail {
  id: number;
  username: string;
  full_name?: string | null;
  role: string;
}

export interface ClassAssignmentResponse {
  variant_id: number;
  title: string;
  assigned_at: string;
  deadline?: string | null;
}

export interface ClassDetailResponse {
  id: number;
  name: string;
  members: ClassMemberDetail[];
  assignments: ClassAssignmentResponse[];
}

export const classApi = {
  getList: () => http.get<SchoolClass[]>('/classes').then((r) => r.data),

  getDetails: (classId: number) =>
    http.get<ClassDetailResponse>(`/classes/${classId}/details`).then((r) => r.data),

  create: (data: ClassCreate) =>
    http.post<SchoolClass>('/classes', data).then((r) => r.data),

  delete: (classId: number) => http.delete(`/classes/${classId}`).then((r) => r.data),

  addMember: (classId: number, data: ClassAddMember) =>
    http.post<ClassMember>(`/classes/${classId}/members`, data).then((r) => r.data),

  removeMember: (classId: number, userId: number) =>
    http.delete(`/classes/${classId}/members/${userId}`).then((r) => r.data),
};
