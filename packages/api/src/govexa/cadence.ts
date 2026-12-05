/**
 * GOVEXA: hạn kỳ kế tiếp của mẫu định kỳ, tính theo giờ Việt Nam (UTC+7, không đổi giờ).
 * Hạn rơi vào 17:00 ngày đến hạn. Ngày > số ngày của tháng thì lấy ngày cuối tháng.
 */
export type CadenceKind = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface Cadence {
  kind: CadenceKind;
  /** weekly: 0 (CN) .. 6; monthly/quarterly/yearly: 1..31 */
  day: number;
  /** yearly: 1..12 */
  month?: number;
}

const VN_OFFSET_MS = 7 * 3600_000;
const DUE_HOUR = 17;

/** Mốc 17:00 giờ VN của ngày (y, m 0-based, d) dưới dạng Date UTC; d vượt cuối tháng thì kẹp lại. */
function vnDue(y: number, m: number, d: number): Date {
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last), DUE_HOUR) - VN_OFFSET_MS);
}

/** Hạn đầu tiên sau thời điểm `after` (không tính đúng bằng). */
export function nextDue(c: Cadence, after: Date): Date {
  const vn = new Date(after.getTime() + VN_OFFSET_MS);
  const y = vn.getUTCFullYear();
  const m = vn.getUTCMonth();
  if (c.kind === 'weekly') {
    const base = vnDue(y, m, vn.getUTCDate());
    const shift = (c.day - vn.getUTCDay() + 7) % 7;
    const due = new Date(base.getTime() + shift * 86400_000);
    return due > after ? due : new Date(due.getTime() + 7 * 86400_000);
  }
  const monthsByKind: Record<Exclude<CadenceKind, 'weekly'>, number[]> = {
    monthly: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    quarterly: [2, 5, 8, 11],
    yearly: [(c.month ?? 12) - 1],
  };
  const months = monthsByKind[c.kind];
  for (let yy = y; yy <= y + 1; yy++) {
    for (const mm of months) {
      const due = vnDue(yy, mm, c.day);
      if (due > after) return due;
    }
  }
  throw new Error('unreachable');
}

/** Khóa kỳ để không sinh trùng: tuần = ngày hạn, còn lại = năm-tháng. */
export function periodKey(c: Cadence, due: Date): string {
  const vn = new Date(due.getTime() + VN_OFFSET_MS).toISOString();
  return c.kind === 'weekly' ? vn.slice(0, 10) : vn.slice(0, 7);
}

export function runAtFor(due: Date, leadDays: number): Date {
  return new Date(due.getTime() - leadDays * 86400_000);
}
