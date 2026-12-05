import { memo } from 'react';
import { useSetAtom } from 'jotai';
import { Plus } from 'lucide-react';
import { showSkillsPopoverFamily } from '@librechat/chat/react';
import { useLocalize } from '~/hooks';

/** GOVEXA: nút "+ Chọn kỹ năng" trong ô nhập; mở cùng popover với lệnh `$`. */
function SkillPick({ index, disabled }: { index: number; disabled?: boolean }) {
  const localize = useLocalize();
  const setShow = useSetAtom(showSkillsPopoverFamily(index));
  if (disabled) {
    return null;
  }
  return (
    <button
      type="button"
      onClick={() => setShow(true)}
      className="border-accent-primary text-text-primary hover:bg-surface-hover focus-visible:ring-ring-primary flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition duration-150 focus-visible:ring-2 focus-visible:outline-none active:scale-95"
    >
      <Plus className="size-4" aria-hidden="true" />
      {localize('com_govexa_pick_skill')}
    </button>
  );
}

export default memo(SkillPick);
