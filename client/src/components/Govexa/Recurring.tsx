import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button, OGDialog, OGDialogTemplate, Spinner, useToastContext } from '@librechat/client';
import type { TGovexaCadenceKind, TGovexaRecurring } from 'librechat-data-provider';
import type { FormEvent } from 'react';
import type { TranslationKeys } from '~/hooks';
import {
  useGovexaMe,
  useGovexaUsers,
  useGovexaRecurring,
  useGovexaDepartments,
  useGovexaCreateRecurring,
  useGovexaToggleRecurring,
} from '~/data-provider';
import { Page, Empty, Field, fieldClass, formatDate, PersonSelect, useUserNames } from './ui';
import { useLocalize } from '~/hooks';

const KIND_KEYS: Record<TGovexaCadenceKind, TranslationKeys> = {
  weekly: 'com_govexa_kind_weekly',
  monthly: 'com_govexa_kind_monthly',
  quarterly: 'com_govexa_kind_quarterly',
  yearly: 'com_govexa_kind_yearly',
};
const WEEKDAY_KEYS: TranslationKeys[] = [
  'com_govexa_weekday_0',
  'com_govexa_weekday_1',
  'com_govexa_weekday_2',
  'com_govexa_weekday_3',
  'com_govexa_weekday_4',
  'com_govexa_weekday_5',
  'com_govexa_weekday_6',
];

function useCadenceText(): (r: TGovexaRecurring) => string {
  const localize = useLocalize();
  return (r) => {
    const kind = localize(KIND_KEYS[r.kind]);
    if (r.kind === 'weekly') return `${kind}, ${localize(WEEKDAY_KEYS[r.day])}`;
    if (r.kind === 'yearly') return `${kind}, ${r.day}/${r.month}`;
    return `${kind}, ${localize('com_govexa_field_day').toLowerCase()} ${r.day}`;
  };
}

function CreateRecurringDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const localize = useLocalize();
  const { showToast } = useToastContext();
  const { data: me } = useGovexaMe();
  const { data: users = [] } = useGovexaUsers();
  const { data: departments = [] } = useGovexaDepartments();
  const create = useGovexaCreateRecurring();
  const [title, setTitle] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [kind, setKind] = useState<TGovexaCadenceKind>('monthly');
  const [day, setDay] = useState(20);
  const [month, setMonth] = useState(12);
  const [leadDays, setLeadDays] = useState(5);

  /** Mẫu định kỳ gắn với phòng của người thực hiện: chỉ chọn người trong phòng mình quản lý (ADMIN: mọi người trong phòng nào đó). */
  const assignable = useMemo(() => {
    const ids = new Set<string>();
    departments
      .filter((d) => me?.isAdmin || me?.leaderOf.includes(d.id))
      .forEach((d) => d.memberIds.forEach((m) => ids.add(m)));
    return users.filter((u) => ids.has(u.id));
  }, [me, users, departments]);
  const assignee = assigneeId || assignable[0]?.id || '';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await create.mutateAsync({
        title: title.trim(),
        assigneeId: assignee,
        kind,
        day,
        month: kind === 'yearly' ? month : undefined,
        leadDays,
      });
      setTitle('');
      onOpenChange(false);
    } catch {
      showToast({ message: localize('com_govexa_save_error'), status: 'error' });
    }
  };

  return (
    <OGDialog open={open} onOpenChange={onOpenChange}>
      <OGDialogTemplate
        title={localize('com_govexa_recurring_new')}
        className="w-11/12 max-w-lg"
        main={
          <form id="govexa-create-recurring" onSubmit={submit} className="flex flex-col gap-4">
            <Field label={localize('com_govexa_field_title')}>
              <input
                className={fieldClass}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={300}
                required
              />
            </Field>
            <Field label={localize('com_govexa_field_assignee')}>
              <PersonSelect users={assignable} value={assignee} onChange={setAssigneeId} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={localize('com_govexa_field_kind')}>
                <select
                  className={fieldClass}
                  value={kind}
                  onChange={(e) => {
                    const k = e.target.value as TGovexaCadenceKind;
                    setKind(k);
                    setDay(k === 'weekly' ? 5 : 20);
                  }}
                >
                  {(Object.keys(KIND_KEYS) as TGovexaCadenceKind[]).map((k) => (
                    <option key={k} value={k}>
                      {localize(KIND_KEYS[k])}
                    </option>
                  ))}
                </select>
              </Field>
              {kind === 'weekly' ? (
                <Field label={localize('com_govexa_field_weekday')}>
                  <select
                    className={fieldClass}
                    value={day}
                    onChange={(e) => setDay(Number(e.target.value))}
                  >
                    {WEEKDAY_KEYS.map((k, i) => (
                      <option key={k} value={i}>
                        {localize(k)}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : (
                <Field label={localize('com_govexa_field_day')}>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    className={fieldClass}
                    value={day}
                    onChange={(e) => setDay(Number(e.target.value))}
                  />
                </Field>
              )}
              {kind === 'yearly' && (
                <Field label={localize('com_govexa_field_month')}>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    className={fieldClass}
                    value={month}
                    onChange={(e) => setMonth(Number(e.target.value))}
                  />
                </Field>
              )}
            </div>
            <Field label={localize('com_govexa_field_lead')}>
              <input
                type="number"
                min={0}
                max={60}
                className={fieldClass}
                value={leadDays}
                onChange={(e) => setLeadDays(Number(e.target.value))}
              />
            </Field>
          </form>
        }
        buttons={
          <Button
            type="submit"
            form="govexa-create-recurring"
            disabled={create.isLoading || !title.trim() || !assignee}
          >
            {create.isLoading ? <Spinner /> : localize('com_govexa_create')}
          </Button>
        }
      />
    </OGDialog>
  );
}

/** GOVEXA: trang Công việc định kỳ (/recurring). */
export default function Recurring() {
  const localize = useLocalize();
  const name = useUserNames();
  const cadence = useCadenceText();
  const { data: me } = useGovexaMe();
  const { data: list, isLoading } = useGovexaRecurring();
  const toggle = useGovexaToggleRecurring();
  const [creating, setCreating] = useState(false);
  const canManage = me?.isAdmin === true || (me?.leaderOf.length ?? 0) > 0;

  return (
    <Page
      title={localize('com_govexa_recurring')}
      action={
        canManage && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="me-1 size-4" aria-hidden="true" />
            {localize('com_govexa_recurring_new')}
          </Button>
        )
      }
    >
      {!canManage && me && <Empty>{localize('com_govexa_recurring_forbidden')}</Empty>}
      {canManage && isLoading && <Spinner />}
      {canManage && !isLoading && (list ?? []).length === 0 && (
        <Empty>{localize('com_govexa_recurring_empty')}</Empty>
      )}
      <ul className="flex flex-col gap-2">
        {(list ?? []).map((r) => (
          <li
            key={r.id}
            className="border-border-light flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border p-4"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{r.title}</span>
              <span className="text-text-secondary text-xs">
                {cadence(r)} · {name(r.assigneeId)}
              </span>
            </span>
            <span className="text-text-secondary text-xs">
              {localize('com_govexa_next_due')}: {formatDate(r.nextDueAt)}
            </span>
            <label className="flex min-h-9 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={r.enabled}
                disabled={toggle.isLoading}
                onChange={(e) => toggle.mutate({ id: r.id, enabled: e.target.checked })}
              />
              {localize(r.enabled ? 'com_govexa_enabled' : 'com_govexa_paused')}
            </label>
          </li>
        ))}
      </ul>
      <CreateRecurringDialog open={creating} onOpenChange={setCreating} />
    </Page>
  );
}
