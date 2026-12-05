/** GOVEXA: kiểu dữ liệu và lời gọi API /api/govexa (Phối hợp, Định kỳ, Trao đổi, Thông báo, Phòng ban). */
import { govexa as url } from './api-endpoints';
import request from './request';

export type TGovexaTaskStatus = 'moi' | 'dang_lam' | 'hoan_thanh' | 'huy';
export type TGovexaTaskScope = 'mine' | 'assigned' | 'created' | 'department' | 'all';
export type TGovexaCadenceKind = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface TGovexaMe {
  id: string;
  isAdmin: boolean;
  memberOf: string[];
  leaderOf: string[];
}

export interface TGovexaUser {
  id: string;
  name: string;
  email: string;
  role?: string;
}

export interface TGovexaDepartment {
  id: string;
  name: string;
  description?: string;
  memberIds: string[];
  leaderIds: string[];
}

export interface TGovexaTask {
  id: string;
  title: string;
  description: string;
  creatorId: string;
  assigneeId: string;
  collaboratorIds: string[];
  departmentId: string | null;
  dueAt: string | null;
  status: TGovexaTaskStatus;
  overdue: boolean;
  dueSoon: boolean;
  recurringId: string | null;
  createdAt: string | null;
}

export interface TGovexaCreateTask {
  title: string;
  description?: string;
  assigneeId?: string;
  collaboratorIds?: string[];
  dueAt?: string;
}

export interface TGovexaRecurring {
  id: string;
  title: string;
  description: string;
  assigneeId: string;
  departmentId: string | null;
  kind: TGovexaCadenceKind;
  day: number;
  month: number | null;
  leadDays: number;
  nextDueAt: string;
  enabled: boolean;
}

export interface TGovexaCreateRecurring {
  title: string;
  description?: string;
  assigneeId: string;
  kind: TGovexaCadenceKind;
  day: number;
  month?: number;
  leadDays?: number;
}

export interface TGovexaThread {
  id: string;
  kind: 'direct' | 'group' | 'task';
  name: string;
  memberIds: string[];
  lastMessageAt: string | null;
  unread: boolean;
}

export interface TGovexaMessage {
  id: string;
  senderId: string;
  text: string;
  createdAt: string | null;
}

export interface TGovexaNotification {
  id: string;
  kind: string;
  title: string;
  link: string | null;
  read: boolean;
  createdAt: string | null;
}

export interface TGovexaCounts {
  openTasks: number;
  unreadThreads: number;
  unreadNotifications: number;
}

export const govexaService = {
  me: (): Promise<TGovexaMe> => request.get(url('me')),
  users: (): Promise<TGovexaUser[]> => request.get(url('users')),
  counts: (): Promise<TGovexaCounts> => request.get(url('counts')),
  attention: (): Promise<TGovexaTask[]> => request.get(url('attention')),

  departments: (): Promise<TGovexaDepartment[]> => request.get(url('departments')),
  createDepartment: (body: { name: string; description?: string }): Promise<TGovexaDepartment> =>
    request.post(url('departments'), body),
  setDepartmentMembers: (
    id: string,
    body: { memberIds: string[]; leaderIds: string[] },
  ): Promise<TGovexaDepartment> =>
    request.put(url(`departments/${encodeURIComponent(id)}/members`), body),
  deleteDepartment: (id: string): Promise<void> =>
    request.delete(url(`departments/${encodeURIComponent(id)}`)),

  tasks: (scope: TGovexaTaskScope): Promise<TGovexaTask[]> =>
    request.get(url(`tasks?scope=${encodeURIComponent(scope)}`)),
  task: (id: string): Promise<TGovexaTask> => request.get(url(`tasks/${encodeURIComponent(id)}`)),
  createTask: (body: TGovexaCreateTask): Promise<TGovexaTask> => request.post(url('tasks'), body),
  updateTask: (
    id: string,
    body: { status?: TGovexaTaskStatus; dueAt?: string | null; title?: string },
  ): Promise<TGovexaTask> => request.patch(url(`tasks/${encodeURIComponent(id)}`), body),
  taskMessages: (id: string): Promise<TGovexaMessage[]> =>
    request.get(url(`tasks/${encodeURIComponent(id)}/messages`)),
  postTaskMessage: (id: string, text: string): Promise<TGovexaMessage> =>
    request.post(url(`tasks/${encodeURIComponent(id)}/messages`), { text }),

  recurring: (): Promise<TGovexaRecurring[]> => request.get(url('recurring')),
  createRecurring: (body: TGovexaCreateRecurring): Promise<TGovexaRecurring> =>
    request.post(url('recurring'), body),
  updateRecurring: (id: string, body: { enabled: boolean }): Promise<TGovexaRecurring> =>
    request.patch(url(`recurring/${encodeURIComponent(id)}`), body),

  threads: (): Promise<TGovexaThread[]> => request.get(url('threads')),
  createThread: (body: { memberIds: string[]; name?: string }): Promise<TGovexaThread> =>
    request.post(url('threads'), body),
  threadMessages: (id: string): Promise<TGovexaMessage[]> =>
    request.get(url(`threads/${encodeURIComponent(id)}/messages`)),
  postThreadMessage: (id: string, text: string): Promise<TGovexaMessage> =>
    request.post(url(`threads/${encodeURIComponent(id)}/messages`), { text }),

  notifications: (): Promise<TGovexaNotification[]> => request.get(url('notifications')),
  readNotifications: (ids?: string[]): Promise<void> =>
    request.post(url('notifications/read'), ids ? { ids } : {}),
};
