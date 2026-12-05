import type { GovexaDepartment } from '@librechat/data-schemas';
import { buildActor, canAssign, canViewTask, canUpdateTask, canManageRecurring } from './access';
import { nextDue, periodKey, runAtFor } from './cadence';

const depts: GovexaDepartment[] = [
  { id: 'vp', name: 'Văn phòng', memberIds: ['truongVP', 'canbo1'], leaderIds: ['truongVP'] },
  { id: 'kt', name: 'Kinh tế', memberIds: ['truongKT', 'canbo2'], leaderIds: ['truongKT'] },
];
const admin = buildActor({ id: 'chutich', role: 'ADMIN' }, depts);
const leaderVP = buildActor({ id: 'truongVP', role: 'USER' }, depts);
const staff1 = buildActor({ id: 'canbo1', role: 'USER' }, depts);
const staff2 = buildActor({ id: 'canbo2', role: 'USER' }, depts);

describe('GOVEXA access', () => {
  it('builds membership and leadership from departments', () => {
    expect(leaderVP).toMatchObject({ isAdmin: false, memberOf: ['vp'], leaderOf: ['vp'] });
    expect(admin.isAdmin).toBe(true);
  });

  it('lets admin assign anyone, leaders only their department, staff only themselves', () => {
    expect(canAssign(admin, 'canbo2', depts)).toBe(true);
    expect(canAssign(leaderVP, 'canbo1', depts)).toBe(true);
    expect(canAssign(leaderVP, 'canbo2', depts)).toBe(false);
    expect(canAssign(staff1, 'canbo1', depts)).toBe(true);
    expect(canAssign(staff1, 'canbo2', depts)).toBe(false);
  });

  it('shows a task to involved people, its department leader and admin only', () => {
    const task = {
      creatorId: 'truongVP',
      assigneeId: 'canbo1',
      collaboratorIds: ['canbo2'],
      departmentId: 'vp',
    };
    expect(canViewTask(staff1, task)).toBe(true);
    expect(canViewTask(staff2, task)).toBe(true);
    expect(canViewTask(leaderVP, task)).toBe(true);
    expect(canViewTask(admin, task)).toBe(true);
    const other = { ...task, collaboratorIds: [] };
    expect(canViewTask(staff2, other)).toBe(false);
    expect(canViewTask(buildActor({ id: 'truongKT' }, depts), other)).toBe(false);
  });

  it('lets collaborators view but not change status', () => {
    const task = {
      creatorId: 'truongVP',
      assigneeId: 'canbo1',
      collaboratorIds: ['canbo2'],
      departmentId: 'vp',
    };
    expect(canUpdateTask(staff2, task)).toBe(false);
    expect(canUpdateTask(staff1, task)).toBe(true);
  });

  it('limits recurring templates to admin and the department leader', () => {
    expect(canManageRecurring(admin, 'kt')).toBe(true);
    expect(canManageRecurring(leaderVP, 'vp')).toBe(true);
    expect(canManageRecurring(leaderVP, 'kt')).toBe(false);
    expect(canManageRecurring(staff1, 'vp')).toBe(false);
  });
});

describe('GOVEXA cadence (giờ VN, hạn 17:00)', () => {
  /** 17:00 giờ VN = 10:00 UTC */
  const vn17 = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d, 10));

  it('monthly: same month if still ahead, else next month, clamped to month end', () => {
    expect(nextDue({ kind: 'monthly', day: 20 }, vn17(2026, 12, 1))).toEqual(vn17(2026, 12, 20));
    expect(nextDue({ kind: 'monthly', day: 20 }, vn17(2026, 12, 20))).toEqual(vn17(2027, 1, 20));
    expect(nextDue({ kind: 'monthly', day: 31 }, vn17(2027, 2, 1))).toEqual(vn17(2027, 2, 28));
  });

  it('quarterly and yearly', () => {
    expect(nextDue({ kind: 'quarterly', day: 15 }, vn17(2026, 10, 1))).toEqual(vn17(2026, 12, 15));
    expect(nextDue({ kind: 'yearly', day: 10, month: 1 }, vn17(2026, 12, 1))).toEqual(
      vn17(2027, 1, 10),
    );
  });

  it('weekly picks the next given weekday', () => {
    // 2026-12-01 là thứ Ba; thứ Sáu = 5 -> 2026-12-04
    expect(nextDue({ kind: 'weekly', day: 5 }, vn17(2026, 12, 1))).toEqual(vn17(2026, 12, 4));
    expect(nextDue({ kind: 'weekly', day: 2 }, vn17(2026, 12, 1))).toEqual(vn17(2026, 12, 8));
  });

  it('period keys and run time', () => {
    expect(periodKey({ kind: 'monthly', day: 20 }, vn17(2026, 12, 20))).toBe('2026-12');
    expect(periodKey({ kind: 'weekly', day: 5 }, vn17(2026, 12, 4))).toBe('2026-12-04');
    expect(runAtFor(vn17(2026, 12, 20), 5)).toEqual(vn17(2026, 12, 15));
  });
});
