import { dateLabel } from '@/config/billing';
import { parseTimeRange } from '@/data/attendance';
import { getSupabase } from '@/services/supabase';
import { AssessmentDevelopmentGoal, AssessmentPeriod, CoachAssessment, SkillAssessmentValue } from '@/types/assessment';
import { PlayerAttendanceEntry, SessionAttendance } from '@/types/attendance';
import { AcademyOperationsPayload, AcademySchedule, AcademySessionAssignment, AnnouncementType, CoachAnnouncement } from '@/types/operations';
import { CoachTrainingPlan, TrainingDrillBlock, TrainingObjective } from '@/types/training';

/**
 * Live training data for coaches and players: sessions, coach posts, Academy Session assignments,
 * attendance, feedback and training plans. Rows are converted to the types the screens already use;
 * what each user receives is decided by row level security (a coach's squads, a parent's children).
 *
 * Academy Sessions are matched to the app's lesson catalogue by slug (`videos.slug` = lesson ID).
 */

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

/** "2026-12-31" → "Thursday, 31 December 2026". Formatted by hand: Hermes has partial Intl. */
export function sessionDateLabel(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const weekday = weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday}, ${day} ${months[month - 1]} ${year}`;
}

/** "16:30:00" → "4:30 PM". */
function clock(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
}

function check<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) throw result.error;
  return (result.data ?? []) as T;
}

interface VideoKeys { readonly slugById: ReadonlyMap<string, string>; readonly idBySlug: ReadonlyMap<string, string> }
async function videoKeys(): Promise<VideoKeys> {
  const rows = check(await getSupabase().from('videos').select('id, slug'));
  return { slugById: new Map(rows.map((row) => [row.id, row.slug])), idBySlug: new Map(rows.map((row) => [row.slug, row.id])) };
}
const toVideoIds = (keys: VideoKeys, slugs: readonly string[]) => slugs.flatMap((slug) => { const id = keys.idBySlug.get(slug); return id ? [id] : []; });
const toSlugs = (keys: VideoKeys, ids: readonly string[]) => ids.flatMap((id) => { const slug = keys.slugById.get(id); return slug ? [slug] : []; });

// ---------------------------------------------------------------------------
// Sessions, coach posts and assignments (AcademyOperationsProvider)
// ---------------------------------------------------------------------------

export async function loadOperations(): Promise<AcademyOperationsPayload> {
  const db = getSupabase();
  const [sessions, squads, grounds, coaches, players, announcements, announcementSquads, staff, assignments, targets, keys] = await Promise.all([
    db.from('training_sessions').select('*').order('session_date'),
    db.from('squads').select('id, name'),
    db.from('grounds').select('id, name'),
    db.from('coach_directory_v').select('id, name, profile_id'),
    db.from('players').select('id, squad_id').neq('enrolment_status', 'left'),
    db.from('announcements').select('*').order('published_at', { ascending: false }),
    db.from('announcement_squads').select('*'),
    db.from('profiles').select('id, role'),
    db.from('video_assignments').select('*').order('created_at', { ascending: false }),
    db.from('video_assignment_targets').select('*'),
    videoKeys(),
  ]);
  const squadName = new Map(check(squads).map((row) => [row.id, row.name]));
  const groundName = new Map(check(grounds).map((row) => [row.id, row.name]));
  const coachList = check(coaches);
  const coachName = new Map(coachList.map((row) => [row.id ?? '', row.name ?? '']));
  const coachIdByProfile = new Map(coachList.map((row) => [row.profile_id ?? '', row.id ?? '']));
  const rosterSize = new Map<string, number>();
  check(players).forEach((row) => rosterSize.set(row.squad_id, (rosterSize.get(row.squad_id) ?? 0) + 1));
  const role = new Map(check(staff).map((row) => [row.id, row.role]));

  const schedules: AcademySchedule[] = check(sessions).map((row) => ({
    id: row.id, categoryId: row.squad_id, categoryName: squadName.get(row.squad_id) ?? '', date: row.session_date, dateLabel: sessionDateLabel(row.session_date),
    time: `${clock(row.start_time)}–${clock(row.end_time)}`, pitch: row.ground_id ? groundName.get(row.ground_id) ?? '' : '', coachId: row.coach_id,
    coachName: coachName.get(row.coach_id) ?? '', playerCount: rosterSize.get(row.squad_id) ?? 0, ...(row.focus_note ? { note: row.focus_note } : {}),
    status: row.status, publishedAt: row.published_at, ...(row.notified_at ? { notifiedAt: row.notified_at } : {}),
    source: row.created_by ? 'coach-created' as const : 'seed' as const,
  }));

  const allSquadIds = [...squadName.keys()];
  const squadsOf = (id: string) => check(announcementSquads).filter((row) => row.announcement_id === id).map((row) => row.squad_id);
  const coachPosts: CoachAnnouncement[] = check(announcements).filter((row) => role.get(row.author_id) === 'coach').map((row) => {
    const targetSquads = row.audience === 'all-players' ? allSquadIds : squadsOf(row.id);
    return {
      id: row.id, type: (row.type === 'Payment Reminder' ? 'General Notice' : row.type) as AnnouncementType,
      audience: row.audience === 'all-players' ? 'all-players' as const : targetSquads.length === 1 ? 'my-category' as const : 'selected-categories' as const,
      categoryIds: targetSquads, title: row.title, message: row.message, creatorId: coachIdByProfile.get(row.author_id) ?? '',
      creatorName: coachName.get(coachIdByProfile.get(row.author_id) ?? '') ?? 'Coach', priority: row.priority === 'normal' ? 'normal' as const : 'important' as const,
      publishedAt: row.published_at, source: 'coach-created' as const,
    };
  });

  const targetRows = check(targets);
  const videoAssignments: AcademySessionAssignment[] = check(assignments).flatMap((row) => {
    const slug = keys.slugById.get(row.video_id);
    if (!slug) return [];
    const own = targetRows.filter((target) => target.assignment_id === row.id);
    const squadTargets = own.flatMap((target) => (target.squad_id ? [target.squad_id] : []));
    const playerTargets = own.flatMap((target) => (target.player_id ? [target.player_id] : []));
    return [{
      id: row.id, sessionId: slug, targetType: squadTargets.length ? 'category' as const : playerTargets.length === 1 ? 'player' as const : 'players' as const,
      targetIds: [...squadTargets, ...playerTargets], assignedById: row.assigned_by, assignedByName: coachName.get(row.assigned_by) ?? 'Coach',
      assignedAt: row.created_at, ...(row.message ? { message: row.message } : {}), ...(row.due_date ? { dueDate: dateLabel(row.due_date) } : {}), source: 'coach-created' as const,
    }];
  });
  return { schedules, announcements: coachPosts, assignments: videoAssignments };
}

export const liveOperationsWrites = {
  /** Creates or updates a session. The ground is matched by name to the academy's grounds. */
  async publishSchedule(input: Omit<AcademySchedule, 'id' | 'publishedAt' | 'source' | 'notifiedAt'> & { readonly id?: string }): Promise<string> {
    const db = getSupabase();
    const grounds = check(await db.from('grounds').select('id, name'));
    const { startTime, endTime } = parseTimeRange(input.time);
    const row = {
      squad_id: input.categoryId, coach_id: input.coachId, session_date: input.date, start_time: startTime, end_time: endTime,
      ground_id: grounds.find((ground) => ground.name === input.pitch)?.id ?? null, focus_note: input.note ?? null, status: input.status,
    };
    if (input.id) { check(await db.from('training_sessions').update(row).eq('id', input.id)); return input.id; }
    const created = check(await db.from('training_sessions').insert(row).select('id').single());
    return (created as unknown as { id: string }).id;
  },
  async cancelSchedule(id: string) {
    check(await getSupabase().from('training_sessions').update({ status: 'cancelled', notified_at: new Date().toISOString() }).eq('id', id));
  },
  async notifySchedule(id: string) {
    check(await getSupabase().from('training_sessions').update({ notified_at: new Date().toISOString() }).eq('id', id));
  },
  async postAnnouncement(academyId: string, input: Omit<CoachAnnouncement, 'id' | 'publishedAt' | 'source'>) {
    const db = getSupabase();
    const created = check(await db.from('announcements').insert({
      academy_id: academyId, type: input.type, priority: input.priority, title: input.title, message: input.message,
      audience: input.audience === 'all-players' ? 'all-players' : 'squads',
    }).select('id').single()) as unknown as { id: string };
    if (input.audience !== 'all-players' && input.categoryIds.length) {
      check(await db.from('announcement_squads').insert(input.categoryIds.map((squadId) => ({ announcement_id: created.id, squad_id: squadId }))));
    }
  },
  async assignSession(input: Omit<AcademySessionAssignment, 'id' | 'assignedAt' | 'source'>, squadIds: readonly string[]) {
    const keys = await videoKeys();
    const videoId = keys.idBySlug.get(input.sessionId);
    if (!videoId) throw new Error('Select a valid Academy Session.');
    const squads = input.targetIds.filter((id) => squadIds.includes(id));
    const players = input.targetIds.filter((id) => !squadIds.includes(id));
    check(await getSupabase().rpc('assign_video', { p_video_id: videoId, p_player_ids: players, p_squad_ids: squads, p_message: input.message, p_due_date: undefined }));
  },
};

// ---------------------------------------------------------------------------
// Attendance (AttendanceProvider)
// ---------------------------------------------------------------------------

export async function loadAttendance(): Promise<readonly SessionAttendance[]> {
  const db = getSupabase();
  const [sessions, marks] = await Promise.all([
    db.from('training_sessions').select('id, squad_id, coach_id, session_date, start_time, end_time, attendance_submitted_at').not('attendance_submitted_at', 'is', null),
    db.from('attendance').select('*'),
  ]);
  const markRows = check(marks);
  return check(sessions).map((session) => ({
    sessionId: session.id, squadId: session.squad_id, date: session.session_date, startTime: session.start_time.slice(0, 5), endTime: session.end_time.slice(0, 5),
    coachId: session.coach_id, savedAt: session.attendance_submitted_at ?? undefined, isSubmitted: true,
    entries: markRows.filter((mark) => mark.session_id === session.id).map<PlayerAttendanceEntry>((mark) => ({
      playerId: mark.player_id, status: mark.status, ...(mark.note ? { note: mark.note } : {}), markedAt: mark.marked_at,
    })),
  }));
}

export async function saveAttendance(sessionId: string, entries: readonly PlayerAttendanceEntry[]) {
  check(await getSupabase().rpc('save_attendance', {
    p_session_id: sessionId, p_entries: entries.map((entry) => ({ player_id: entry.playerId, status: entry.status, note: entry.note ?? null })),
  }));
}

// ---------------------------------------------------------------------------
// Feedback and assessments (AssessmentProvider)
// ---------------------------------------------------------------------------

export async function loadAssessments(): Promise<readonly CoachAssessment[]> {
  const db = getSupabase();
  const [rows, ratings, videos, keys] = await Promise.all([
    db.from('assessments').select('*').order('published_at', { ascending: false }),
    db.from('assessment_ratings').select('*'),
    db.from('assessment_videos').select('*'),
    videoKeys(),
  ]);
  const ratingRows = check(ratings); const videoRows = check(videos);
  return check(rows).map((row) => {
    const goal: AssessmentDevelopmentGoal | undefined = row.goal_title
      ? { title: row.goal_title, ...(row.goal_target ? { target: row.goal_target } : {}), ...(row.goal_progress != null ? { progressValue: row.goal_progress } : {}), ...(row.goal_due_label ? { dueLabel: row.goal_due_label } : {}) }
      : undefined;
    return {
      id: row.id, playerId: row.player_id, coachId: row.coach_id, squadId: row.squad_id, mode: row.mode, periodLabel: row.period_label as AssessmentPeriod,
      createdAt: row.published_at,
      skillRatings: ratingRows.filter((rating) => rating.assessment_id === row.id).map((rating) => ({ skill: rating.skill, rating: rating.rating } as SkillAssessmentValue)),
      strength: row.strength, improvementArea: row.improvement_area, comment: row.comment, ...(goal ? { developmentGoal: goal } : {}),
      recommendedLessonIds: toSlugs(keys, videoRows.filter((video) => video.assessment_id === row.id).map((video) => video.video_id)),
      ...(row.session_id ? { sessionId: row.session_id } : {}), status: 'published' as const, source: 'coach-created' as const,
    };
  });
}

export async function publishAssessment(record: Omit<CoachAssessment, 'id' | 'createdAt' | 'coachId' | 'squadId' | 'status' | 'source'>) {
  const keys = await videoKeys();
  check(await getSupabase().rpc('publish_assessment', {
    p_player_id: record.playerId, p_mode: record.mode, p_period_label: record.periodLabel, p_strength: record.strength, p_improvement_area: record.improvementArea,
    p_comment: record.comment, p_ratings: Object.fromEntries(record.skillRatings.map((rating) => [rating.skill, rating.rating])), p_video_ids: toVideoIds(keys, record.recommendedLessonIds),
    p_session_id: record.sessionId || undefined, p_goal_title: record.developmentGoal?.title, p_goal_target: record.developmentGoal?.target,
    p_goal_progress: record.developmentGoal?.progressValue, p_goal_due_label: record.developmentGoal?.dueLabel,
  }));
}

// ---------------------------------------------------------------------------
// Training plans (TrainingPlanProvider)
// ---------------------------------------------------------------------------

/** A saved plan, without the session details the provider fills in from the schedule. */
export type SavedPlanFields = Pick<CoachTrainingPlan, 'sessionId' | 'focusAreaIds' | 'drills' | 'objectives' | 'assignedLessonIds' | 'notes' | 'status' | 'savedAt' | 'completedAt'>;

export async function loadPlans(): Promise<readonly SavedPlanFields[]> {
  const [rows, keys] = await Promise.all([getSupabase().from('training_plans').select('*'), videoKeys()]);
  return check(rows).map((row) => ({
    sessionId: row.session_id, focusAreaIds: row.focus_area_ids,
    drills: (row.drills as unknown as (TrainingDrillBlock & { minutes?: number })[]).map((drill) => ({ id: drill.id, name: drill.name, durationMinutes: drill.durationMinutes ?? drill.minutes ?? 0, description: drill.description, completed: Boolean(drill.completed) })),
    objectives: (row.objectives as unknown as TrainingObjective[]).map((objective) => ({ id: objective.id, label: objective.label, completed: Boolean(objective.completed) })),
    assignedLessonIds: toSlugs(keys, row.video_ids), notes: row.notes, status: row.status as CoachTrainingPlan['status'],
    savedAt: row.updated_at, ...(row.completed_at ? { completedAt: row.completed_at } : {}),
  }));
}

export async function savePlan(plan: CoachTrainingPlan) {
  const keys = await videoKeys();
  check(await getSupabase().from('training_plans').upsert({
    session_id: plan.sessionId, focus_area_ids: [...plan.focusAreaIds], drills: plan.drills as never, objectives: plan.objectives as never,
    video_ids: toVideoIds(keys, plan.assignedLessonIds), notes: plan.notes, status: plan.status, completed_at: plan.completedAt ?? null,
  }));
}
