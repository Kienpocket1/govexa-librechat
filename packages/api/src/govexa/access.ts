import { SystemRoles } from 'librechat-data-provider';
import type { GovexaDepartment } from '@librechat/data-schemas';

/**
 * GOVEXA: quy tắc quyền, hàm thuần.
 * - Lãnh đạo xã = role ADMIN: giao việc cho bất kỳ ai, xem mọi việc, quản lý phòng ban, mẫu định kỳ.
 * - Trưởng phòng (leaderIds): giao việc cho thành viên phòng mình, xem mọi việc của phòng.
 * - Cán bộ: tự giao cho mình, mời phối hợp; xem việc mình tạo, thực hiện hoặc phối hợp.
 */

export interface GovexaActor {
  id: string;
  isAdmin: boolean;
  /** Phòng mà người này là thành viên. */
  memberOf: string[];
  /** Phòng mà người này là trưởng phòng. */
  leaderOf: string[];
}

export interface TaskLike {
  creatorId: string;
  assigneeId: string;
  collaboratorIds?: string[];
  departmentId?: string;
}

export function buildActor(
  user: { id: string; role?: string },
  departments: GovexaDepartment[],
): GovexaActor {
  return {
    id: user.id,
    isAdmin: user.role === SystemRoles.ADMIN,
    memberOf: departments.filter((d) => d.memberIds.includes(user.id)).map((d) => d.id),
    leaderOf: departments.filter((d) => d.leaderIds.includes(user.id)).map((d) => d.id),
  };
}

/** Phòng của người thực hiện (phòng đầu tiên chứa họ); dùng để gắn việc vào phòng. */
export function departmentOf(userId: string, departments: GovexaDepartment[]): string | undefined {
  return departments.find((d) => d.memberIds.includes(userId))?.id;
}

export function canAssign(
  actor: GovexaActor,
  assigneeId: string,
  departments: GovexaDepartment[],
): boolean {
  if (actor.isAdmin || assigneeId === actor.id) {
    return true;
  }
  return departments.some((d) => actor.leaderOf.includes(d.id) && d.memberIds.includes(assigneeId));
}

export function isInvolved(actor: GovexaActor, task: TaskLike): boolean {
  return (
    task.creatorId === actor.id ||
    task.assigneeId === actor.id ||
    (task.collaboratorIds ?? []).includes(actor.id)
  );
}

export function canViewTask(actor: GovexaActor, task: TaskLike): boolean {
  return (
    actor.isAdmin ||
    isInvolved(actor, task) ||
    (task.departmentId != null && actor.leaderOf.includes(task.departmentId))
  );
}

/** Đổi trạng thái: người thực hiện, người giao, hoặc người quản lý phòng của việc. */
export function canUpdateTask(actor: GovexaActor, task: TaskLike): boolean {
  return (
    actor.isAdmin ||
    task.assigneeId === actor.id ||
    task.creatorId === actor.id ||
    (task.departmentId != null && actor.leaderOf.includes(task.departmentId))
  );
}

/** Mẫu định kỳ: ADMIN mọi phòng; trưởng phòng cho phòng mình. */
export function canManageRecurring(actor: GovexaActor, departmentId?: string): boolean {
  return actor.isAdmin || (departmentId != null && actor.leaderOf.includes(departmentId));
}
