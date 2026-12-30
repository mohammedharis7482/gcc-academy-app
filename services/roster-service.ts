import { getSeedPlayer } from '@/data/academy';
import { AcademyPlayer, PlayerPosition, SquadSummary } from '@/types/academy';
import { AdminMember, AdminSquad, EnrolmentStatus } from '@/types/admin';
import { dateOfBirthLabel } from '@/utils/date-of-birth';

/**
 * Builds the live training roster from the academy records.
 *
 * Members are the source of truth for who belongs to which squad. Seed players
 * keep their training history (attendance, ratings, goals); members enrolled by
 * the Admin start with an empty history. Members who have left are not on any
 * roster.
 */

const positions: readonly PlayerPosition[] = ['Goalkeeper', 'Defender', 'Midfielder', 'Winger', 'Forward'];
function toPosition(value: string): PlayerPosition { return positions.find((position) => position === value) ?? 'Midfielder'; }

function toMembershipStatus(enrolment: EnrolmentStatus): AcademyPlayer['membershipStatus'] {
  if (enrolment === 'paused') return 'paused';
  if (enrolment === 'left') return 'inactive';
  return 'active';
}

function newMemberPlayer(member: AdminMember): AcademyPlayer {
  return {
    id: member.id,
    playerId: member.playerId,
    name: member.name,
    category: member.category,
    squadId: member.squadId,
    jerseyNumber: member.jerseyNumber,
    dateOfBirth: dateOfBirthLabel(member.dateOfBirth),
    age: member.age,
    position: toPosition(member.position),
    dominantFoot: 'Not recorded',
    joiningDate: member.enrolledOn,
    avatar: null,
    // Live members carry the backend's attendance percentage; Admin-enrolled demo members start at 0.
    attendance: { percentage: member.attendancePercent, present: 0, absent: 0, late: 0, currentStatus: 'not-marked', lastAttendanceDate: member.attendancePercent ? 'Recorded' : 'No sessions yet' },
    latestRating: 0,
    focus: 'Settling in',
    goalTarget: 'First assessment pending',
    goalProgress: 0,
    coachNote: 'New member. Add a first assessment after their opening sessions.',
    sessionStatus: 'not-marked',
    latestAssessmentId: null,
    latestFeedbackId: null,
    assignedLessonIds: [],
    membershipStatus: toMembershipStatus(member.enrolment),
    skills: [],
  };
}

function memberToPlayer(member: AdminMember): AcademyPlayer {
  const seed = getSeedPlayer(member.id);
  if (!seed) return newMemberPlayer(member);
  return {
    ...seed,
    name: member.name,
    category: member.category,
    squadId: member.squadId,
    jerseyNumber: member.jerseyNumber,
    age: member.age,
    position: toPosition(member.position),
    membershipStatus: toMembershipStatus(member.enrolment),
  };
}

export function buildRoster(members: readonly AdminMember[]): readonly AcademyPlayer[] {
  return members.filter((member) => member.enrolment !== 'left').map(memberToPlayer);
}

export function buildSquadSummaries(squads: readonly AdminSquad[], roster: readonly AcademyPlayer[]): readonly SquadSummary[] {
  return squads.map((squad) => ({
    id: squad.id,
    name: squad.name,
    ageCategory: squad.ageCategory,
    playerCount: roster.filter((player) => player.squadId === squad.id).length,
    batch: squad.batch,
    trainingDays: squad.trainingDays,
    headCoachId: squad.headCoachId,
    assistantCoachIds: squad.assistantCoachIds,
  }));
}
