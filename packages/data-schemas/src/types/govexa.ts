import type { Document, Types } from 'mongoose';

/** GOVEXA: việc, mẫu định kỳ, luồng trao đổi, tin nhắn, thông báo. ID người dùng lưu dạng chuỗi. */

export type GovexaTaskStatus = 'moi' | 'dang_lam' | 'hoan_thanh' | 'huy';

export interface IGovexaTask extends Document {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  creatorId: string;
  assigneeId: string;
  collaboratorIds: string[];
  departmentId?: string;
  dueAt?: Date;
  status: GovexaTaskStatus;
  completedAt?: Date;
  /** Việc sinh từ mẫu định kỳ: mẫu + kỳ (vd. 2026-12) để không sinh trùng. */
  recurringId?: string;
  periodKey?: string;
  tenantId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type GovexaCadenceKind = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface IGovexaRecurring extends Document {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  creatorId: string;
  assigneeId: string;
  departmentId?: string;
  /** weekly: day = thứ (0 = CN); monthly/quarterly: day = ngày trong tháng; yearly: month + day. */
  kind: GovexaCadenceKind;
  day: number;
  month?: number;
  /** Sinh việc trước hạn bao nhiêu ngày. */
  leadDays: number;
  /** Hạn của kỳ kế tiếp và thời điểm sinh việc cho kỳ đó (= nextDueAt - leadDays). */
  nextDueAt: Date;
  nextRunAt: Date;
  enabled: boolean;
  leaseUntil?: Date;
  tenantId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type GovexaThreadKind = 'direct' | 'group' | 'task';

export interface IGovexaThread extends Document {
  _id: Types.ObjectId;
  kind: GovexaThreadKind;
  name?: string;
  memberIds: string[];
  taskId?: string;
  lastMessageAt?: Date;
  /** userId -> lần cuối đọc luồng. */
  readAt?: Map<string, Date>;
  tenantId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IGovexaMessage extends Document {
  _id: Types.ObjectId;
  threadId: string;
  senderId: string;
  text: string;
  tenantId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IGovexaNotification extends Document {
  _id: Types.ObjectId;
  userId: string;
  kind: string;
  title: string;
  link?: string;
  /** Khóa chống trùng, vd. "due:<taskId>": mỗi khóa chỉ báo một lần cho một người. */
  key?: string;
  readAt?: Date;
  tenantId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
