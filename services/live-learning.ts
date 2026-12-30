import { dateLabel } from '@/config/billing';
import { getSupabase } from '@/services/supabase';
import { LearningLesson, LessonCategory, LessonThumbnail } from '@/types/learning';
import { AgeCategory } from '@/types/academy';

/**
 * The Academy Session library in live builds: published videos from the `videos` table, files in
 * the private `videos` storage bucket, and the Admin upload (decisions D9, D10).
 */

const thumbnailByCategory: Readonly<Record<LessonCategory, LessonThumbnail>> = {
  Technical: 'ball-control', Tactical: 'positioning', Fitness: 'training', Recovery: 'recovery', Nutrition: 'training', 'Coach Talks': 'training',
};
const builtInThumbnails: Readonly<Record<string, LessonThumbnail>> = {
  'ball-control-basics': 'ball-control', 'weak-foot-passing-drill': 'passing', 'passing-under-pressure': 'passing', 'understanding-player-positioning': 'positioning', 'recovery-after-training': 'recovery',
};

function check<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) throw result.error;
  return (result.data ?? []) as T;
}

export async function loadLiveLessons(): Promise<readonly LearningLesson[]> {
  const db = getSupabase();
  const [videos, coaches] = await Promise.all([
    db.from('videos').select('*').not('published_at', 'is', null).order('published_at'),
    db.from('coach_directory_v').select('id, name, role_title'),
  ]);
  const coachById = new Map(check(coaches).map((coach) => [coach.id ?? '', coach]));
  return check(videos).map((video) => {
    const coach = video.presenter_coach_id ? coachById.get(video.presenter_coach_id) : undefined;
    return {
      id: video.slug, title: video.title, description: video.description, category: video.category,
      coachName: coach?.name ?? 'Academy', coachRole: coach?.role_title ?? 'GCC Academy',
      durationMinutes: Math.max(1, Math.round(video.duration_seconds / 60)), initialWatchedMinutes: 0,
      thumbnail: builtInThumbnails[video.slug] ?? thumbnailByCategory[video.category], suitableCategories: video.suitable_categories,
      learningObjective: video.learning_objective, practicePoints: video.practice_points, coachNote: video.coach_note,
      isRecommended: video.is_recommended, initialStatus: 'not-started' as const, publishedDate: video.published_at ? dateLabel(video.published_at) : '',
      ...(video.storage_path ? { videoPath: video.storage_path } : {}),
    };
  });
}

/** A playable link for one video, valid for an hour. */
export async function videoUrl(path: string): Promise<string> {
  const { data, error } = await getSupabase().storage.from('videos').createSignedUrl(path, 3600);
  if (error || !data) throw error ?? new Error('The video could not be opened.');
  return data.signedUrl;
}

export interface VideoUploadInput {
  readonly title: string;
  readonly description: string;
  readonly category: LessonCategory;
  readonly suitableCategories: readonly AgeCategory[];
  readonly presenterCoachId: string | null;
  readonly durationMinutes: number;
  readonly learningObjective: string;
  readonly file: { readonly uri: string; readonly name: string; readonly mimeType: string; readonly size: number };
}

/** "Dribbling: First Steps" → "dribbling-first-steps", made unique with a short suffix. */
function slugFor(title: string) {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'academy-session';
  return `${base}-${Date.now().toString(36).slice(-4)}`;
}

/**
 * Uploads a video file to the academy's folder, then publishes it in the library. If the record
 * cannot be saved, the uploaded file is removed so no orphan files are left behind.
 */
export async function uploadVideo(academyId: string, input: VideoUploadInput): Promise<string> {
  const db = getSupabase();
  const slug = slugFor(input.title);
  const extension = input.file.name.split('.').pop()?.toLowerCase() || 'mp4';
  const path = `${academyId}/${slug}.${extension}`;
  const body = await (await fetch(input.file.uri)).arrayBuffer();
  const upload = await db.storage.from('videos').upload(path, body, { contentType: input.file.mimeType, upsert: false });
  if (upload.error) throw upload.error;
  const saved = await db.from('videos').insert({
    academy_id: academyId, slug, title: input.title.trim(), description: input.description.trim(), category: input.category,
    presenter_coach_id: input.presenterCoachId, duration_seconds: Math.round(input.durationMinutes * 60), storage_path: path,
    suitable_categories: [...input.suitableCategories], learning_objective: input.learningObjective.trim(), published_at: new Date().toISOString(),
  });
  if (saved.error) {
    await db.storage.from('videos').remove([path]);
    throw saved.error;
  }
  return slug;
}
