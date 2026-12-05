import { logger } from '@librechat/data-schemas';
import type {
  GovexaTaskDoc,
  GovexaMethods,
  GovexaThreadDoc,
  GovexaMessageDoc,
  GovexaDepartment,
  GovexaRecurringDoc,
} from '@librechat/data-schemas';
import type { Response } from 'express';
import type { ServerRequest } from '~/types';
import type { GovexaActor } from './access';
import type { Cadence } from './cadence';
import {
  canAssign,
  buildActor,
  canViewTask,
  departmentOf,
  canUpdateTask,
  canManageRecurring,
} from './access';
import { nextDue, runAtFor } from './cadence';

export interface GovexaHandlersDeps extends GovexaMethods {
  addUserToGroup: (userId: string, groupId: string) => Promise<unknown>;
  removeUserFromGroup: (userId: string, groupId: string) => Promise<unknown>;
  deleteGroup: (groupId: string) => Promise<unknown>;
}

type Handler = (req: ServerRequest, res: Response) => Promise<Response | void>;

const STATUSES = ['moi', 'dang_lam', 'hoan_thanh', 'huy'] as const;
const OPEN = ['moi', 'dang_lam'] as const;
const KINDS = ['weekly', 'monthly', 'quarterly', 'yearly'] as const;
const DAY_MS = 86400_000;
/** Báo "sắp đến hạn" khi còn ít hơn chừng này. */
export const GOVEXA_DUE_SOON_MS: number = 2 * DAY_MS;

function str(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t.length > 0 && t.length <= max ? t : undefined;
}

function date(v: unknown): Date | undefined {
  if (typeof v !== 'string' && typeof v !== 'number') return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function ids(v: unknown): string[] {
  return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : [];
}

function toTask(t: GovexaTaskDoc, now = new Date()) {
  const open = (OPEN as readonly string[]).includes(t.status);
  return {
    id: t._id.toString(),
    title: t.title,
    description: t.description ?? '',
    creatorId: t.creatorId,
    assigneeId: t.assigneeId,
    collaboratorIds: t.collaboratorIds ?? [],
    departmentId: t.departmentId ?? null,
    dueAt: t.dueAt ? new Date(t.dueAt).toISOString() : null,
    status: t.status,
    overdue: open && t.dueAt != null && new Date(t.dueAt) < now,
    dueSoon:
      open &&
      t.dueAt != null &&
      new Date(t.dueAt) >= now &&
      new Date(t.dueAt).getTime() - now.getTime() < GOVEXA_DUE_SOON_MS,
    recurringId: t.recurringId ?? null,
    createdAt: t.createdAt ? new Date(t.createdAt).toISOString() : null,
  };
}

function toRecurring(r: GovexaRecurringDoc) {
  return {
    id: r._id.toString(),
    title: r.title,
    description: r.description ?? '',
    assigneeId: r.assigneeId,
    departmentId: r.departmentId ?? null,
    kind: r.kind,
    day: r.day,
    month: r.month ?? null,
    leadDays: r.leadDays,
    nextDueAt: new Date(r.nextDueAt).toISOString(),
    enabled: r.enabled,
  };
}

function toMessage(m: GovexaMessageDoc) {
  return {
    id: m._id.toString(),
    senderId: m.senderId,
    text: m.text,
    createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : null,
  };
}

function readAtOf(t: GovexaThreadDoc, userId: string): Date | undefined {
  const r = t.readAt as unknown as Record<string, Date> | Map<string, Date> | undefined;
  if (!r) return undefined;
  return r instanceof Map ? r.get(userId) : r[userId];
}

function toThread(t: GovexaThreadDoc, userId: string) {
  const read = readAtOf(t, userId);
  return {
    id: t._id.toString(),
    kind: t.kind,
    name: t.name ?? '',
    memberIds: t.memberIds,
    lastMessageAt: t.lastMessageAt ? new Date(t.lastMessageAt).toISOString() : null,
    unread: t.lastMessageAt != null && (read == null || new Date(read) < new Date(t.lastMessageAt)),
  };
}

/** GOVEXA: API /api/govexa. Quyền xem access.ts; dữ liệu qua methods của data-schemas. */
export function createGovexaHandlers(deps: GovexaHandlersDeps): Record<string, Handler> {
  async function context(req: ServerRequest) {
    const departments = await deps.govexaListDepartments();
    const user = req.user as { id?: string; _id?: { toString(): string }; role?: string };
    const id = user.id ?? user._id?.toString() ?? '';
    return { actor: buildActor({ id, role: user.role }, departments), departments };
  }

  /** Bọc handler: 401 khi chưa đăng nhập, 500 khi lỗi (không lộ chi tiết). */
  function wrap(
    name: string,
    fn: (
      req: ServerRequest,
      res: Response,
      ctx: { actor: GovexaActor; departments: GovexaDepartment[] },
    ) => Promise<Response | void>,
  ): Handler {
    return async (req, res) => {
      if (!req.user) return res.status(401).json({ code: 'unauthorized' });
      try {
        return await fn(req, res, await context(req));
      } catch (error) {
        logger.error(`[govexa] ${name} failed`, error);
        return res.status(500).json({ code: 'govexa_error' });
      }
    };
  }

  async function notifyMany(
    userIds: string[],
    except: string,
    n: { kind: string; title: string; link?: string },
  ) {
    await Promise.all(
      [...new Set(userIds)]
        .filter((u) => u && u !== except)
        .map((userId) => deps.govexaNotify({ userId, ...n })),
    );
  }

  async function loadVisibleTask(id: string, actor: GovexaActor) {
    const task = await deps.govexaGetTask(id);
    return task && canViewTask(actor, task) ? task : null;
  }

  return {
    me: wrap('me', async (_req, res, { actor }) => res.json(actor)),

    users: wrap('users', async (_req, res) => res.json(await deps.govexaListUsers())),

    /* ---------- Phòng ban ---------- */

    listDepartments: wrap('listDepartments', async (_req, res, { departments }) =>
      res.json(departments),
    ),

    createDepartment: wrap('createDepartment', async (req, res, { actor }) => {
      if (!actor.isAdmin) return res.status(403).json({ code: 'forbidden' });
      const body = req.body as { name?: unknown; description?: unknown };
      const name = str(body.name, 120);
      if (!name) return res.status(400).json({ code: 'invalid_name' });
      return res
        .status(201)
        .json(await deps.govexaCreateDepartment(name, str(body.description, 500)));
    }),

    /** Đặt lại toàn bộ thành viên và trưởng phòng; trưởng phòng phải là thành viên. */
    setDepartmentMembers: wrap('setDepartmentMembers', async (req, res, { actor, departments }) => {
      if (!actor.isAdmin) return res.status(403).json({ code: 'forbidden' });
      const { id } = req.params as { id: string };
      const dept = departments.find((d) => d.id === id);
      if (!dept) return res.status(404).json({ code: 'not_found' });
      const body = req.body as { memberIds?: unknown; leaderIds?: unknown };
      const known = new Set((await deps.govexaListUsers()).map((u) => u.id));
      const memberIds = ids(body.memberIds).filter((u) => known.has(u));
      const leaderIds = ids(body.leaderIds).filter((u) => memberIds.includes(u));
      for (const u of memberIds.filter((m) => !dept.memberIds.includes(m))) {
        await deps.addUserToGroup(u, id);
      }
      for (const u of dept.memberIds.filter((m) => !memberIds.includes(m))) {
        await deps.removeUserFromGroup(u, id);
      }
      return res.json(await deps.govexaSetDepartmentLeaders(id, leaderIds));
    }),

    deleteDepartment: wrap('deleteDepartment', async (req, res, { actor }) => {
      if (!actor.isAdmin) return res.status(403).json({ code: 'forbidden' });
      await deps.deleteGroup((req.params as { id: string }).id);
      return res.status(204).end();
    }),

    /* ---------- Việc ---------- */

    listTasks: wrap('listTasks', async (req, res, { actor }) => {
      const scope = (req.query as { scope?: string }).scope ?? 'mine';
      const filters: Record<string, Parameters<GovexaMethods['govexaListTasks']>[0] | null> = {
        mine: { involvesUserId: actor.id },
        assigned: { assigneeId: actor.id },
        created: { creatorId: actor.id },
        department: actor.leaderOf.length ? { departmentIds: actor.leaderOf } : null,
        all: actor.isAdmin ? {} : null,
      };
      const filter = filters[scope];
      if (filter === undefined) return res.status(400).json({ code: 'invalid_scope' });
      if (filter === null) return res.json([]);
      const now = new Date();
      const order = (st: string) => (STATUSES as readonly string[]).indexOf(st);
      const list = (await deps.govexaListTasks(filter))
        .map((t) => toTask(t, now))
        .sort(
          (a, b) =>
            order(a.status) - order(b.status) || (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'),
        );
      return res.json(list);
    }),

    getTask: wrap('getTask', async (req, res, { actor }) => {
      const task = await loadVisibleTask((req.params as { id: string }).id, actor);
      if (!task) return res.status(404).json({ code: 'not_found' });
      return res.json(toTask(task));
    }),

    createTask: wrap('createTask', async (req, res, { actor, departments }) => {
      const body = req.body as Record<string, unknown>;
      const title = str(body.title, 300);
      if (!title) return res.status(400).json({ code: 'invalid_title' });
      const assigneeId = str(body.assigneeId, 64) ?? actor.id;
      const known = new Set((await deps.govexaListUsers()).map((u) => u.id));
      if (!known.has(assigneeId)) return res.status(400).json({ code: 'invalid_assignee' });
      if (!canAssign(actor, assigneeId, departments)) {
        return res.status(403).json({ code: 'cannot_assign' });
      }
      const collaboratorIds = ids(body.collaboratorIds).filter(
        (u) => known.has(u) && u !== assigneeId,
      );
      const task = await deps.govexaCreateTask({
        title,
        description: str(body.description, 10_000),
        creatorId: actor.id,
        assigneeId,
        collaboratorIds,
        departmentId: departmentOf(assigneeId, departments),
        dueAt: date(body.dueAt),
        status: 'moi',
      });
      const link = `/tasks?id=${task._id.toString()}`;
      await notifyMany([assigneeId], actor.id, {
        kind: 'task_assigned',
        title: `Việc mới: ${title}`,
        link,
      });
      await notifyMany(collaboratorIds, actor.id, {
        kind: 'task_collab',
        title: `Mời phối hợp: ${title}`,
        link,
      });
      return res.status(201).json(toTask(task));
    }),

    updateTask: wrap('updateTask', async (req, res, { actor }) => {
      const task = await loadVisibleTask((req.params as { id: string }).id, actor);
      if (!task) return res.status(404).json({ code: 'not_found' });
      if (!canUpdateTask(actor, task)) return res.status(403).json({ code: 'forbidden' });
      const body = req.body as Record<string, unknown>;
      const set: Record<string, unknown> = {};
      if (typeof body.status === 'string') {
        if (!(STATUSES as readonly string[]).includes(body.status)) {
          return res.status(400).json({ code: 'invalid_status' });
        }
        set.status = body.status;
        set.completedAt = body.status === 'hoan_thanh' ? new Date() : undefined;
      }
      if (body.dueAt !== undefined) set.dueAt = date(body.dueAt);
      if (body.title !== undefined) {
        const title = str(body.title, 300);
        if (!title) return res.status(400).json({ code: 'invalid_title' });
        set.title = title;
      }
      const updated = await deps.govexaUpdateTask(task._id.toString(), set);
      if (!updated) return res.status(404).json({ code: 'not_found' });
      if (set.status && set.status !== task.status) {
        await notifyMany(
          [task.creatorId, task.assigneeId, ...(task.collaboratorIds ?? [])],
          actor.id,
          {
            kind: 'task_status',
            title: `Cập nhật trạng thái: ${task.title}`,
            link: `/tasks?id=${task._id.toString()}`,
          },
        );
      }
      return res.json(toTask(updated));
    }),

    /** Việc cần chú ý: việc mở của tôi (thực hiện/phối hợp), quá hạn trước, rồi theo hạn. */
    attention: wrap('attention', async (_req, res, { actor }) => {
      const now = new Date();
      const tasks = (await deps.govexaListTasks({ involvesUserId: actor.id, statuses: [...OPEN] }))
        .filter((t) => t.assigneeId === actor.id || (t.collaboratorIds ?? []).includes(actor.id))
        .map((t) => toTask(t, now))
        .sort((a, b) => {
          const rank = (x: ReturnType<typeof toTask>) => {
            if (x.overdue) return 0;
            return x.dueSoon ? 1 : 2;
          };
          return rank(a) - rank(b) || (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9');
        });
      return res.json(tasks.slice(0, 5));
    }),

    /** Luồng trao đổi của việc: tạo khi cần, thành viên = những người liên quan. */
    taskMessages: wrap('taskMessages', async (req, res, { actor }) => {
      const task = await loadVisibleTask((req.params as { id: string }).id, actor);
      if (!task) return res.status(404).json({ code: 'not_found' });
      const thread = await deps.govexaFindTaskThread(task._id.toString());
      if (!thread) return res.json([]);
      return res.json((await deps.govexaListMessages(thread._id.toString())).map(toMessage));
    }),

    postTaskMessage: wrap('postTaskMessage', async (req, res, { actor }) => {
      const task = await loadVisibleTask((req.params as { id: string }).id, actor);
      if (!task) return res.status(404).json({ code: 'not_found' });
      const text = str((req.body as { text?: unknown }).text, 4000);
      if (!text) return res.status(400).json({ code: 'invalid_text' });
      const taskId = task._id.toString();
      const members = [task.creatorId, task.assigneeId, ...(task.collaboratorIds ?? [])];
      const thread =
        (await deps.govexaFindTaskThread(taskId)) ??
        (await deps.govexaCreateThread({ kind: 'task', taskId, memberIds: members }));
      const msg = await deps.govexaAddMessage(thread._id.toString(), actor.id, text);
      await notifyMany(members, actor.id, {
        kind: 'task_message',
        title: `Trao đổi mới: ${task.title}`,
        link: `/tasks?id=${taskId}`,
      });
      return res.status(201).json(toMessage(msg));
    }),

    /* ---------- Định kỳ ---------- */

    listRecurring: wrap('listRecurring', async (_req, res, { actor }) => {
      if (!actor.isAdmin && actor.leaderOf.length === 0) return res.json([]);
      const list = await deps.govexaListRecurring(actor.isAdmin ? undefined : actor.leaderOf);
      return res.json(list.map(toRecurring));
    }),

    createRecurring: wrap('createRecurring', async (req, res, { actor, departments }) => {
      const body = req.body as Record<string, unknown>;
      const title = str(body.title, 300);
      const assigneeId = str(body.assigneeId, 64);
      const kind = body.kind as Cadence['kind'];
      const day = Number(body.day);
      const month = body.month == null ? undefined : Number(body.month);
      const leadDays = body.leadDays == null ? 5 : Number(body.leadDays);
      if (!title || !assigneeId || !(KINDS as readonly string[]).includes(kind)) {
        return res.status(400).json({ code: 'invalid_input' });
      }
      const dayOk = kind === 'weekly' ? day >= 0 && day <= 6 : day >= 1 && day <= 31;
      const monthOk = kind !== 'yearly' || (month != null && month >= 1 && month <= 12);
      if (!Number.isInteger(day) || !dayOk || !monthOk || !(leadDays >= 0 && leadDays <= 60)) {
        return res.status(400).json({ code: 'invalid_cadence' });
      }
      const departmentId = departmentOf(assigneeId, departments);
      if (!canManageRecurring(actor, departmentId) || !canAssign(actor, assigneeId, departments)) {
        return res.status(403).json({ code: 'forbidden' });
      }
      const cadence: Cadence = { kind, day, month };
      const due = nextDue(cadence, new Date());
      const r = await deps.govexaCreateRecurring({
        title,
        description: str(body.description, 10_000),
        creatorId: actor.id,
        assigneeId,
        departmentId,
        kind,
        day,
        month,
        leadDays,
        nextDueAt: due,
        nextRunAt: runAtFor(due, leadDays),
        enabled: true,
      });
      return res.status(201).json(toRecurring(r));
    }),

    updateRecurring: wrap('updateRecurring', async (req, res, { actor }) => {
      const r = await deps.govexaGetRecurring((req.params as { id: string }).id);
      if (!r || !canManageRecurring(actor, r.departmentId)) {
        return res.status(404).json({ code: 'not_found' });
      }
      const body = req.body as { enabled?: unknown };
      if (typeof body.enabled !== 'boolean') return res.status(400).json({ code: 'invalid_input' });
      const updated = await deps.govexaUpdateRecurring(r._id.toString(), { enabled: body.enabled });
      return res.json(updated ? toRecurring(updated) : null);
    }),

    /* ---------- Trao đổi trực tuyến ---------- */

    listThreads: wrap('listThreads', async (_req, res, { actor }) => {
      const threads = await deps.govexaListThreadsFor(actor.id);
      return res.json(threads.map((t) => toThread(t, actor.id)));
    }),

    /** 1-1 (một người, không tên) dùng lại luồng cũ; còn lại tạo nhóm. */
    createThread: wrap('createThread', async (req, res, { actor }) => {
      const body = req.body as { memberIds?: unknown; name?: unknown };
      const known = new Set((await deps.govexaListUsers()).map((u) => u.id));
      const others = ids(body.memberIds).filter((u) => known.has(u) && u !== actor.id);
      if (others.length === 0) return res.status(400).json({ code: 'invalid_members' });
      const name = str(body.name, 120);
      if (others.length === 1 && !name) {
        const existing = await deps.govexaFindDirectThread(actor.id, others[0]);
        if (existing) return res.json(toThread(existing, actor.id));
        const t = await deps.govexaCreateThread({
          kind: 'direct',
          memberIds: [actor.id, others[0]],
        });
        return res.status(201).json(toThread(t, actor.id));
      }
      const t = await deps.govexaCreateThread({
        kind: 'group',
        name,
        memberIds: [actor.id, ...others],
      });
      return res.status(201).json(toThread(t, actor.id));
    }),

    threadMessages: wrap('threadMessages', async (req, res, { actor }) => {
      const t = await deps.govexaGetThread((req.params as { id: string }).id);
      if (!t || !t.memberIds.includes(actor.id)) return res.status(404).json({ code: 'not_found' });
      const after = date((req.query as { after?: string }).after);
      const list = await deps.govexaListMessages(t._id.toString(), after);
      await deps.govexaMarkThreadRead(t._id.toString(), actor.id);
      return res.json(list.map(toMessage));
    }),

    postThreadMessage: wrap('postThreadMessage', async (req, res, { actor }) => {
      const t = await deps.govexaGetThread((req.params as { id: string }).id);
      if (!t || !t.memberIds.includes(actor.id)) return res.status(404).json({ code: 'not_found' });
      const text = str((req.body as { text?: unknown }).text, 4000);
      if (!text) return res.status(400).json({ code: 'invalid_text' });
      const msg = await deps.govexaAddMessage(t._id.toString(), actor.id, text);
      return res.status(201).json(toMessage(msg));
    }),

    /* ---------- Thông báo, đếm ---------- */

    notifications: wrap('notifications', async (_req, res, { actor }) => {
      const items = await deps.govexaListNotifications(actor.id);
      return res.json(
        items.map((n) => ({
          id: n._id.toString(),
          kind: n.kind,
          title: n.title,
          link: n.link ?? null,
          read: n.readAt != null,
          createdAt: n.createdAt ? new Date(n.createdAt).toISOString() : null,
        })),
      );
    }),

    readNotifications: wrap('readNotifications', async (req, res, { actor }) => {
      const body = req.body as { ids?: unknown };
      await deps.govexaMarkNotificationsRead(actor.id, body.ids ? ids(body.ids) : undefined);
      return res.status(204).end();
    }),

    counts: wrap('counts', async (_req, res, { actor }) => {
      const [open, unreadThreads, unreadNotifications] = await Promise.all([
        deps.govexaListTasks({ assigneeId: actor.id, statuses: [...OPEN] }),
        deps.govexaCountUnreadThreads(actor.id),
        deps.govexaCountUnreadNotifications(actor.id),
      ]);
      return res.json({ openTasks: open.length, unreadThreads, unreadNotifications });
    }),
  };
}
