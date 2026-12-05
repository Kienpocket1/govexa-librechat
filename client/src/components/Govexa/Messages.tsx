import { useEffect, useRef, useState } from 'react';
import { Plus, Users } from 'lucide-react';
import { Button, OGDialog, OGDialogTemplate, Spinner, useToastContext } from '@librechat/client';
import type { TGovexaThread } from 'librechat-data-provider';
import type { FormEvent } from 'react';
import {
  useGovexaMe,
  useGovexaUsers,
  useGovexaThreads,
  useGovexaCreateThread,
  useGovexaThreadMessages,
  useGovexaPostThreadMessage,
} from '~/data-provider';
import { Page, Empty, Field, fieldClass, formatTime, PeoplePicker, useUserNames } from './ui';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';

function useThreadTitle(): (t: TGovexaThread) => string {
  const { data: me } = useGovexaMe();
  const name = useUserNames();
  return (t) =>
    t.name ||
    t.memberIds
      .filter((m) => m !== me?.id)
      .map(name)
      .join(', ');
}

function NewThreadDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: (id: string) => void;
}) {
  const localize = useLocalize();
  const { showToast } = useToastContext();
  const { data: me } = useGovexaMe();
  const { data: users = [] } = useGovexaUsers();
  const create = useGovexaCreateThread();
  const [members, setMembers] = useState<string[]>([]);
  const [name, setName] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const t = await create.mutateAsync({ memberIds: members, name: name.trim() || undefined });
      setMembers([]);
      setName('');
      onOpenChange(false);
      onCreated(t.id);
    } catch {
      showToast({ message: localize('com_govexa_save_error'), status: 'error' });
    }
  };

  return (
    <OGDialog open={open} onOpenChange={onOpenChange}>
      <OGDialogTemplate
        title={localize('com_govexa_thread_new')}
        className="w-11/12 max-w-md"
        main={
          <form id="govexa-new-thread" onSubmit={submit} className="flex flex-col gap-4">
            <Field label={localize('com_govexa_field_members')}>
              <PeoplePicker
                users={users}
                value={members}
                onChange={setMembers}
                exclude={me ? [me.id] : []}
              />
            </Field>
            <Field label={localize('com_govexa_field_group_name')}>
              <input
                className={fieldClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
              />
            </Field>
          </form>
        }
        buttons={
          <Button
            type="submit"
            form="govexa-new-thread"
            disabled={create.isLoading || members.length === 0}
          >
            {create.isLoading ? <Spinner /> : localize('com_govexa_create')}
          </Button>
        }
      />
    </OGDialog>
  );
}

function Conversation({ thread }: { thread: TGovexaThread }) {
  const localize = useLocalize();
  const name = useUserNames();
  const title = useThreadTitle();
  const { data: me } = useGovexaMe();
  const { data: messages = [] } = useGovexaThreadMessages(thread.id);
  const post = useGovexaPostThreadMessage(thread.id);
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    await post.mutateAsync(text.trim());
    setText('');
  };

  return (
    <section aria-label={title(thread)} className="flex min-h-0 flex-1 flex-col">
      <h2 className="border-border-light border-b px-4 py-3 font-semibold">{title(thread)}</h2>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="text-text-secondary text-sm">{localize('com_govexa_messages_empty')}</p>
        )}
        {messages.map((m) => {
          const own = m.senderId === me?.id;
          return (
            <div
              key={m.id}
              className={cn('flex max-w-[80%] flex-col', own ? 'items-end self-end' : 'self-start')}
            >
              <span className="text-text-secondary text-xs">
                {own ? '' : `${name(m.senderId)} · `}
                {formatTime(m.createdAt)}
              </span>
              <p
                className={cn(
                  'rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap',
                  own ? 'bg-surface-nav-selected' : 'bg-surface-secondary',
                )}
              >
                {m.text}
              </p>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="border-border-light flex gap-2 border-t p-3">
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
  );
}

/** GOVEXA: trang Trao đổi trực tuyến (/messages). ponytail: polling 5–15 giây, chưa có websocket. */
export default function Messages() {
  const localize = useLocalize();
  const title = useThreadTitle();
  const { data: threads = [], isLoading } = useGovexaThreads();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const active = threads.find((t) => t.id === activeId);

  return (
    <Page
      title={localize('com_govexa_messaging')}
      className="max-w-6xl"
      action={
        <Button onClick={() => setCreating(true)}>
          <Plus className="me-1 size-4" aria-hidden="true" />
          {localize('com_govexa_thread_new')}
        </Button>
      }
    >
      <div className="border-border-light flex min-h-[28rem] flex-1 flex-col overflow-hidden rounded-xl border md:flex-row">
        <nav
          aria-label={localize('com_govexa_messaging')}
          className="border-border-light md:w-72 md:shrink-0 md:border-e"
        >
          {isLoading && <Spinner />}
          {!isLoading && threads.length === 0 && (
            <p className="text-text-secondary p-4 text-sm">{localize('com_govexa_thread_empty')}</p>
          )}
          <ul>
            {threads.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => setActiveId(t.id)}
                  aria-current={t.id === activeId ? 'true' : undefined}
                  className={cn(
                    'flex min-h-12 w-full items-center gap-2 px-4 py-2 text-start text-sm transition-colors',
                    t.id === activeId ? 'bg-surface-nav-selected' : 'hover:bg-surface-hover',
                  )}
                >
                  {t.kind === 'group' && <Users className="size-4 shrink-0" aria-hidden="true" />}
                  <span className={cn('min-w-0 flex-1 truncate', t.unread && 'font-bold')}>
                    {title(t)}
                  </span>
                  {t.unread && (
                    <span className="bg-accent-primary size-2 rounded-full" aria-hidden="true" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        {active ? (
          <Conversation key={active.id} thread={active} />
        ) : (
          <div className="flex flex-1 items-center justify-center p-6">
            <Empty>{localize('com_govexa_thread_pick')}</Empty>
          </div>
        )}
      </div>
      <NewThreadDialog open={creating} onOpenChange={setCreating} onCreated={setActiveId} />
    </Page>
  );
}
