import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Button, OGDialog, OGDialogTemplate, Spinner, useToastContext } from '@librechat/client';
import type { TGovexaTask, TGovexaTaskScope, TGovexaTaskStatus } from 'librechat-data-provider';
import type { FormEvent } from 'react';
import type { TranslationKeys } from '~/hooks';
import {
  useGovexaMe,
  useGovexaTask,
  useGovexaTasks,
  useGovexaUsers,
  useGovexaCreateTask,
  useGovexaUpdateTask,
  useGovexaDepartments,
  useGovexaTaskMessages,
  useGovexaPostTaskMessage,
} from '~/data-provider';
import {
  Page,
  Empty,
  Field,
  DueBadge,
  fieldClass,
  formatTime,
  PeoplePicker,
  PersonSelect,
  useUserNames,
  useStatusLabel,
} from './ui';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';

const STATUSES: TGovexaTaskStatus[] = ['moi', 'dang_lam', 'hoan_thanh', 'huy'];

function CreateTaskDialog({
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
  const create = useGovexaCreateTask();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [collaboratorIds, setCollaboratorIds] = useState<string[]>([]);
  const [dueAt, setDueAt] = useState('');

  /** Người có thể giao: lãnh đạo xã giao mọi người; trưởng phòng giao người trong phòng; cán bộ giao cho mình. */
  const assignable = useMemo(() => {
    if (!me) return [];
    if (me.isAdmin) return users;
    const ids = new Set([me.id]);
    departments
      .filter((d) => me.leaderOf.includes(d.id))
      .forEach((d) => d.memberIds.forEach((m) => ids.add(m)));
    return users.filter((u) => ids.has(u.id));
  }, [me, users, departments]);
  const assignee = assigneeId || me?.id || '';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await create.mutateAsync({
        title: title.trim(),
        description: description.trim() || undefined,
        assigneeId: assignee,
        collaboratorIds,
        // Hạn tính đến 17:00 ngày đã chọn (giờ máy người dùng).
        dueAt: dueAt ? new Date(`${dueAt}T17:00:00`).toISOString() : undefined,
      });
      setTitle('');
      setDescription('');
      setCollaboratorIds([]);
      setDueAt('');
      onOpenChange(false);
    } catch {
      showToast({ message: localize('com_govexa_save_error'), status: 'error' });
    }
  };

  return (
    <OGDialog open={open} onOpenChange={onOpenChange}>
      <OGDialogTemplate
        title={localize('com_govexa_task_new')}
        className="w-11/12 max-w-lg"
        main={
          <form id="govexa-create-task" onSubmit={submit} className="flex flex-col gap-4">
            <Field label={localize('com_govexa_field_title')}>
              <input
                className={fieldClass}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={300}
                required
              />
            </Field>
            <Field label={localize('com_govexa_field_description')}>
              <textarea
                className={cn(fieldClass, 'min-h-20')}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={localize('com_govexa_field_assignee')}>
                <PersonSelect users={assignable} value={assignee} onChange={setAssigneeId} />
              </Field>
              <Field label={localize('com_govexa_field_due')}>
                <input
                  type="date"
                  className={fieldClass}
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                />
              </Field>
            </div>
            <Field label={localize('com_govexa_field_collaborators')}>
              <PeoplePicker
                users={users}
                value={collaboratorIds}
                onChange={setCollaboratorIds}
                exclude={[assignee]}
              />
            </Field>
          </form>
        }
        buttons={
          <Button
            type="submit"
            form="govexa-create-task"
            disabled={create.isLoading || !title.trim()}
          >
            {create.isLoading ? <Spinner /> : localize('com_govexa_create')}
          </Button>
        }
      />
    </OGDialog>
  );
}

function TaskDetail({ task, onClose }: { task: TGovexaTask; onClose: () => void }) {
  const localize = useLocalize();
  const name = useUserNames();
  const statusLabel = useStatusLabel();
  const update = useGovexaUpdateTask();
  const { data: messages = [] } = useGovexaTaskMessages(task.id);
  const post = useGovexaPostTaskMessage(task.id);
  const [text, setText] = useState('');

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    await post.mutateAsync(text.trim());
    setText('');
  };

  return (
    <OGDialog open onOpenChange={(o) => !o && onClose()}>
      <OGDialogTemplate
        title={task.title}
        className="w-11/12 max-w-2xl"
        main={
          <div className="flex flex-col gap-4 text-sm">
            {task.description && <p className="whitespace-pre-wrap">{task.description}</p>}
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
              <dt className="text-text-secondary">{localize('com_govexa_assigned_by')}</dt>
              <dd>{name(task.creatorId)}</dd>
              <dt className="text-text-secondary">{localize('com_govexa_field_assignee')}</dt>
              <dd>{name(task.assigneeId)}</dd>
              {task.collaboratorIds.length > 0 && (
                <>
                  <dt className="text-text-secondary">
                    {localize('com_govexa_field_collaborators')}
                  </dt>
                  <dd>{task.collaboratorIds.map(name).join(', ')}</dd>
                </>
              )}
              <dt className="text-text-secondary">{localize('com_govexa_field_due')}</dt>
              <dd>
                <DueBadge task={task} />
              </dd>
              <dt className="text-text-secondary">{localize('com_govexa_change_status')}</dt>
              <dd>
                <select
                  aria-label={localize('com_govexa_change_status')}
                  className={cn(fieldClass, 'w-auto')}
                  value={task.status}
                  disabled={update.isLoading}
                  onChange={(e) =>
                    update.mutate({ id: task.id, status: e.target.value as TGovexaTaskStatus })
                  }
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {statusLabel(s)}
                    </option>
                  ))}
                </select>
              </dd>
            </dl>
            <section
              aria-label={localize('com_govexa_discussion')}
              className="border-border-light border-t pt-3"
            >
              <h2 className="mb-2 font-semibold">{localize('com_govexa_discussion')}</h2>
              <ul className="mb-3 flex max-h-60 flex-col gap-2 overflow-y-auto">
                {messages.map((m) => (
                  <li key={m.id} className="bg-surface-secondary rounded-lg px-3 py-2">
                    <p className="text-text-secondary text-xs">
                      {name(m.senderId)} · {formatTime(m.createdAt)}
                    </p>
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </li>
                ))}
              </ul>
              <form onSubmit={send} className="flex gap-2">
                <input
                  aria-label={localize('com_govexa_message_placeholder')}
                  className={fieldClass}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={localize('com_govexa_message_placeholder')}
                  maxLength={4000}
                />
                <Button type="submit" disabled={post.isLoading || !text.trim()}>
                  {localize('com_govexa_send')}
                </Button>
              </form>
            </section>
          </div>
        }
      />
    </OGDialog>
  );
}

/** GOVEXA: trang Phối hợp công việc (/tasks). */
export default function Tasks() {
  const localize = useLocalize();
  const name = useUserNames();
  const statusLabel = useStatusLabel();
  const { data: me } = useGovexaMe();
  const [params, setParams] = useSearchParams();
  const [scope, setScope] = useState<TGovexaTaskScope>('mine');
  const [creating, setCreating] = useState(false);
  const { data: tasks, isLoading } = useGovexaTasks(scope);
  const openId = params.get('id');
  const { data: openTask } = useGovexaTask(openId);

  const tabs: Array<{ scope: TGovexaTaskScope; label: TranslationKeys; show: boolean }> = [
    { scope: 'mine', label: 'com_govexa_tab_mine', show: true },
    { scope: 'assigned', label: 'com_govexa_tab_assigned', show: true },
    { scope: 'created', label: 'com_govexa_tab_created', show: true },
    {
      scope: 'department',
      label: 'com_govexa_tab_department',
      show: (me?.leaderOf.length ?? 0) > 0,
    },
    { scope: 'all', label: 'com_govexa_tab_all', show: me?.isAdmin === true },
  ];

  return (
    <Page
      title={localize('com_govexa_coordination')}
      action={
        <Button onClick={() => setCreating(true)}>
          <Plus className="me-1 size-4" aria-hidden="true" />
          {localize('com_govexa_task_new')}
        </Button>
      }
    >
      <div role="tablist" className="mb-4 flex flex-wrap gap-2">
        {tabs
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.scope}
              role="tab"
              type="button"
              aria-selected={scope === t.scope}
              onClick={() => setScope(t.scope)}
              className={cn(
                'min-h-9 rounded-full border px-4 text-sm transition-colors',
                scope === t.scope
                  ? 'border-accent-primary bg-surface-nav-selected font-semibold'
                  : 'border-border-medium hover:bg-surface-hover',
              )}
            >
              {localize(t.label)}
            </button>
          ))}
      </div>
      {isLoading && <Spinner />}
      {!isLoading && (tasks ?? []).length === 0 && (
        <Empty>{localize('com_govexa_task_empty')}</Empty>
      )}
      <ul className="flex flex-col gap-2">
        {(tasks ?? []).map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => setParams({ id: t.id })}
              className="border-border-light hover:bg-surface-card-hover focus-visible:ring-ring-primary flex w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border p-4 text-start transition focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="min-w-0 flex-1">
                <span className={cn('block font-semibold', t.status === 'huy' && 'line-through')}>
                  {t.title}
                </span>
                <span className="text-text-secondary text-xs">
                  {name(t.creatorId)} → {name(t.assigneeId)}
                </span>
              </span>
              <DueBadge task={t} />
              <span className="bg-surface-secondary rounded-full px-2.5 py-0.5 text-xs">
                {statusLabel(t.status)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <CreateTaskDialog open={creating} onOpenChange={setCreating} />
      {openTask && <TaskDetail task={openTask} onClose={() => setParams({})} />}
    </Page>
  );
}
