import { backendConfig } from '@/config/backend';
import { demoConfig } from '@/config/demo';

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

/** Today for age calculations: the scripted demo date in demo builds, the real date in live builds. */
function referenceDate(): Date {
  return backendConfig.isLive ? new Date() : new Date(`${demoConfig.timeline.currentDateIso}T00:00:00`);
}

/** "04/01/2013" → "2013-01-04", or null if it is not a real date. */
export function parseDateOfBirth(input: string): string | null {
  const match = input.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** "2013-01-04" → "04/01/2013", for editing. */
export function dateOfBirthInput(iso: string | null): string {
  if (!iso) return '';
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

/** "04 January 2013" (seed label) → "2013-01-04". */
export function dateOfBirthFromLabel(label: string): string | null {
  const match = label.match(/^(\d{1,2}) (\w+) (\d{4})$/);
  const month = match ? months.indexOf(match[2] as (typeof months)[number]) : -1;
  return match && month >= 0 ? `${match[3]}-${String(month + 1).padStart(2, '0')}-${match[1].padStart(2, '0')}` : null;
}

/** "2013-01-04" → "4 January 2013". */
export function dateOfBirthLabel(iso: string | null): string {
  if (!iso) return 'Not recorded';
  const [year, month, day] = iso.split('-').map(Number);
  return `${day} ${months[month - 1]} ${year}`;
}

/** Age in whole years on the reference date. */
export function ageFromDateOfBirth(iso: string | null, on: Date = referenceDate()): number {
  if (!iso) return 0;
  const [year, month, day] = iso.split('-').map(Number);
  let age = on.getFullYear() - year;
  if (on.getMonth() + 1 < month || (on.getMonth() + 1 === month && on.getDate() < day)) age -= 1;
  return age;
}

/** Academy members are between 5 and 19 (squads U10 to U15, with room for older trials). */
export function validateDateOfBirth(input: string): { readonly iso: string } | { readonly error: string } {
  const iso = parseDateOfBirth(input);
  if (!iso) return { error: 'Enter the date of birth as DD/MM/YYYY.' };
  const age = ageFromDateOfBirth(iso);
  if (age < 5 || age > 19) return { error: 'The date of birth gives an age outside 5 to 19.' };
  return { iso };
}
