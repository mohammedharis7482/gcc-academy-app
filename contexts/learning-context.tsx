import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { getLessonById, learningLessons, setLessonCatalogue } from '@/data/learning';
import { loadLiveLessons } from '@/services/live-learning';
import { learningService } from '@/services/learning-service';
import { LearningLesson, LessonProgress } from '@/types/learning';
import { readStoredValue, storageKeys, writeStoredValue } from '@/utils/app-storage';
import { backendConfig } from '@/config/backend';
import { useProfile } from '@/contexts/profile-context';
import { loadVideoProgress, saveVideoProgress } from '@/services/live-player';

type LearningLoadState = 'ready' | 'loading' | 'error';
interface LearningContextValue {
  readonly lessons: readonly LearningLesson[];
  readonly loadState: LearningLoadState;
  getProgress: (lesson: LearningLesson) => LessonProgress;
  markComplete: (lessonId: string) => void;
  advanceLesson: (lessonId: string) => void;
  resetProgress: () => void;
  retry: () => void;
}

const initialProgress = Object.fromEntries(learningLessons.map((lesson) => [lesson.id, { watchedMinutes: lesson.initialWatchedMinutes, status: lesson.initialStatus, completedDate: lesson.completedDate }])) as Record<string, LessonProgress>;
/** Live builds: every lesson starts unwatched; the child's saved progress fills it in. */
const liveInitialProgress = Object.fromEntries(learningLessons.map((lesson) => [lesson.id, { watchedMinutes: 0, status: 'not-started' as const }])) as Record<string, LessonProgress>;
const isLive = backendConfig.isLive;
const LearningContext = createContext<LearningContextValue | undefined>(undefined);

function isStoredProgress(value: unknown): value is Record<string, LessonProgress> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.values(value).every((item) => typeof item === 'object' && item !== null && 'watchedMinutes' in item && 'status' in item && typeof item.watchedMinutes === 'number' && ['not-started', 'in-progress', 'completed'].includes(String(item.status)) && (!('completedDate' in item) || item.completedDate === undefined || typeof item.completedDate === 'string'));
}

function sanitizeProgress(stored: Record<string, LessonProgress> | null): Record<string, LessonProgress> {
  if (!stored) return initialProgress;
  const safe = { ...initialProgress };
  learningLessons.forEach((lesson) => {
    const item = stored[lesson.id];
    if (!item) return;
    const watchedMinutes = Math.max(0, Math.min(item.watchedMinutes, lesson.durationMinutes));
    safe[lesson.id] = { watchedMinutes, status: watchedMinutes >= lesson.durationMinutes ? 'completed' : item.status === 'completed' ? 'in-progress' : item.status, completedDate: watchedMinutes >= lesson.durationMinutes ? item.completedDate ?? 'Completed' : undefined };
  });
  return safe;
}

export function LearningProvider({ children }: { children: ReactNode }) {
  const [lessons, setLessons] = useState<readonly LearningLesson[]>([]);
  const [progress, setProgress] = useState(isLive ? liveInitialProgress : initialProgress);
  // Live: progress belongs to the child being viewed (a parent may switch between children).
  const { session } = useProfile();
  const liveChild = isLive && session?.role === 'player' ? session.profileId ?? null : null;
  const liveSignedIn = isLive && Boolean(session?.authUserId);
  const [loadState, setLoadState] = useState<LearningLoadState>('loading');
  // Progress is written only after stored progress has loaded, so an early tap cannot overwrite it.
  const loadedRef = useRef(false);
  const persist = useCallback((next: typeof initialProgress, lessonId: string) => {
    if (!loadedRef.current) return;
    if (isLive) { if (liveChild && next[lessonId]) void saveVideoProgress(liveChild, lessonId, next[lessonId]).catch(() => undefined); return; }
    void writeStoredValue(storageKeys.learnProgress, next);
  }, [liveChild]);
  const loadLessons = useCallback(async () => {
    setLoadState('loading');
    try {
      if (isLive) {
        // The academy's published videos replace the built-in catalogue for every signed-in account.
        if (!liveSignedIn) { setLessons([]); setProgress({}); loadedRef.current = false; setLoadState('ready'); return; }
        const [loadedLessons, saved] = await Promise.all([loadLiveLessons(), liveChild ? loadVideoProgress(liveChild) : Promise.resolve({})]);
        setLessonCatalogue(loadedLessons);
        setLessons(loadedLessons);
        const unwatched = Object.fromEntries(loadedLessons.map((lesson) => [lesson.id, { watchedMinutes: 0, status: 'not-started' as const }]));
        setProgress({ ...unwatched, ...saved });
        loadedRef.current = Boolean(liveChild);
        setLoadState('ready');
        return;
      }
      const [loadedLessons, storedProgress] = await Promise.all([learningService.getLessons(), readStoredValue(storageKeys.learnProgress, isStoredProgress)]);
      setLessons(loadedLessons);
      setProgress(sanitizeProgress(storedProgress));
      loadedRef.current = true;
      setLoadState('ready');
    } catch {
      setLoadState('error');
    }
  }, [liveChild, liveSignedIn]);
  useEffect(() => { void loadLessons(); }, [loadLessons]);
  const getProgress = useCallback((lesson: LearningLesson) => progress[lesson.id] ?? (isLive ? { watchedMinutes: 0, status: 'not-started' as const } : { watchedMinutes: lesson.initialWatchedMinutes, status: lesson.initialStatus }), [progress]);
  const markComplete = useCallback((lessonId: string) => setProgress((current) => {
    const lesson = getLessonById(lessonId);
    if (!lesson) return current;
    const next = { ...current, [lessonId]: { watchedMinutes: lesson.durationMinutes, status: 'completed' as const, completedDate: 'Today' } };
    persist(next, lessonId);
    return next;
  }), [persist]);
  const advanceLesson = useCallback((lessonId: string) => setProgress((current) => {
    const lesson = getLessonById(lessonId);
    if (!lesson) return current;
    const previous = current[lessonId] ?? { watchedMinutes: 0, status: 'not-started' as const };
    const watchedMinutes = Math.min(previous.watchedMinutes + 1, lesson.durationMinutes);
    const next = { ...current, [lessonId]: { watchedMinutes, status: watchedMinutes === lesson.durationMinutes ? 'completed' as const : 'in-progress' as const, completedDate: watchedMinutes === lesson.durationMinutes ? 'Today' : undefined } };
    persist(next, lessonId);
    return next;
  }), [persist]);
  const resetProgress = useCallback(() => { if (isLive) return; setProgress(initialProgress); void writeStoredValue(storageKeys.learnProgress, initialProgress); }, []);
  const retry = useCallback(() => { void loadLessons(); }, [loadLessons]);
  const value = useMemo(() => ({ lessons, loadState, getProgress, markComplete, advanceLesson, resetProgress, retry }), [advanceLesson, getProgress, lessons, loadState, markComplete, resetProgress, retry]);
  return <LearningContext.Provider value={value}>{children}</LearningContext.Provider>;
}

export function useLearning() {
  const context = useContext(LearningContext);
  if (!context) throw new Error('useLearning must be used inside LearningProvider');
  return context;
}
