import { useMemo } from 'react';
import type { TGovexaTask, TGovexaUser } from 'librechat-data-provider';
import type { ReactNode } from 'react';
import type { TranslationKeys } from '~/hooks';
import { useGovexaUsers } from '~/data-provider';
import { useLocalize } from '~/hooks';
import TopBar from './TopBar';
import { cn } from '~/utils';

/** GOVEXA: khung trang chung cho Phối hợp, Định kỳ, Trao đổi, Phòng ban. */
export function Page({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <main className="bg-surface-primary text-text-primary flex h-full min-h-0 flex-col overflow-auto">
      <div className="bg-header-primary border-border-light hidden h-14 shrink-0 items-center border-b px-4 md:flex">
        <TopBar />
      </div>
      <div
        className={cn('mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6 md:px-8', className)}
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">{title}</h1>
          {action}
        </div>
        {children}
      </div>
    </main>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="border-border-light text-text-secondary rounded-xl border border-dashed p-6 text-center text-sm">
      {children}
    </p>
  );
}

export const fieldClass =
  'border-border-medium bg-surface-primary text-text-primary focus-visible:ring-ring-primary w-full rounded-lg border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

/** Tra tên người theo id. */
export function useUserNames(): (id: string | null | undefined) => string {
  const { data: users } = useGovexaUsers();
  const map = useMemo(() => new Map((users ?? []).map((u) => [u.id, u.name])), [users]);
  return (id) => (id ? (map.get(id) ?? '…') : '');
}

export function PersonSelect({
  users,
  value,
  onChange,
  id,
}: {
  users: TGovexaUser[];
  value: string;
  onChange: (id: string) => void;
  id?: string;
}) {
  return (
    <select id={id} className={fieldClass} value={value} onChange={(e) => onChange(e.target.value)}>
      {users.map((u) => (
        <option key={u.id} value={u.id}>
          {u.name}
        </option>
      ))}
    </select>
  );
}

/** Chọn nhiều người bằng danh sách ô tích (đủ cho cỡ một xã). */
export function PeoplePicker({
  users,
  value,
  onChange,
  exclude = [],
}: {
  users: TGovexaUser[];
  value: string[];
  onChange: (ids: string[]) => void;
  exclude?: string[];
}) {
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="border-border-medium max-h-40 overflow-y-auto rounded-lg border p-2">
      {users
        .filter((u) => !exclude.includes(u.id))
        .map((u) => (
          <label key={u.id} className="flex min-h-9 items-center gap-2 rounded px-2 text-sm">
            <input type="checkbox" checked={value.includes(u.id)} onChange={() => toggle(u.id)} />
            {u.name}
          </label>
        ))}
    </div>
  );
}

const STATUS_KEYS: Record<TGovexaTask['status'], TranslationKeys> = {
  moi: 'com_govexa_status_moi',
  dang_lam: 'com_govexa_status_dang_lam',
  hoan_thanh: 'com_govexa_status_hoan_thanh',
  huy: 'com_govexa_status_huy',
};

export function useStatusLabel(): (s: TGovexaTask['status']) => string {
  const localize = useLocalize();
  return (s) => localize(STATUS_KEYS[s]);
}

/** Nhãn hạn: quá hạn (đỏ), sắp hạn (cam), hoặc ngày. */
export function DueBadge({ task }: { task: TGovexaTask }) {
  const localize = useLocalize();
  if (!task.dueAt) {
    return <span className="text-text-secondary text-xs">{localize('com_govexa_no_due')}</span>;
  }
  const date = formatDate(task.dueAt);
  if (task.overdue) {
    return (
      <span className="bg-status-error-subtle text-text-destructive rounded-full px-2 py-0.5 text-xs font-medium">
        {localize('com_govexa_overdue')} · {date}
      </span>
    );
  }
  if (task.dueSoon) {
    return (
      <span className="bg-status-warning-subtle text-text-warning rounded-full px-2 py-0.5 text-xs font-medium">
        {localize('com_govexa_due_soon')} · {date}
      </span>
    );
  }
  return <span className="text-text-secondary text-xs">{date}</span>;
}

export function formatDate(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatTime(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });
}
