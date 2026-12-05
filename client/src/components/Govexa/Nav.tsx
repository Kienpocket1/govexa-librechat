import { memo, useCallback } from 'react';
import { useSetAtom } from 'jotai';
import { useSetRecoilState } from 'recoil';
import { Constants } from 'librechat-data-provider';
import { Link, useLocation } from 'react-router-dom';
import { pendingManualSkillsByConvoId } from '@librechat/chat/react';
import {
  Plus,
  House,
  Users,
  Database,
  Building2,
  UsersRound,
  LayoutGrid,
  CalendarDays,
  MessageCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { TranslationKeys } from '~/hooks';
import { useGovexaCounts, useGovexaMe } from '~/data-provider';
import useNewChat from '~/hooks/Conversations/useNewChat';
import { ephemeralAgentByConvoId } from '~/store';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';

/** Skill gắn sẵn khi bấm "Trợ lý cuộc họp" (E:\MVP\skill\tro-ly-cuoc-hop). */
export const MEETING_SKILL = 'tro-ly-cuoc-hop';

type Item = {
  label: TranslationKeys;
  icon: LucideIcon;
  to: string;
  match: (path: string) => boolean;
  badge?: number;
};

const row =
  'text-1sm text-text-primary flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 no-underline';
const rowState = (active: boolean) =>
  cn(
    row,
    'focus-visible:ring-ring-primary transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
    active ? 'bg-surface-nav-selected font-semibold' : 'hover:bg-surface-nav-hover',
  );

function Badge({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <span className="bg-surface-nav-selected text-text-primary min-w-6 rounded-full px-1.5 text-center text-xs leading-6 font-semibold">
      {n > 99 ? '99+' : n}
    </span>
  );
}

function NavRow({ item, path }: { item: Item; path: string }) {
  const localize = useLocalize();
  const Icon = item.icon;
  const active = item.match(path);
  return (
    <li>
      <Link to={item.to} aria-current={active ? 'page' : undefined} className={rowState(active)}>
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        <span className="flex-1 truncate">{localize(item.label)}</span>
        <Badge n={item.badge} />
      </Link>
    </li>
  );
}

/** Mở cuộc chat mới và gắn sẵn skill trợ lý cuộc họp (cùng cơ chế với thẻ kỹ năng ở trang chủ). */
function MeetingRow() {
  const localize = useLocalize();
  const { handleNewChatClick } = useNewChat({});
  const setEphemeralAgent = useSetRecoilState(ephemeralAgentByConvoId(Constants.NEW_CONVO));
  const setPending = useSetAtom(pendingManualSkillsByConvoId(Constants.NEW_CONVO));
  const onClick = useCallback(
    (e: MouseEvent<HTMLAnchorElement>) => {
      handleNewChatClick(e);
      setEphemeralAgent((prev) => (prev?.skills ? prev : { ...(prev || {}), skills: true }));
      setPending([MEETING_SKILL]);
    },
    [handleNewChatClick, setEphemeralAgent, setPending],
  );
  return (
    <li>
      <a href="/c/new" onClick={onClick} className={rowState(false)}>
        <Users className="size-5 shrink-0" aria-hidden="true" />
        <span className="flex-1 truncate">{localize('com_govexa_meeting')}</span>
      </a>
    </li>
  );
}

function GroupLabel({ label }: { label: TranslationKeys }) {
  const localize = useLocalize();
  return (
    <h2 className="text-text-secondary px-3 pt-4 pb-1 text-xs font-semibold tracking-wider uppercase">
      {localize(label)}
    </h2>
  );
}

/** GOVEXA: nút "Công việc mới" và các nhóm menu theo thiết kế anh Huy. */
function Nav() {
  const localize = useLocalize();
  const { pathname } = useLocation();
  const { handleNewChatClick } = useNewChat({});
  const { data: counts } = useGovexaCounts();
  const { data: me } = useGovexaMe();
  const at = (prefix: string) => (p: string) => p.startsWith(prefix);

  const desk: Item = {
    label: 'com_govexa_desk',
    icon: House,
    to: '/c/new',
    match: (p) => p === '/' || p.startsWith('/c/'),
  };
  const workspace: Item[] = [
    {
      label: 'com_govexa_coordination',
      icon: UsersRound,
      to: '/tasks',
      match: at('/tasks'),
      badge: counts?.openTasks,
    },
    {
      label: 'com_govexa_recurring',
      icon: CalendarDays,
      to: '/recurring',
      match: at('/recurring'),
    },
  ];
  const messaging: Item = {
    label: 'com_govexa_messaging',
    icon: MessageCircle,
    to: '/messages',
    match: at('/messages'),
    badge: counts?.unreadThreads,
  };
  const platform: Item[] = [
    { label: 'com_govexa_skills', icon: LayoutGrid, to: '/skills', match: at('/skills') },
    { label: 'com_govexa_knowledge', icon: Database, to: '/projects', match: at('/projects') },
    ...(me?.isAdmin
      ? [
          {
            label: 'com_govexa_departments' as const,
            icon: Building2,
            to: '/departments',
            match: at('/departments'),
          },
        ]
      : []),
  ];

  return (
    <nav aria-label="GOVEXA" className="px-3 pt-1">
      <a
        href="/c/new"
        onClick={handleNewChatClick}
        className="bg-surface-submit hover:bg-surface-submit-hover focus-visible:ring-ring-primary text-text-on-status text-1sm flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 font-semibold shadow-sm transition duration-150 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-95"
      >
        <Plus className="size-5" aria-hidden="true" />
        {localize('com_govexa_new_task')}
      </a>
      <GroupLabel label="com_govexa_workspace" />
      <ul className="flex flex-col gap-0.5">
        <NavRow item={desk} path={pathname} />
        {workspace.map((item) => (
          <NavRow key={item.label} item={item} path={pathname} />
        ))}
        <MeetingRow />
        <NavRow item={messaging} path={pathname} />
      </ul>
      <GroupLabel label="com_govexa_platform" />
      <ul className="flex flex-col gap-0.5">
        {platform.map((item) => (
          <NavRow key={item.label} item={item} path={pathname} />
        ))}
      </ul>
      <GroupLabel label="com_govexa_history" />
    </nav>
  );
}

export default memo(Nav);
