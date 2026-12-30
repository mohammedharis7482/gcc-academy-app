import { getSeedSquadPlayers, sharedAcademyData } from '@/data/academy';
import { demoConfig } from '@/config/demo';
import { backendConfig } from '@/config/backend';
import { seedAcademyOperations } from '@/data/operations';
import { AttendanceSessionDefinition, AttendanceStatus, PlayerAttendanceEntry, SessionAttendance } from '@/types/attendance';
import { AcademySchedule } from '@/types/operations';

// Formatted by hand rather than with Intl, which Hermes on Android supports only partially.
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

/** Parses "4:30 PM–6:00 PM" into 24-hour start and end times. */
export function parseTimeRange(label: string): { readonly startTime: string; readonly endTime: string } {
  const to24 = (part: string) => {
    const match = part.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return '00:00';
    const hour = Number(match[1]) % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0);
    return `${String(hour).padStart(2, '0')}:${match[2]}`;
  };
  const [start = '', end = ''] = label.split(/[–-]/);
  return { startTime: to24(start), endTime: to24(end) };
}

/**
 * A published schedule is a training session: the same record drives the
 * Player schedule, the Coach attendance sheet and the training plan, so a
 * session the coach schedules can take attendance straight away.
 */
export function toAttendanceSession(schedule: AcademySchedule): AttendanceSessionDefinition {
  const [year, month, day] = schedule.date.split('-').map(Number);
  const valid = Boolean(year && month && day);
  const weekday = valid ? weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()] : '';
  // Demo builds measure against the scripted date; live builds against the real date.
  const now = new Date();
  const today = backendConfig.isLive ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}` : demoConfig.timeline.currentDateIso;
  return {
    id: schedule.id,
    squadId: schedule.categoryId,
    date: schedule.date,
    displayDate: valid ? `${weekday}, ${day} ${months[month - 1]} ${year}` : schedule.dateLabel,
    shortDate: valid ? `${day} ${months[month - 1].slice(0, 3)}` : schedule.dateLabel,
    ...parseTimeRange(schedule.time),
    timeLabel: schedule.time,
    ground: schedule.pitch,
    coachId: schedule.coachId,
    focus: schedule.note?.replace(/\.$/, '') ?? 'Squad training',
    timing: schedule.date < today ? 'recent' : schedule.date === today ? 'current' : 'upcoming',
  };
}

/** Sessions that can take attendance: every schedule that has not been cancelled. */
export function toAttendanceSessions(schedules: readonly AcademySchedule[]): readonly AttendanceSessionDefinition[] {
  return schedules.filter((schedule) => schedule.status !== 'cancelled').map(toAttendanceSession).sort((a, b) => a.date.localeCompare(b.date));
}

const seedSessions = toAttendanceSessions(seedAcademyOperations.schedules);

const statusLabels: Readonly<Record<AttendanceStatus, string>> = { present: 'Present', absent: 'Absent', late: 'Late', 'not-marked': 'Not Marked' };
export function getAttendanceStatusLabel(status: AttendanceStatus) { return statusLabels[status]; }
/** The session a squad is working on now: today's or the next upcoming one, else its latest. */
export function defaultSessionForSquad(sessions: readonly AttendanceSessionDefinition[], squadId: string) { return sessions.find((session) => session.squadId === squadId && session.timing !== 'recent') ?? [...sessions].reverse().find((session) => session.squadId === squadId); }

function entriesForSquad(squadId: string, offset = 0): readonly PlayerAttendanceEntry[] {
  const statuses: readonly AttendanceStatus[] = [...Array.from({ length: 17 }, () => 'present' as const), 'absent', 'absent', 'late'];
  return getSeedSquadPlayers(squadId).map((player, index) => ({ playerId: player.id, status: statuses[(index + offset) % statuses.length], markedAt: '2026-07-10T12:30:00.000Z' }));
}

function submittedRecord(sessionId: string, offset: number, savedAt: string): SessionAttendance {
  const session = seedSessions.find((item) => item.id === sessionId);
  if (!session) throw new Error(`Missing attendance session ${sessionId}`);
  return { sessionId: session.id, squadId: session.squadId, date: session.date, startTime: session.startTime, endTime: session.endTime, coachId: session.coachId, entries: entriesForSquad(session.squadId, offset), savedAt, isSubmitted: true };
}

export const initialSubmittedAttendance: readonly SessionAttendance[] = [
  submittedRecord('attendance-07-jul', 0, '2026-07-07T18:42:00.000Z'),
  submittedRecord('attendance-u10-08-jul', 1, '2026-07-08T09:22:00.000Z'),
  submittedRecord('attendance-u15-08-jul', 2, '2026-07-08T20:08:00.000Z'),
];

/** Lines saved entries up against the live squad roster. Players without an entry show as not marked. */
export function alignEntriesToRoster(entries: readonly PlayerAttendanceEntry[], rosterIds: readonly string[]): readonly PlayerAttendanceEntry[] {
  const byPlayer = new Map(entries.map((entry) => [entry.playerId, entry]));
  return rosterIds.map((playerId) => byPlayer.get(playerId) ?? { playerId, status: 'not-marked' as const });
}

/** The starting draft for a session: its saved record, or the scripted marks for today's session, or blank. */
export function createInitialDraft(sessionId: string, records: readonly SessionAttendance[]): readonly PlayerAttendanceEntry[] {
  const saved = records.find((record) => record.sessionId === sessionId && record.isSubmitted);
  if (saved) return saved.entries.map((entry) => ({ ...entry }));
  if (sessionId === sharedAcademyData.todaySession.id) {
    return sharedAcademyData.attendance.filter((entry) => entry.sessionId === sessionId).map((entry) => ({ playerId: entry.playerId, status: entry.status }));
  }
  return [];
}

export function summarizeAttendance(entries: readonly PlayerAttendanceEntry[]): import('@/types/attendance').AttendanceSummary {
  const count = (status: AttendanceStatus) => entries.filter((entry) => entry.status === status).length;
  const present = count('present');
  const absent = count('absent');
  const late = count('late');
  const notMarked = count('not-marked');
  return { total: entries.length, present, absent, late, notMarked, marked: entries.length - notMarked };
}
