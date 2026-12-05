/**
 * GOVEXA: dữ liệu GIẢ để thử Phối hợp công việc / Định kỳ / Trao đổi.
 * Chạy: node config/govexa-seed.js   (cần MongoDB; đọc GOVEXA_SEED_PASSWORD trong .env, thiếu thì sinh mới và ghi vào .env)
 * Chạy lại an toàn: bỏ qua user/phòng/việc đã có.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const { User } = require('@librechat/data-schemas').createModels(mongoose);
require('module-alias')({ base: path.resolve(__dirname, '..', 'api') });
const { registerUser } = require('~/server/services/AuthService');
const { nextDue, runAtFor } = require('@librechat/api');
const models = require('~/models');
const { silentExit } = require('./helpers');
const connect = require('./connect');

const ENV = path.resolve(__dirname, '..', '.env');

function seedPassword() {
  if (process.env.GOVEXA_SEED_PASSWORD) return process.env.GOVEXA_SEED_PASSWORD;
  const pw = crypto.randomBytes(12).toString('base64url');
  fs.appendFileSync(
    ENV,
    `\n# Mật khẩu chung các tài khoản seed GOVEXA (chỉ máy dev)\nGOVEXA_SEED_PASSWORD=${pw}\n`,
  );
  return pw;
}

const PEOPLE = [
  { key: 'ld', email: 'lanhdao@govexa.test', name: 'Trần Văn Lãnh', admin: true },
  { key: 'tvp', email: 'truong.vp@govexa.test', name: 'Lê Thị Văn', dept: 'vp', leader: true },
  { key: 'tkt', email: 'truong.kt@govexa.test', name: 'Phạm Văn Tế', dept: 'kt', leader: true },
  { key: 'vp1', email: 'canbo.vp1@govexa.test', name: 'Nguyễn Thị Hoa', dept: 'vp' },
  { key: 'vp2', email: 'canbo.vp2@govexa.test', name: 'Đỗ Văn Minh', dept: 'vp' },
  { key: 'kt1', email: 'canbo.kt1@govexa.test', name: 'Hoàng Thị Lan', dept: 'kt' },
  { key: 'kt2', email: 'canbo.kt2@govexa.test', name: 'Vũ Văn Nam', dept: 'kt' },
];
const DEPTS = { vp: 'Văn phòng HĐND - UBND', kt: 'Phòng Kinh tế' };

(async () => {
  await connect();
  const password = seedPassword();
  const id = {};

  for (const p of PEOPLE) {
    let u = await User.findOne({ email: p.email });
    if (!u) {
      const username = p.email.split('@')[0].replace(/\./g, '');
      const user = { email: p.email, password, confirm_password: password, name: p.name, username };
      const r = await registerUser(user, { emailVerified: true });
      if (r.status !== 200) throw new Error(`${p.email}: ${r.message}`);
      u = await User.findOne({ email: p.email });
    }
    if (p.admin && u.role !== 'ADMIN') await User.updateOne({ _id: u._id }, { role: 'ADMIN' });
    id[p.key] = u._id.toString();
  }

  const existing = await models.govexaListDepartments();
  const deptId = {};
  for (const [key, name] of Object.entries(DEPTS)) {
    const d = existing.find((x) => x.name === name) ?? (await models.govexaCreateDepartment(name));
    deptId[key] = d.id;
    const members = PEOPLE.filter((p) => p.dept === key);
    for (const p of members) await models.addUserToGroup(id[p.key], d.id);
    await models.govexaSetDepartmentLeaders(
      d.id,
      members.filter((p) => p.leader).map((p) => id[p.key]),
    );
  }

  const day = 86400_000;
  const now = Date.now();
  const tasks = [
    {
      title: 'Báo cáo tổng hợp tuần 49',
      by: 'tvp',
      to: 'vp1',
      collab: ['kt1'],
      dept: 'vp',
      due: now + day,
    },
    {
      title: 'Chuẩn bị nội dung giao ban tháng 12',
      by: 'ld',
      to: 'tvp',
      collab: [],
      dept: 'vp',
      due: now + 3 * day,
    },
    {
      title: 'Rà soát hồ sơ hộ kinh doanh đăng ký mới',
      by: 'tkt',
      to: 'kt2',
      collab: [],
      dept: 'kt',
      due: now - day,
    },
    {
      title: 'Tổng hợp giá thị trường tháng 11',
      by: 'tkt',
      to: 'kt1',
      collab: ['vp2'],
      dept: 'kt',
      due: now + 7 * day,
    },
  ];
  const have = new Set((await models.govexaListTasks({})).map((t) => t.title));
  for (const t of tasks) {
    if (have.has(t.title)) continue;
    await models.govexaCreateTask({
      title: t.title,
      creatorId: id[t.by],
      assigneeId: id[t.to],
      collaboratorIds: t.collab.map((k) => id[k]),
      departmentId: deptId[t.dept],
      dueAt: new Date(t.due),
      status: 'moi',
    });
    await models.govexaNotify({
      userId: id[t.to],
      kind: 'task_assigned',
      title: `Việc mới: ${t.title}`,
      link: '/tasks',
    });
  }

  const recurring = await models.govexaListRecurring();
  if (!recurring.some((r) => r.title === 'Báo cáo kinh tế - xã hội tháng')) {
    const cadence = { kind: 'monthly', day: 20 };
    const due = nextDue(cadence, new Date());
    await models.govexaCreateRecurring({
      title: 'Báo cáo kinh tế - xã hội tháng',
      creatorId: id.tvp,
      assigneeId: id.vp1,
      departmentId: deptId.vp,
      ...cadence,
      leadDays: 5,
      nextDueAt: due,
      nextRunAt: runAtFor(due, 5),
      enabled: true,
    });
  }

  console.green('GOVEXA seed xong. Tài khoản:');
  const role = (p) => (p.admin && ', lãnh đạo xã') || (p.leader && ', trưởng phòng') || '';
  for (const p of PEOPLE) console.log(`  ${p.email}  (${p.name}${role(p)})`);
  console.log('  Mật khẩu: biến GOVEXA_SEED_PASSWORD trong .env');
  silentExit(0);
})().catch((err) => {
  console.error(err);
  silentExit(1);
});
