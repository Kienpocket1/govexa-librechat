import { logger } from '@librechat/data-schemas';
import type { GovexaMethods } from '@librechat/data-schemas';
import type { Cadence } from './cadence';
import { nextDue, periodKey, runAtFor } from './cadence';
import { GOVEXA_DUE_SOON_MS } from './handlers';

const LEASE_MS = 5 * 60_000;
/** Giới hạn số mẫu xử lý mỗi nhịp để một nhịp không chạy quá lâu. */
const MAX_PER_TICK = 50;

/** Sinh việc cho các mẫu đến kỳ, rồi dời mẫu sang kỳ kế tiếp. Trả số việc đã sinh. */
export async function runGovexaRecurring(
  deps: GovexaMethods,
  now: Date = new Date(),
): Promise<number> {
  let spawned = 0;
  for (let i = 0; i < MAX_PER_TICK; i++) {
    const r = await deps.govexaClaimDueRecurring(now, LEASE_MS);
    if (!r) break;
    const cadence: Cadence = { kind: r.kind, day: r.day, month: r.month };
    const due = new Date(r.nextDueAt);
    const key = periodKey(cadence, due);
    const task = await deps.govexaSpawnRecurringTask({
      title: `${r.title} (kỳ ${key})`,
      description: r.description,
      creatorId: r.creatorId,
      assigneeId: r.assigneeId,
      collaboratorIds: [],
      departmentId: r.departmentId,
      dueAt: due,
      status: 'moi',
      recurringId: r._id.toString(),
      periodKey: key,
    });
    if (task) {
      spawned++;
      await deps.govexaNotify({
        userId: r.assigneeId,
        kind: 'task_recurring',
        title: `Việc định kỳ: ${task.title}`,
        link: `/tasks?id=${task._id.toString()}`,
      });
    }
    // Kỳ kế tiếp tính sau max(hạn vừa xử lý, now) để mẫu bị dừng lâu không sinh dồn các kỳ cũ.
    const next = nextDue(cadence, due > now ? due : now);
    await deps.govexaUpdateRecurring(r._id.toString(), {
      nextDueAt: next,
      nextRunAt: runAtFor(next, r.leadDays),
      leaseUntil: undefined,
    });
  }
  return spawned;
}

/** Báo sắp hạn / quá hạn cho người thực hiện; khóa due:/overdue: để mỗi việc chỉ báo một lần. */
export async function notifyGovexaDue(deps: GovexaMethods, now: Date = new Date()): Promise<void> {
  const tasks = await deps.govexaListOpenTasksDueBefore(
    new Date(now.getTime() + GOVEXA_DUE_SOON_MS),
  );
  for (const t of tasks) {
    const overdue = t.dueAt != null && new Date(t.dueAt) < now;
    const id = t._id.toString();
    await deps.govexaNotify({
      userId: t.assigneeId,
      kind: overdue ? 'task_overdue' : 'task_due_soon',
      title: overdue ? `Quá hạn: ${t.title}` : `Sắp đến hạn: ${t.title}`,
      link: `/tasks?id=${id}`,
      key: `${overdue ? 'overdue' : 'due'}:${id}`,
    });
  }
}

/**
 * Vòng nền mỗi phút: sinh việc định kỳ và báo hạn.
 * ponytail: polling 60 giây trong tiến trình API; lease giữ an toàn khi nhiều bản chạy song song.
 * Cần chính xác đến giây hoặc tải lớn thì chuyển sang hàng đợi job (Redis).
 */
export function startGovexaLoop(deps: GovexaMethods, intervalMs = 60_000): () => void {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await runGovexaRecurring(deps);
      await notifyGovexaDue(deps);
    } catch (error) {
      logger.error('[govexa] background tick failed', error);
    } finally {
      running = false;
    }
  };
  const timer = setInterval(tick, intervalMs);
  timer.unref();
  void tick();
  return () => clearInterval(timer);
}
