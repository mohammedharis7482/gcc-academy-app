import { adminDemoConfig } from '@/config/admin';
import { backendConfig } from '@/config/backend';

/**
 * The billing calendar every money screen uses.
 *
 * Demo builds keep the scripted July 2026 period. Live builds use the real current month and the
 * two before it, matching the backend's periods (a period is the first day of its month).
 */
export interface BillingCalendar {
  /** e.g. "July 2026" */
  readonly currentPeriod: string;
  /** Current period first, then the two before it. */
  readonly periods: readonly string[];
  /** When the current period's fee is due, e.g. "15 July 2026" (decision D4). */
  readonly dueDate: string;
  readonly renewalDate: string;
  /** Today, as records are labelled. */
  readonly todayLabel: string;
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

/** "2026-07-01" or a Date → "July 2026". */
export function periodLabel(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(`${value.slice(0, 10)}T00:00:00`) : value;
  return `${months[date.getMonth()]} ${date.getFullYear()}`;
}

/** "July 2026" → "2026-07-01", the backend's period value. */
export function periodValue(label: string): string {
  const [month, year] = label.split(' ');
  const index = months.indexOf(month as (typeof months)[number]);
  return `${year}-${String(index + 1).padStart(2, '0')}-01`;
}

/** "2026-07-15" (or an ISO timestamp) → "15 July 2026". Formatted by hand: Hermes has partial Intl. */
export function dateLabel(value: string): string {
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? value : `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function liveCalendar(now = new Date()): BillingCalendar {
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const periods = [0, 1, 2].map((back) => periodLabel(new Date(first.getFullYear(), first.getMonth() - back, 1)));
  return {
    currentPeriod: periods[0],
    periods,
    dueDate: `15 ${periods[0]}`,
    renewalDate: `1 ${periodLabel(new Date(first.getFullYear(), first.getMonth() + 1, 1))}`,
    todayLabel: dateLabel(now.toISOString()),
  };
}

const demoCalendar: BillingCalendar = {
  currentPeriod: adminDemoConfig.billing.currentPeriod,
  periods: adminDemoConfig.billing.periods,
  dueDate: adminDemoConfig.billing.dueDate,
  renewalDate: adminDemoConfig.billing.renewalDate,
  todayLabel: adminDemoConfig.recordDateLabel,
};

export const billingCalendar: BillingCalendar = backendConfig.isLive ? liveCalendar() : demoCalendar;
