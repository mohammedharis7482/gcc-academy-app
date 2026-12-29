import { demoConfig } from '@/config/demo';

/**
 * A timestamp on the scripted demo date (11 July 2026) at the current time of day.
 *
 * Records created during a demo stay inside the July 2026 period every screen is
 * built around, while the time of day keeps their order correct. When the backend
 * arrives, timestamps come from the server and this helper is removed.
 */
export function demoTimestamp(): string {
  const now = new Date();
  const [year, month, day] = demoConfig.timeline.currentDateIso.split('-').map(Number);
  now.setFullYear(year, month - 1, day);
  return now.toISOString();
}
