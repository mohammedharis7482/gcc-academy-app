import { seedAdminDirectory } from '@/data/admin';
import { alignEntriesToRoster, defaultSessionForSquad, toAttendanceSession, toAttendanceSessions } from '@/data/attendance';
import { seedAcademyOperations } from '@/data/operations';
import { buildRoster, buildSquadSummaries } from '@/services/roster-service';
import { AdminMember } from '@/types/admin';
import { demoTimestamp } from '@/utils/demo-clock';

describe('roster from academy records', () => {
  const roster = buildRoster(seedAdminDirectory.members);

  it('leaves members who have left off every roster', () => {
    const left = seedAdminDirectory.members.filter((member) => member.enrolment === 'left');
    expect(roster).toHaveLength(seedAdminDirectory.members.length - left.length);
  });

  it('gives an Admin-enrolled member an empty training history', () => {
    const newcomer: AdminMember = { ...seedAdminDirectory.members[0], id: 'admin-member-1', playerId: 'GCC-U13-901', name: 'New Kid', source: 'admin-created', position: 'Forward' };
    const [player] = buildRoster([newcomer]);
    expect(player).toMatchObject({ id: 'admin-member-1', name: 'New Kid', latestRating: 0, skills: [], position: 'Forward', dominantFoot: 'Not recorded' });
  });

  it('counts real squad sizes', () => {
    const summaries = buildSquadSummaries(seedAdminDirectory.squads, roster);
    expect(summaries.reduce((total, squad) => total + squad.playerCount, 0)).toBe(roster.length);
  });
});

describe('sessions from schedules', () => {
  it('turns a schedule into an attendance session with 24-hour times', () => {
    const today = seedAcademyOperations.schedules.find((item) => item.id === 'training-1')!;
    expect(toAttendanceSession(today)).toMatchObject({ startTime: '16:30', endTime: '18:00', displayDate: 'Saturday, 11 July 2026', shortDate: '11 Jul', timing: 'current' });
  });

  it('formats a coach-created date and leaves cancelled sessions out', () => {
    const created = { ...seedAcademyOperations.schedules[0], id: 'new', date: '2026-07-21', dateLabel: '21 July 2026', time: '5:00 PM–6:30 PM' };
    const cancelled = { ...created, id: 'off', status: 'cancelled' as const };
    const sessions = toAttendanceSessions([created, cancelled]);
    expect(sessions.map((session) => session.id)).toEqual(['new']);
    expect(sessions[0]).toMatchObject({ displayDate: 'Tuesday, 21 July 2026', startTime: '17:00', endTime: '18:30', timing: 'upcoming' });
  });

  it('picks the current or next session for a squad', () => {
    expect(defaultSessionForSquad(toAttendanceSessions(seedAcademyOperations.schedules), 'u13')?.id).toBe('training-1');
  });

  it('lines saved entries up with the live roster', () => {
    expect(alignEntriesToRoster([{ playerId: 'a', status: 'present' }, { playerId: 'gone', status: 'late' }], ['a', 'b'])).toEqual([
      { playerId: 'a', status: 'present' }, { playerId: 'b', status: 'not-marked' },
    ]);
  });
});

describe('demo clock', () => {
  it('stamps records on the scripted demo date', () => {
    const stamp = new Date(demoTimestamp());
    expect([stamp.getFullYear(), stamp.getMonth(), stamp.getDate()]).toEqual([2026, 6, 11]);
  });
});
