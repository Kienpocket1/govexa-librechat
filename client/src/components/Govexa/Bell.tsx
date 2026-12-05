import { memo } from 'react';
import * as Ariakit from '@ariakit/react';
import { Button } from '@librechat/client';
import { useNavigate } from 'react-router-dom';
import { Bell as BellIcon } from 'lucide-react';
import {
  useGovexaCounts,
  useGovexaNotifications,
  useGovexaReadNotifications,
} from '~/data-provider';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';

/** GOVEXA: chuông thông báo ở thanh trên. Số chưa đọc làm mới 30 giây/lần. */
function Bell() {
  const localize = useLocalize();
  const navigate = useNavigate();
  const popover = Ariakit.usePopoverStore();
  const open = Ariakit.useStoreState(popover, 'open');
  const { data: counts } = useGovexaCounts();
  const { data: items = [] } = useGovexaNotifications(open);
  const read = useGovexaReadNotifications();
  const unread = counts?.unreadNotifications ?? 0;
  const label = `${localize('com_govexa_notifications')}${unread ? ` (${unread})` : ''}`;

  return (
    <>
      <Ariakit.PopoverDisclosure
        store={popover}
        aria-label={label}
        className="text-text-primary hover:bg-header-button-hover focus-visible:ring-ring-primary relative flex size-10 items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <BellIcon className="size-5" aria-hidden="true" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="bg-surface-submit text-text-on-status absolute -top-0.5 -right-0.5 min-w-5 rounded-full px-1 text-center text-xs leading-5 font-semibold"
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Ariakit.PopoverDisclosure>
      <Ariakit.Popover
        store={popover}
        gutter={8}
        portal
        unmountOnHide
        aria-label={localize('com_govexa_notifications')}
        className="border-border-medium bg-surface-primary text-text-primary z-[200] flex max-h-[min(32rem,calc(100dvh-5rem))] w-80 flex-col rounded-xl border shadow-lg focus:outline-none"
      >
        <div className="flex items-center gap-2 px-3 pt-3 pb-2">
          <Ariakit.PopoverHeading className="flex-1 text-sm font-semibold">
            {localize('com_govexa_notifications')}
          </Ariakit.PopoverHeading>
          {unread > 0 && (
            <Button variant="quiet" size="sm" onClick={() => read.mutate(undefined)}>
              {localize('com_govexa_mark_all_read')}
            </Button>
          )}
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto px-1 pb-2">
          {items.length === 0 && (
            <li className="text-text-secondary px-3 py-4 text-sm">
              {localize('com_govexa_notifications_empty')}
            </li>
          )}
          {items.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => {
                  if (!n.read) read.mutate([n.id]);
                  popover.hide();
                  if (n.link) navigate(n.link);
                }}
                className={cn(
                  'hover:bg-surface-hover flex w-full flex-col items-start rounded-lg px-3 py-2 text-start text-sm',
                  !n.read && 'font-semibold',
                )}
              >
                <span>{n.title}</span>
                <span className="text-text-secondary text-xs font-normal">
                  {n.createdAt ? new Date(n.createdAt).toLocaleString('vi-VN') : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Ariakit.Popover>
    </>
  );
}

export default memo(Bell);
