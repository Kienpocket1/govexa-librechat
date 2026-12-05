import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { GovexaMethods } from './govexa';
import { createGovexaMethods } from './govexa';
import { createModels } from '~/models';

jest.mock('~/config/winston', () => ({
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
}));

let mongoServer: InstanceType<typeof MongoMemoryServer>;
let m: GovexaMethods;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  Object.assign(mongoose.models, createModels(mongoose));
  m = createGovexaMethods(mongoose);
  await mongoose.connect(mongoServer.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

describe('GOVEXA tasks', () => {
  it('filters by involvement, department and status', async () => {
    await m.govexaCreateTask({
      title: 'A',
      creatorId: 'lead',
      assigneeId: 'u1',
      departmentId: 'vp',
    });
    await m.govexaCreateTask({
      title: 'B',
      creatorId: 'lead',
      assigneeId: 'u2',
      collaboratorIds: ['u1'],
      departmentId: 'kt',
      status: 'hoan_thanh',
    });
    await m.govexaCreateTask({ title: 'C', creatorId: 'u3', assigneeId: 'u3', departmentId: 'kt' });

    const mine = await m.govexaListTasks({ involvesUserId: 'u1' });
    expect(mine.map((t) => t.title).sort()).toEqual(['A', 'B']);
    const kt = await m.govexaListTasks({ departmentIds: ['kt'], statuses: ['moi', 'dang_lam'] });
    expect(kt.map((t) => t.title)).toEqual(['C']);
  });
});

describe('GOVEXA recurring', () => {
  it('claims a due template once per lease and never spawns the same period twice', async () => {
    const now = new Date();
    const r = await m.govexaCreateRecurring({
      title: 'Báo cáo tháng',
      creatorId: 'lead',
      assigneeId: 'u1',
      kind: 'monthly',
      day: 20,
      leadDays: 5,
      nextDueAt: new Date(now.getTime() + 86400_000),
      nextRunAt: new Date(now.getTime() - 1000),
    });
    const first = await m.govexaClaimDueRecurring(now, 60_000);
    expect(first?._id.toString()).toBe(r._id.toString());
    expect(await m.govexaClaimDueRecurring(now, 60_000)).toBeNull();

    const data = {
      title: 'x',
      creatorId: 'lead',
      assigneeId: 'u1',
      recurringId: r._id.toString(),
      periodKey: '2026-12',
    };
    expect(await m.govexaSpawnRecurringTask(data)).not.toBeNull();
    expect(await m.govexaSpawnRecurringTask(data)).toBeNull();
  });
});

describe('GOVEXA threads', () => {
  it('counts unread threads from each member read time', async () => {
    const t = await m.govexaCreateThread({ kind: 'direct', memberIds: ['a', 'b'] });
    const id = t._id.toString();
    expect(await m.govexaCountUnreadThreads('b')).toBe(0);
    await m.govexaAddMessage(id, 'a', 'chào');
    expect(await m.govexaCountUnreadThreads('a')).toBe(0);
    expect(await m.govexaCountUnreadThreads('b')).toBe(1);
    await m.govexaMarkThreadRead(id, 'b');
    expect(await m.govexaCountUnreadThreads('b')).toBe(0);
    expect((await m.govexaFindDirectThread('b', 'a'))?._id.toString()).toBe(id);
  });
});

describe('GOVEXA notifications', () => {
  it('dedupes keyed notifications and marks read', async () => {
    await m.govexaNotify({ userId: 'u9', kind: 'task_due_soon', title: 'x', key: 'due:1' });
    await m.govexaNotify({ userId: 'u9', kind: 'task_due_soon', title: 'x', key: 'due:1' });
    await m.govexaNotify({ userId: 'u9', kind: 'task_assigned', title: 'y' });
    expect(await m.govexaCountUnreadNotifications('u9')).toBe(2);
    await m.govexaMarkNotificationsRead('u9');
    expect(await m.govexaCountUnreadNotifications('u9')).toBe(0);
  });
});
