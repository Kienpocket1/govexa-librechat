import { memo } from 'react';
import { CircleHelp } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import type { TranslationKeys } from '~/hooks';
import { useGetStartupConfig } from '~/data-provider';
import SearchBar from '~/components/Nav/SearchBar';
import { useLocalize } from '~/hooks';
import Bell from './Bell';

function pageName(path: string): TranslationKeys {
  if (path.startsWith('/skills')) return 'com_govexa_skills';
  if (path.startsWith('/projects')) return 'com_govexa_knowledge';
  if (path.startsWith('/search')) return 'com_govexa_search_page';
  if (path.startsWith('/tasks')) return 'com_govexa_coordination';
  if (path.startsWith('/recurring')) return 'com_govexa_recurring';
  if (path.startsWith('/messages')) return 'com_govexa_messaging';
  if (path.startsWith('/departments')) return 'com_govexa_departments';
  return 'com_govexa_desk';
}

const iconButton =
  'text-text-primary hover:bg-header-button-hover focus-visible:ring-ring-primary flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-normal transition-colors focus-visible:ring-2 focus-visible:outline-none';

/** GOVEXA: thanh trên theo thiết kế: tên đơn vị | trang | tìm kiếm | trợ giúp | thông báo. */
function TopBar() {
  const localize = useLocalize();
  const { pathname } = useLocation();
  const { data: startupConfig } = useGetStartupConfig();
  const helpUrl = startupConfig?.helpAndFaqURL;
  const showHelp = helpUrl != null && helpUrl !== '' && helpUrl !== '/';
  return (
    <div className="flex min-w-0 flex-1 items-center gap-4">
      <span className="shrink-0 text-base font-semibold whitespace-nowrap">
        {startupConfig?.orgName}
      </span>
      <span className="bg-border-medium h-6 w-px shrink-0" aria-hidden="true" />
      <span className="text-text-secondary shrink-0 text-base font-normal">
        {localize(pageName(pathname))}
      </span>
      <div className="mx-auto hidden w-full max-w-md min-w-0 lg:block">
        <SearchBar isSmallScreen={false} />
      </div>
      {showHelp && (
        <a href={helpUrl} target="_blank" rel="noreferrer" className={iconButton}>
          <CircleHelp className="size-5" aria-hidden="true" />
          {localize('com_govexa_help')}
        </a>
      )}
      <Bell />
    </div>
  );
}

export default memo(TopBar);
