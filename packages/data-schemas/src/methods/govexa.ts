import type { Model } from 'mongoose';
import type {
  IUser,
  IGroup,
  IGovexaTask,
  IGovexaThread,
  IGovexaMessage,
  IGovexaRecurring,
  GovexaTaskStatus,
  IGovexaNotification,
} from '~/types';

/** Bộ lọc việc dạng dữ liệu thuần; quyền xem được tính ở packages/api/src/govexa/access.ts. */
export interface GovexaTaskFilter {
  /** Việc mà người này tạo, thực hiện hoặc phối hợp. */
  involvesUserId?: string;
  assigneeId?: string;
  creatorId?: string;
  departmentIds?: string[];
  statuses?: GovexaTaskStatus[];
  dueBefore?: Date;
  limit?: number;
}

export interface GovexaUserSummary {
  id: string;
  name: string;
  email: string;
  role?: string;
}

export interface GovexaDepartment {
  id: string;
  name: string;
  description?: string;
  memberIds: string[];
  leaderIds: string[];
}

type Lean<T> = Omit<T, keyof import('mongoose').Document> & {
  _id: import('mongoose').Types.ObjectId;
};
export type GovexaTaskDoc = Lean<IGovexaTask>;
export type GovexaRecurringDoc = Lean<IGovexaRecurring>;
export type GovexaThreadDoc = Lean<IGovexaThread>;
export type GovexaMessageDoc = Lean<IGovexaMessage>;
export type GovexaNotificationDoc = Lean<IGovexaNotification>;

export interface GovexaMethods {
  govexaListUsers(): Promise<GovexaUserSummary[]>;
  govexaListDepartments(): Promise<GovexaDepartment[]>;
  govexaCreateDepartment(name: string, description?: string): Promise<GovexaDepartment>;
  govexaSetDepartmentLeaders(
    groupId: string,
    leaderIds: string[],
  ): Promise<GovexaDepartment | null>;
  govexaListTasks(f: GovexaTaskFilter): Promise<GovexaTaskDoc[]>;
  govexaGetTask(id: string): Promise<GovexaTaskDoc | null>;
  govexaCreateTask(data: Partial<IGovexaTask>): Promise<GovexaTaskDoc>;
  govexaUpdateTask(id: string, set: Partial<IGovexaTask>): Promise<GovexaTaskDoc | null>;
  govexaListOpenTasksDueBefore(before: Date): Promise<GovexaTaskDoc[]>;
  govexaCreateRecurring(data: Partial<IGovexaRecurring>): Promise<GovexaRecurringDoc>;
  govexaUpdateRecurring(
    id: string,
    set: Partial<IGovexaRecurring>,
  ): Promise<GovexaRecurringDoc | null>;
  govexaGetRecurring(id: string): Promise<GovexaRecurringDoc | null>;
  govexaListRecurring(departmentIds?: string[]): Promise<GovexaRecurringDoc[]>;
  govexaClaimDueRecurring(now: Date, leaseMs: number): Promise<GovexaRecurringDoc | null>;
  govexaSpawnRecurringTask(data: Partial<IGovexaTask>): Promise<GovexaTaskDoc | null>;
  govexaFindDirectThread(a: string, b: string): Promise<GovexaThreadDoc | null>;
  govexaFindTaskThread(taskId: string): Promise<GovexaThreadDoc | null>;
  govexaCreateThread(data: Partial<IGovexaThread>): Promise<GovexaThreadDoc>;
  govexaGetThread(id: string): Promise<GovexaThreadDoc | null>;
  govexaSetThreadMembers(id: string, memberIds: string[]): Promise<GovexaThreadDoc | null>;
  govexaListThreadsFor(userId: string, kinds?: string[]): Promise<GovexaThreadDoc[]>;
  govexaAddMessage(threadId: string, senderId: string, text: string): Promise<GovexaMessageDoc>;
  govexaListMessages(threadId: string, after?: Date): Promise<GovexaMessageDoc[]>;
  govexaMarkThreadRead(threadId: string, userId: string): Promise<void>;
  govexaCountUnreadThreads(userId: string): Promise<number>;
  govexaNotify(data: {
    userId: string;
    kind: string;
    title: string;
    link?: string;
    key?: string;
  }): Promise<void>;
  govexaListNotifications(userId: string, limit?: number): Promise<GovexaNotificationDoc[]>;
  govexaCountUnreadNotifications(userId: string): Promise<number>;
  govexaMarkNotificationsRead(userId: string, ids?: string[]): Promise<void>;
}

export function createGovexaMethods(mongoose: typeof import('mongoose')): GovexaMethods {
  const Task = () => mongoose.models.GovexaTask as Model<IGovexaTask>;
  const Recurring = () => mongoose.models.GovexaRecurring as Model<IGovexaRecurring>;
  const Thread = () => mongoose.models.GovexaThread as Model<IGovexaThread>;
  const Message = () => mongoose.models.GovexaMessage as Model<IGovexaMessage>;
  const Notification = () => mongoose.models.GovexaNotification as Model<IGovexaNotification>;
  const Group = () => mongoose.models.Group as Model<IGroup>;
  const User = () => mongoose.models.User as Model<IUser>;

  /* ---------- Người dùng, phòng ban ---------- */

  // ponytail: tải toàn bộ user/phòng; cỡ một xã (vài chục người) là đủ, phân trang khi lên cấp huyện.
  async function govexaListUsers(): Promise<GovexaUserSummary[]> {
    const users = await User()
      .find({}, 'name username email role')
      .sort({ name: 1 })
      .lean<Array<Lean<IUser>>>();
    return users.map((u) => ({
      id: u._id.toString(),
      name: u.name || u.username || u.email,
      email: u.email,
      role: u.role,
    }));
  }

  function toDepartment(g: Lean<IGroup>): GovexaDepartment {
    return {
      id: g._id.toString(),
      name: g.name,
      description: g.description,
      memberIds: g.memberIds ?? [],
      leaderIds: g.leaderIds ?? [],
    };
  }

  async function govexaListDepartments(): Promise<GovexaDepartment[]> {
    const groups = await Group()
      .find({ source: 'local' }, 'name description memberIds leaderIds')
      .sort({ name: 1 })
      .lean<Array<Lean<IGroup>>>();
    return groups.map(toDepartment);
  }

  async function govexaCreateDepartment(name: string, description?: string) {
    const g = await Group().create({ name, description, source: 'local', memberIds: [] });
    return toDepartment(g.toObject() as Lean<IGroup>);
  }

  /** Đặt danh sách trưởng phòng; trưởng phòng luôn là thành viên. Đổi thành viên dùng addUserToGroup/removeUserFromGroup để cache nhóm đúng. */
  async function govexaSetDepartmentLeaders(groupId: string, leaderIds: string[]) {
    const g = await Group()
      .findByIdAndUpdate(groupId, { $set: { leaderIds } }, { new: true })
      .lean<Lean<IGroup>>();
    return g ? toDepartment(g) : null;
  }

  /* ---------- Việc ---------- */

  function buildTaskQuery(f: GovexaTaskFilter): Record<string, unknown> {
    const and: Record<string, unknown>[] = [];
    if (f.involvesUserId) {
      const u = f.involvesUserId;
      and.push({ $or: [{ assigneeId: u }, { creatorId: u }, { collaboratorIds: u }] });
    }
    if (f.assigneeId) and.push({ assigneeId: f.assigneeId });
    if (f.creatorId) and.push({ creatorId: f.creatorId });
    if (f.departmentIds) and.push({ departmentId: { $in: f.departmentIds } });
    if (f.statuses) and.push({ status: { $in: f.statuses } });
    if (f.dueBefore) and.push({ dueAt: { $lte: f.dueBefore } });
    return and.length ? { $and: and } : {};
  }

  async function govexaListTasks(f: GovexaTaskFilter) {
    return Task()
      .find(buildTaskQuery(f))
      .sort({ status: 1, dueAt: 1, createdAt: -1 })
      .limit(f.limit ?? 200)
      .lean<Array<Lean<IGovexaTask>>>();
  }

  async function govexaGetTask(id: string) {
    if (!mongoose.isValidObjectId(id)) return null;
    return Task().findById(id).lean<Lean<IGovexaTask>>();
  }

  async function govexaCreateTask(data: Partial<IGovexaTask>) {
    const t = await Task().create(data);
    return t.toObject() as Lean<IGovexaTask>;
  }

  async function govexaUpdateTask(id: string, set: Partial<IGovexaTask>) {
    return Task().findByIdAndUpdate(id, { $set: set }, { new: true }).lean<Lean<IGovexaTask>>();
  }

  /** Việc chưa xong có hạn trước `before` (dùng để báo sắp hạn / quá hạn). */
  async function govexaListOpenTasksDueBefore(before: Date) {
    return Task()
      .find({ status: { $in: ['moi', 'dang_lam'] }, dueAt: { $lte: before } })
      .lean<Array<Lean<IGovexaTask>>>();
  }

  /* ---------- Mẫu định kỳ ---------- */

  async function govexaCreateRecurring(data: Partial<IGovexaRecurring>) {
    const r = await Recurring().create(data);
    return r.toObject() as Lean<IGovexaRecurring>;
  }

  async function govexaUpdateRecurring(id: string, set: Partial<IGovexaRecurring>) {
    return Recurring()
      .findByIdAndUpdate(id, { $set: set }, { new: true })
      .lean<Lean<IGovexaRecurring>>();
  }

  async function govexaGetRecurring(id: string) {
    if (!mongoose.isValidObjectId(id)) return null;
    return Recurring().findById(id).lean<Lean<IGovexaRecurring>>();
  }

  async function govexaListRecurring(departmentIds?: string[]) {
    const q = departmentIds ? { departmentId: { $in: departmentIds } } : {};
    return Recurring().find(q).sort({ nextDueAt: 1 }).lean<Array<Lean<IGovexaRecurring>>>();
  }

  /** Nhận một mẫu đến hạn bằng lease, an toàn khi chạy nhiều bản. */
  async function govexaClaimDueRecurring(now: Date, leaseMs: number) {
    return Recurring()
      .findOneAndUpdate(
        {
          enabled: true,
          nextRunAt: { $lte: now },
          $or: [{ leaseUntil: null }, { leaseUntil: { $lte: now } }],
        },
        { $set: { leaseUntil: new Date(now.getTime() + leaseMs) } },
        { sort: { nextRunAt: 1 }, new: true },
      )
      .lean<Lean<IGovexaRecurring>>();
  }

  /** Sinh việc cho một kỳ; trả null nếu kỳ đó đã sinh (chỉ mục unique recurringId+periodKey). */
  async function govexaSpawnRecurringTask(data: Partial<IGovexaTask>) {
    try {
      return await govexaCreateTask(data);
    } catch (error) {
      if ((error as { code?: number }).code === 11000) return null;
      throw error;
    }
  }

  /* ---------- Luồng trao đổi ---------- */

  async function govexaFindDirectThread(a: string, b: string) {
    return Thread()
      .findOne({ kind: 'direct', memberIds: { $all: [a, b], $size: 2 } })
      .lean<Lean<IGovexaThread>>();
  }

  async function govexaFindTaskThread(taskId: string) {
    return Thread().findOne({ kind: 'task', taskId }).lean<Lean<IGovexaThread>>();
  }

  async function govexaCreateThread(data: Partial<IGovexaThread>) {
    const t = await Thread().create(data);
    return t.toObject() as Lean<IGovexaThread>;
  }

  async function govexaGetThread(id: string) {
    if (!mongoose.isValidObjectId(id)) return null;
    return Thread().findById(id).lean<Lean<IGovexaThread>>();
  }

  async function govexaSetThreadMembers(id: string, memberIds: string[]) {
    return Thread()
      .findByIdAndUpdate(id, { $set: { memberIds } }, { new: true })
      .lean<Lean<IGovexaThread>>();
  }

  async function govexaListThreadsFor(userId: string, kinds: string[] = ['direct', 'group']) {
    return Thread()
      .find({ memberIds: userId, kind: { $in: kinds } })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .limit(200)
      .lean<Array<Lean<IGovexaThread>>>();
  }

  async function govexaAddMessage(threadId: string, senderId: string, text: string) {
    const m = await Message().create({ threadId, senderId, text });
    const at = m.createdAt ?? new Date();
    await Thread().updateOne(
      { _id: threadId },
      { $set: { lastMessageAt: at, [`readAt.${senderId}`]: at } },
    );
    return m.toObject() as Lean<IGovexaMessage>;
  }

  async function govexaListMessages(threadId: string, after?: Date) {
    const q: Record<string, unknown> = { threadId };
    if (after) q.createdAt = { $gt: after };
    return Message().find(q).sort({ createdAt: 1 }).limit(500).lean<Array<Lean<IGovexaMessage>>>();
  }

  async function govexaMarkThreadRead(threadId: string, userId: string) {
    await Thread().updateOne({ _id: threadId }, { $set: { [`readAt.${userId}`]: new Date() } });
  }

  /** Số luồng 1-1/nhóm có tin mới hơn lần đọc cuối của người dùng. */
  async function govexaCountUnreadThreads(userId: string) {
    const threads = await Thread()
      .find({ memberIds: userId, kind: { $in: ['direct', 'group'] }, lastMessageAt: { $ne: null } })
      .select('lastMessageAt readAt')
      .lean<Array<{ lastMessageAt?: Date; readAt?: Record<string, Date> }>>();
    return threads.filter((t) => {
      const read = t.readAt?.[userId];
      return t.lastMessageAt != null && (read == null || read < t.lastMessageAt);
    }).length;
  }

  /* ---------- Thông báo ---------- */

  /** Tạo thông báo; có `key` thì mỗi người chỉ nhận một lần cho khóa đó. */
  async function govexaNotify(data: {
    userId: string;
    kind: string;
    title: string;
    link?: string;
    key?: string;
  }) {
    if (!data.key) {
      await Notification().create(data);
      return;
    }
    await Notification().updateOne(
      { userId: data.userId, key: data.key },
      { $setOnInsert: data },
      { upsert: true },
    );
  }

  async function govexaListNotifications(userId: string, limit = 30) {
    return Notification()
      .find({ userId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean<Array<Lean<IGovexaNotification>>>();
  }

  async function govexaCountUnreadNotifications(userId: string) {
    return Notification().countDocuments({ userId, readAt: null });
  }

  async function govexaMarkNotificationsRead(userId: string, ids?: string[]) {
    const q: Record<string, unknown> = { userId, readAt: null };
    if (ids) q._id = { $in: ids.filter((id) => mongoose.isValidObjectId(id)) };
    await Notification().updateMany(q, { $set: { readAt: new Date() } });
  }

  return {
    govexaListUsers,
    govexaListDepartments,
    govexaCreateDepartment,
    govexaSetDepartmentLeaders,
    govexaListTasks,
    govexaGetTask,
    govexaCreateTask,
    govexaUpdateTask,
    govexaListOpenTasksDueBefore,
    govexaCreateRecurring,
    govexaUpdateRecurring,
    govexaGetRecurring,
    govexaListRecurring,
    govexaClaimDueRecurring,
    govexaSpawnRecurringTask,
    govexaFindDirectThread,
    govexaFindTaskThread,
    govexaCreateThread,
    govexaGetThread,
    govexaSetThreadMembers,
    govexaListThreadsFor,
    govexaAddMessage,
    govexaListMessages,
    govexaMarkThreadRead,
    govexaCountUnreadThreads,
    govexaNotify,
    govexaListNotifications,
    govexaCountUnreadNotifications,
    govexaMarkNotificationsRead,
  };
}
