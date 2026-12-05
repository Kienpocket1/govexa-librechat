import { memo, useCallback } from 'react';
import { useSetAtom } from 'jotai';
import { Link } from 'react-router-dom';
import { useSetRecoilState } from 'recoil';
import { Constants } from 'librechat-data-provider';
import { pendingManualSkillsByConvoId } from '@librechat/chat/react';
import {
  Lock,
  BellRing,
  FileText,
  BarChart3,
  ArrowRight,
  FileSearch,
  ChevronRight,
  ScrollText,
} from 'lucide-react';
import type { TSkillSummary } from 'librechat-data-provider';
import { useGovexaAttention, useSkillsInfiniteQuery } from '~/data-provider';
import { isUserInvocable } from '~/components/Chat/Input/SkillsCommand';
import useDrawerViewport from '~/hooks/Nav/useDrawerViewport';
import { ephemeralAgentByConvoId } from '~/store';
import { useChatContext } from '~/Providers';
import { useLocalize } from '~/hooks';
import { DueBadge } from './ui';

const icons = [FileSearch, FileText, BarChart3, ScrollText];

const heading = 'text-text-primary text-xl font-bold sm:text-2xl';
const card =
  'border-border-light bg-surface-card flex items-center gap-4 rounded-xl border p-4 text-start';

function SkillCard({ skill, i }: { skill: TSkillSummary; i: number }) {
  const { conversation } = useChatContext();
  const convoId = conversation?.conversationId ?? Constants.NEW_CONVO;
  const setEphemeralAgent = useSetRecoilState(ephemeralAgentByConvoId(convoId));
  const setPending = useSetAtom(pendingManualSkillsByConvoId(convoId));
  const Icon = icons[i % icons.length];

  /** Chọn kỹ năng giống popover `$` (SkillsCommand.handleSelect), rồi đưa con trỏ về ô nhập. */
  const pick = useCallback(() => {
    setEphemeralAgent((prev) => (prev?.skills ? prev : { ...(prev || {}), skills: true }));
    setPending((prev) => (prev.includes(skill.name) ? prev : [...prev, skill.name]));
    document.querySelector<HTMLTextAreaElement>('[data-testid="text-input"]')?.focus();
  }, [setEphemeralAgent, setPending, skill.name]);

  return (
    <li>
      <button
        type="button"
        onClick={pick}
        className={`${card} hover:bg-surface-card-hover focus-visible:ring-ring-primary w-full transition duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:outline-none motion-reduce:transform-none`}
      >
        <Icon
          className="text-accent-primary size-9 shrink-0"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1">
          <span className="text-text-primary block truncate text-base font-semibold">
            {skill.displayTitle ?? skill.name}
          </span>
          <span className="text-text-secondary mt-0.5 line-clamp-1 text-sm">
            {skill.description}
          </span>
        </span>
        <ChevronRight className="text-text-primary size-5 shrink-0" aria-hidden="true" />
      </button>
    </li>
  );
}

/** Việc quá hạn, sắp hạn hoặc mới giao của tôi (tối đa 5). */
function AttentionList() {
  const localize = useLocalize();
  const { data: tasks = [] } = useGovexaAttention();
  if (tasks.length === 0) {
    return (
      <div className={`${card} text-text-secondary text-sm`}>
        <BellRing className="size-6 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        {localize('com_govexa_attention_empty')}
      </div>
    );
  }
  return (
    <ul className="border-border-light divide-border-light divide-y overflow-hidden rounded-xl border">
      {tasks.map((t) => (
        <li key={t.id}>
          <Link
            to={`/tasks?id=${t.id}`}
            className="hover:bg-surface-card-hover flex min-h-14 items-center gap-4 px-4 py-3 no-underline transition-colors"
          >
            <span className="text-text-primary min-w-0 flex-1 truncate font-semibold">
              {t.title}
            </span>
            <DueBadge task={t} />
            <ChevronRight className="text-text-primary size-5 shrink-0" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** GOVEXA: phần dưới ô nhập ở Bàn làm việc: kỹ năng thường dùng và việc cần chú ý. */
function Home() {
  const localize = useLocalize();
  const isSmallScreen = useDrawerViewport();
  const { data, isLoading } = useSkillsInfiniteQuery({ limit: 20 });
  // ponytail: "thường dùng" = 4 skill đầu danh sách; xếp theo số lần dùng khi có thống kê.
  const skills = (data?.pages[0]?.skills ?? []).filter(isUserInvocable).slice(0, 4);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-8">
      <p className="text-text-secondary flex items-center justify-center gap-2 pt-1 pb-6 text-sm">
        <Lock className="size-4" aria-hidden="true" />
        {localize('com_govexa_local_data')}
      </p>
      {/* Cột landing căn giữa, không cuộn: trên màn hình nhỏ phần dưới sẽ đẩy lời chào ra khỏi khung. */}
      {!isSmallScreen && (
        <>
          <section aria-labelledby="govexa-skills">
            <div className="mb-3 flex items-center justify-between gap-4">
              <h2 id="govexa-skills" className={heading}>
                {localize('com_govexa_frequent_skills')}
              </h2>
              <Link
                to="/skills"
                className="text-text-primary group flex min-h-10 items-center gap-1.5 text-sm font-semibold hover:underline"
              >
                {localize('com_govexa_view_skills')}
                <ArrowRight
                  className="size-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
            {skills.length > 0 ? (
              <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {skills.map((skill, i) => (
                  <SkillCard key={skill._id} skill={skill} i={i} />
                ))}
              </ul>
            ) : (
              <p className={`${card} text-text-secondary text-sm`}>
                {localize(isLoading ? 'com_govexa_loading_skills' : 'com_govexa_no_skills')}
              </p>
            )}
          </section>

          <section aria-labelledby="govexa-attention" className="mt-8">
            <div className="mb-3 flex items-center gap-3">
              <h2 id="govexa-attention" className={heading}>
                {localize('com_govexa_attention')}
              </h2>
              <Link
                to="/tasks"
                className="text-text-primary group ms-auto flex min-h-10 items-center gap-1.5 text-sm font-semibold hover:underline"
              >
                {localize('com_govexa_view_tasks')}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <AttentionList />
          </section>
        </>
      )}
    </div>
  );
}

export default memo(Home);
