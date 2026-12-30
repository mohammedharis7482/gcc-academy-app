import { dateLabel } from '@/config/billing';
import { getSupabase } from '@/services/supabase';
import { LessonProgress } from '@/types/learning';
import { NotificationPreferences } from '@/types/profile';

/**
 * Live data that belongs to one person: a child's Academy Session progress, the signed-in
 * account's read state and notification settings, and a parent's children (decision D3).
 * Row level security limits every query to the signed-in account and its children.
 */

function check<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) throw result.error;
  return (result.data ?? []) as T;
}

async function signedInUserId(): Promise<string> {
  const { data } = await getSupabase().auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Not signed in.');
  return id;
}

/** Academy Session progress for one child, keyed by lesson ID (the video slug). */
export async function loadVideoProgress(playerId: string): Promise<Record<string, LessonProgress>> {
  const db = getSupabase();
  const [rows, videos] = await Promise.all([
    db.from('video_progress').select('*').eq('player_id', playerId),
    db.from('videos').select('id, slug'),
  ]);
  const slugById = new Map(check(videos).map((video) => [video.id, video.slug]));
  return Object.fromEntries(check(rows).flatMap((row) => {
    const slug = slugById.get(row.video_id);
    return slug ? [[slug, { watchedMinutes: Math.round(row.watched_seconds / 60), status: row.status, ...(row.completed_at ? { completedDate: dateLabel(row.completed_at) } : {}) }]] : [];
  }));
}

export async function saveVideoProgress(playerId: string, lessonId: string, progress: LessonProgress) {
  const db = getSupabase();
  const video = check(await db.from('videos').select('id').eq('slug', lessonId).limit(1))[0];
  if (!video) throw new Error('This Academy Session is not available.');
  check(await db.from('video_progress').upsert({
    player_id: playerId, video_id: video.id, watched_seconds: progress.watchedMinutes * 60, status: progress.status,
    completed_at: progress.status === 'completed' ? new Date().toISOString() : null, updated_at: new Date().toISOString(),
  }));
}

/** Updates the signed-in account has read (feed_reads.item_key = the update's ID). */
export async function loadReadIds(): Promise<readonly string[]> {
  return check(await getSupabase().from('feed_reads').select('item_key')).map((row) => row.item_key);
}

export async function saveReadIds(itemKeys: readonly string[]) {
  if (!itemKeys.length) return;
  const profileId = await signedInUserId();
  check(await getSupabase().from('feed_reads').upsert(itemKeys.map((itemKey) => ({ profile_id: profileId, item_key: itemKey })), { ignoreDuplicates: true }));
}

export async function loadPreferences(): Promise<{ readonly preferences: NotificationPreferences | null; readonly language: 'en' | null }> {
  const db = getSupabase();
  const profileId = await signedInUserId();
  const [prefs, profile] = await Promise.all([
    db.from('notification_preferences').select('*').eq('profile_id', profileId).maybeSingle(),
    db.from('profiles').select('language').eq('id', profileId).maybeSingle(),
  ]);
  const row = prefs.data;
  return {
    preferences: row ? { trainingUpdates: row.training_updates, progressFeedback: row.progress_feedback, feeReminders: row.fee_reminders, learningRecommendations: row.learning_recommendations, academyAnnouncements: row.academy_announcements } : null,
    language: profile.data?.language === 'en' ? 'en' : null,
  };
}

export async function savePreferences(preferences: NotificationPreferences) {
  const profileId = await signedInUserId();
  check(await getSupabase().from('notification_preferences').upsert({
    profile_id: profileId, training_updates: preferences.trainingUpdates, progress_feedback: preferences.progressFeedback,
    fee_reminders: preferences.feeReminders, learning_recommendations: preferences.learningRecommendations, academy_announcements: preferences.academyAnnouncements,
  }));
}

export async function saveLanguage(language: 'en') {
  const profileId = await signedInUserId();
  check(await getSupabase().from('profiles').update({ language }).eq('id', profileId));
}

export interface ChildSummary { readonly id: string; readonly playerCode: string; readonly name: string; readonly squadId: string }

/** The signed-in parent's children (siblings included), primary-guardian children first. */
export async function listChildren(): Promise<readonly ChildSummary[]> {
  const db = getSupabase();
  const profileId = await signedInUserId();
  const [players, links, guardians] = await Promise.all([
    db.from('players').select('id, player_code, full_name, squad_id').neq('enrolment_status', 'left').order('player_code'),
    db.from('player_guardians').select('player_id, guardian_id, is_primary'),
    db.from('guardians').select('id').eq('profile_id', profileId),
  ]);
  // Children this account is the primary guardian of come first; the first one opens by default.
  // Only links to this account's own guardian record count: a sibling may have another primary guardian.
  const mine = new Set(check(guardians).map((guardian) => guardian.id));
  const primary = new Set(check(links).filter((link) => link.is_primary && mine.has(link.guardian_id)).map((link) => link.player_id));
  return check(players)
    .map((row) => ({ id: row.id, playerCode: row.player_code, name: row.full_name, squadId: row.squad_id }))
    .sort((a, b) => Number(primary.has(b.id)) - Number(primary.has(a.id)));
}
