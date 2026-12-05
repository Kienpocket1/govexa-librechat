import { useState } from 'react';
import { Button, Spinner, useToastContext } from '@librechat/client';
import type { TGovexaDepartment } from 'librechat-data-provider';
import type { FormEvent } from 'react';
import {
  useGovexaMe,
  useGovexaUsers,
  useGovexaDepartments,
  useGovexaDepartmentMutations,
} from '~/data-provider';
import { Page, Empty, fieldClass } from './ui';
import { useLocalize } from '~/hooks';

/** Một phòng: bảng thành viên với hai cột tích "Thành viên" / "Trưởng phòng", lưu một lần. */
function DepartmentCard({ dept }: { dept: TGovexaDepartment }) {
  const localize = useLocalize();
  const { showToast } = useToastContext();
  const { data: users = [] } = useGovexaUsers();
  const { setMembers, remove } = useGovexaDepartmentMutations();
  const [members, setMembersState] = useState(dept.memberIds);
  const [leaders, setLeaders] = useState(dept.leaderIds);
  const dirty =
    members.slice().sort().join() !== dept.memberIds.slice().sort().join() ||
    leaders.slice().sort().join() !== dept.leaderIds.slice().sort().join();

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const save = async () => {
    try {
      await setMembers.mutateAsync({ id: dept.id, memberIds: members, leaderIds: leaders });
    } catch {
      showToast({ message: localize('com_govexa_save_error'), status: 'error' });
    }
  };

  return (
    <section className="border-border-light rounded-xl border p-4" aria-label={dept.name}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{dept.name}</h2>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => remove.mutate(dept.id)}
            disabled={remove.isLoading}
          >
            {localize('com_govexa_delete')}
          </Button>
          <Button onClick={save} disabled={!dirty || setMembers.isLoading}>
            {setMembers.isLoading ? <Spinner /> : localize('com_govexa_save')}
          </Button>
        </div>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-text-secondary text-start">
            <th className="py-1 text-start font-medium">{localize('com_govexa_person')}</th>
            <th className="w-28 py-1 font-medium">{localize('com_govexa_members')}</th>
            <th className="w-28 py-1 font-medium">{localize('com_govexa_leader')}</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-border-light border-t">
              <td className="py-1.5">{u.name}</td>
              <td className="text-center">
                <input
                  type="checkbox"
                  aria-label={`${localize('com_govexa_members')}: ${u.name}`}
                  checked={members.includes(u.id)}
                  onChange={() => {
                    setMembersState(toggle(members, u.id));
                    if (members.includes(u.id)) setLeaders(leaders.filter((x) => x !== u.id));
                  }}
                />
              </td>
              <td className="text-center">
                <input
                  type="checkbox"
                  aria-label={`${localize('com_govexa_leader')}: ${u.name}`}
                  checked={leaders.includes(u.id)}
                  disabled={!members.includes(u.id)}
                  onChange={() => setLeaders(toggle(leaders, u.id))}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** GOVEXA: trang Phòng ban (/departments), chỉ lãnh đạo xã (ADMIN). */
export default function Departments() {
  const localize = useLocalize();
  const { data: me } = useGovexaMe();
  const { data: departments, isLoading } = useGovexaDepartments();
  const { create } = useGovexaDepartmentMutations();
  const [name, setName] = useState('');

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await create.mutateAsync({ name: name.trim() });
    setName('');
  };

  if (me && !me.isAdmin) {
    return (
      <Page title={localize('com_govexa_departments')}>
        <Empty>{localize('com_govexa_departments_forbidden')}</Empty>
      </Page>
    );
  }

  return (
    <Page title={localize('com_govexa_departments')}>
      <form onSubmit={add} className="mb-5 flex gap-2">
        <input
          aria-label={localize('com_govexa_department_name')}
          placeholder={localize('com_govexa_department_name')}
          className={fieldClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
        />
        <Button type="submit" disabled={create.isLoading || !name.trim()}>
          {localize('com_govexa_department_new')}
        </Button>
      </form>
      {isLoading && <Spinner />}
      {!isLoading && (departments ?? []).length === 0 && (
        <Empty>{localize('com_govexa_department_empty')}</Empty>
      )}
      <div className="flex flex-col gap-4">
        {(departments ?? []).map((d) => (
          <DepartmentCard key={`${d.id}:${d.memberIds.join()}:${d.leaderIds.join()}`} dept={d} />
        ))}
      </div>
    </Page>
  );
}
