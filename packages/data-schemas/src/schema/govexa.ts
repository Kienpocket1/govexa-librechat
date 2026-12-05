import { Schema } from 'mongoose';
import type {
  IGovexaTask,
  IGovexaThread,
  IGovexaMessage,
  IGovexaRecurring,
  IGovexaNotification,
} from '~/types';

const tenantId = { type: String, index: true };

export const govexaTaskSchema: Schema<IGovexaTask> = new Schema<IGovexaTask>(
  {
    title: { type: String, required: true },
    description: String,
    creatorId: { type: String, required: true, index: true },
    assigneeId: { type: String, required: true, index: true },
    collaboratorIds: { type: [String], default: [], index: true },
    departmentId: { type: String, index: true },
    dueAt: { type: Date, index: true },
    status: {
      type: String,
      enum: ['moi', 'dang_lam', 'hoan_thanh', 'huy'],
      default: 'moi',
      index: true,
    },
    completedAt: Date,
    recurringId: String,
    periodKey: String,
    tenantId,
  },
  { timestamps: true },
);
govexaTaskSchema.index(
  { recurringId: 1, periodKey: 1 },
  { unique: true, partialFilterExpression: { recurringId: { $type: 'string' } } },
);

export const govexaRecurringSchema: Schema<IGovexaRecurring> = new Schema<IGovexaRecurring>(
  {
    title: { type: String, required: true },
    description: String,
    creatorId: { type: String, required: true },
    assigneeId: { type: String, required: true },
    departmentId: { type: String, index: true },
    kind: { type: String, enum: ['weekly', 'monthly', 'quarterly', 'yearly'], required: true },
    day: { type: Number, required: true },
    month: Number,
    leadDays: { type: Number, default: 5 },
    nextDueAt: { type: Date, required: true },
    nextRunAt: { type: Date, required: true, index: true },
    enabled: { type: Boolean, default: true },
    leaseUntil: Date,
    tenantId,
  },
  { timestamps: true },
);

export const govexaThreadSchema: Schema<IGovexaThread> = new Schema<IGovexaThread>(
  {
    kind: { type: String, enum: ['direct', 'group', 'task'], required: true },
    name: String,
    memberIds: { type: [String], default: [] },
    taskId: { type: String, index: true },
    lastMessageAt: Date,
    readAt: { type: Map, of: Date, default: {} },
    tenantId,
  },
  { timestamps: true },
);
govexaThreadSchema.index({ memberIds: 1, lastMessageAt: -1 });

export const govexaMessageSchema: Schema<IGovexaMessage> = new Schema<IGovexaMessage>(
  {
    threadId: { type: String, required: true },
    senderId: { type: String, required: true },
    text: { type: String, required: true },
    tenantId,
  },
  { timestamps: true },
);
govexaMessageSchema.index({ threadId: 1, createdAt: 1 });

export const govexaNotificationSchema: Schema<IGovexaNotification> =
  new Schema<IGovexaNotification>(
    {
      userId: { type: String, required: true },
      kind: { type: String, required: true },
      title: { type: String, required: true },
      link: String,
      key: String,
      readAt: Date,
      tenantId,
    },
    { timestamps: true },
  );
govexaNotificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
govexaNotificationSchema.index(
  { userId: 1, key: 1 },
  { unique: true, partialFilterExpression: { key: { $type: 'string' } } },
);
