import { memo, Suspense, useEffect } from 'react';
import { Skeleton } from '@librechat/client';
import { PanelLeftClose } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import ConversationsSection from '~/components/UnifiedSidebar/ConversationsSection';
import useDrawerViewport from '~/hooks/Nav/useDrawerViewport';
import useSidebarToggle from '~/hooks/Nav/useSidebarToggle';
import { lazyWithRecovery } from '~/lib/assets/lazy';
import { useActivePanel } from '~/Providers';
import { useLocalize } from '~/hooks';
import Nav from './Nav';

/** Đường dẫn /skills đã tự mở panel kỹ năng; giữ ngoài component để quay về menu GOVEXA không bị mở lại. */
let skillsPanelShownFor = '';

const AccountSettings = lazyWithRecovery(() => import('~/components/Nav/AccountSettings'));

/** Chữ X tô màu nhấn như logo; tên thương hiệu không dịch. */
function Wordmark() {
  const localize = useLocalize();
  const brand = ['GOVE', 'X', 'A'];
  return (
    <div>
      <p className="text-text-primary text-3xl leading-none font-extrabold tracking-tight">
        {brand[0]}
        <span className="text-accent-primary">{brand[1]}</span>
        {brand[2]}
      </p>
      <p className="text-text-secondary text-1xs mt-1">{localize('com_govexa_tagline')}</p>
    </div>
  );
}

/**
 * GOVEXA: thay panel "Lịch sử" mặc định. Trên màn hình rộng có thêm đầu (logo, nút thu gọn)
 * và chân (tài khoản); trên mobile drawer đã có MobileHeader và thanh dưới riêng.
 */
function Panel() {
  const localize = useLocalize();
  const isSmallScreen = useDrawerViewport();
  const { setSidebarOpen } = useSidebarToggle();
  const { pathname } = useLocation();
  const { setActive } = useActivePanel();
  /** Kho kỹ năng: danh sách skill của LibreChat nằm ở panel 'skills' của sidebar, nên chuyển sang panel đó. */
  useEffect(() => {
    const onSkills = pathname.startsWith('/skills');
    if (onSkills && skillsPanelShownFor !== pathname) setActive('skills');
    skillsPanelShownFor = onSkills ? pathname : '';
  }, [pathname, setActive]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      {!isSmallScreen && (
        <div className="flex items-start justify-between px-6 pt-5 pb-4">
          <Wordmark />
          <button
            type="button"
            aria-label={localize('com_govexa_collapse')}
            onClick={() => setSidebarOpen(false)}
            className="text-text-primary hover:bg-surface-nav-hover focus-visible:ring-ring-primary flex size-10 items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <PanelLeftClose className="size-5" aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="min-h-0 flex-1">
        <ConversationsSection lead={<Nav />} />
      </div>
      {!isSmallScreen && (
        <div className="border-border-light border-t px-3 py-2">
          <Suspense fallback={<Skeleton className="h-12 w-full rounded-lg" />}>
            <AccountSettings />
          </Suspense>
        </div>
      )}
    </div>
  );
}

export default memo(Panel);
