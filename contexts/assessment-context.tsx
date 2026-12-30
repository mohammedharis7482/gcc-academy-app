import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { useAcademyData } from '@/contexts/academy-data-context';
import { backendConfig } from '@/config/backend';
import { liveErrorMessage } from '@/services/live-academy-records';
import { loadAssessments, publishAssessment } from '@/services/live-training';
import { useAdminData } from '@/contexts/admin-data-context';
import { useAttendanceData } from '@/contexts/attendance-context';
import { useCurrentCoach, useCurrentPlayer } from '@/hooks/use-current-user';
import { useLiveAccount } from '@/hooks/use-live-account';
import { AdminCoach } from '@/types/admin';
import { assessmentSkills } from '@/data/assessments';
import { assessmentService } from '@/services/assessment-service';
import { AssessmentDraft, CoachAssessment } from '@/types/assessment';
import { AcademyCommunicationUpdate } from '@/types/updates';
import { useUpdates } from '@/contexts/updates-context';
import { demoTimestamp } from '@/utils/demo-clock';

type AssessmentLoadStatus = 'loading' | 'ready' | 'error';
const isLive = backendConfig.isLive;
interface PublishResult { readonly record?: CoachAssessment; readonly error?: string }
interface AssessmentContextValue {
  readonly records: readonly CoachAssessment[];
  readonly status: AssessmentLoadStatus;
  readonly isSaving: boolean;
  readonly storageWarning: boolean;
  getAssessmentById: (id: string) => CoachAssessment | undefined;
  getPlayerAssessments: (playerId: string) => readonly CoachAssessment[];
  getLatestAssessment: (playerId: string) => CoachAssessment | undefined;
  getLatestFullAssessment: (playerId: string) => CoachAssessment | undefined;
  getRecommendedLessonIds: (playerId: string) => readonly string[];
  publish: (draft: AssessmentDraft) => Promise<PublishResult>;
  retry: () => void;
  resetAssessments: () => Promise<void>;
}

const AssessmentContext = createContext<AssessmentContextValue | undefined>(undefined);
const skillCount = 7;

function validateDraft(draft: AssessmentDraft, playerExists: boolean): string | undefined {
  const strength = draft.strength === 'Custom' ? draft.customStrength.trim() : draft.strength;
  const improvement = draft.improvementArea === 'Custom' ? draft.customImprovement.trim() : draft.improvementArea;
  if (!playerExists) return 'Select a valid player.';
  if (!strength) return 'Select a strength.';
  if (!improvement) return 'Select an improvement area.';
  if (!draft.comment.trim()) return 'Add a short coach comment.';
  if (draft.comment.trim().length > 240) return 'Keep the coach comment within 240 characters.';
  if (draft.mode === 'full-assessment' && Object.keys(draft.skillRatings).length !== skillCount) return 'Rate all seven skills before publishing.';
  return undefined;
}

/** Builds the Player Updates entry for a coach's feedback, only for the player it was written about. */
function toUpdate(record: CoachAssessment, viewerPlayerId: string | undefined, playerName: string, coach: AdminCoach | undefined): AcademyCommunicationUpdate | null {
  if (record.playerId !== viewerPlayerId || record.source !== 'coach-created') return null;
  const full = record.mode === 'full-assessment';
  return {
    id: `coach-assessment-update-${record.id}`, category: 'General Notice', priority: 'important', title: full ? 'New Assessment Available' : 'New Coach Feedback',
    preview: record.comment, message: record.comment, publishedAt: 'Today', relativeTime: 'Just now', dateGroup: 'Today', senderName: coach ? `Coach ${coach.name}` : 'Coach', senderRole: coach?.roleTitle ?? 'Coach',
    audienceLabel: playerName, actionType: full ? 'progress' : 'feedback', actionLabel: full ? 'View assessment' : 'View feedback', targetId: record.id,
    metadata: { coach: coach?.name ?? 'Coach', assessmentPeriod: record.periodLabel, audience: playerName }, initiallyRead: false,
  };
}

export function AssessmentProvider({ children }: { readonly children: ReactNode }) {
  const { syncAssessmentUpdates } = useUpdates();
  const { getPlayer } = useAcademyData();
  const { getCoach } = useAdminData();
  const { player: viewer } = useCurrentPlayer();
  const { coach: author } = useCurrentCoach();
  const { getDefaultSessionForSquad } = useAttendanceData();
  const [records, setRecords] = useState<readonly CoachAssessment[]>([]);
  const recordsRef = useRef(records);
  const loadedRef = useRef(false);
  const savingRef = useRef(false);
  const [status, setStatus] = useState<AssessmentLoadStatus>('loading');
  const [isSaving, setIsSaving] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);
  useEffect(() => { recordsRef.current = records; }, [records]);

  const liveAccount = useLiveAccount();
  const load = useCallback(async () => {
    setStatus('loading');
    if (isLive) {
      if (!liveAccount) { setRecords([]); recordsRef.current = []; loadedRef.current = false; setStatus('ready'); return; }
      try { const loaded = await loadAssessments(); setRecords(loaded); recordsRef.current = loaded; loadedRef.current = true; setStatus('ready'); } catch { setStatus('error'); }
      return;
    }
    const result = await assessmentService.load();
    loadedRef.current = true;
    setRecords(result.records); setStorageWarning(result.failed); setStatus(result.failed ? 'error' : 'ready');
  }, [liveAccount]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { syncAssessmentUpdates(records.flatMap((record) => { const update = toUpdate(record, viewer?.id, getPlayer(record.playerId)?.name ?? 'Assigned player', getCoach(record.coachId)); return update ? [update] : []; })); }, [getCoach, getPlayer, records, syncAssessmentUpdates, viewer?.id]);

  const getPlayerAssessments = useCallback((playerId: string) => records.filter((item) => item.playerId === playerId), [records]);
  const getAssessmentById = useCallback((id: string) => records.find((item) => item.id === id), [records]);
  const getLatestAssessment = useCallback((playerId: string) => records.find((item) => item.playerId === playerId), [records]);
  const getLatestFullAssessment = useCallback((playerId: string) => records.find((item) => item.playerId === playerId && item.mode === 'full-assessment'), [records]);
  const getRecommendedLessonIdsForPlayer = useCallback((playerId: string) => [...new Set(records.filter((item) => item.playerId === playerId).flatMap((item) => item.recommendedLessonIds))], [records]);

  const publish = useCallback(async (draft: AssessmentDraft): Promise<PublishResult> => {
    const player = getPlayer(draft.playerId);
    const error = validateDraft(draft, Boolean(player)); if (error) return { error };
    if (savingRef.current) return { error: 'Feedback is already being saved.' };
    if (!loadedRef.current) return { error: 'Saved feedback is still loading. Try again in a moment.' };
    if (!player) return { error: 'Player not found.' };
    savingRef.current = true; setIsSaving(true);
    const strength = draft.strength === 'Custom' ? draft.customStrength.trim() : draft.strength;
    const improvementArea = draft.improvementArea === 'Custom' ? draft.customImprovement.trim() : draft.improvementArea;
    const createdAt = demoTimestamp();
    const record: CoachAssessment = {
      id: `assessment-${player.id}-${Date.now()}`, playerId: player.id, coachId: author?.id ?? '', squadId: player.squadId, mode: draft.mode,
      periodLabel: draft.periodLabel, createdAt, skillRatings: draft.mode === 'full-assessment' ? assessmentSkills.flatMap(({ key }) => { const rating = draft.skillRatings[key]; return rating ? [{ skill: key, rating }] : []; }) : [],
      strength, improvementArea, comment: draft.comment.trim(), developmentGoal: draft.developmentGoal ?? (draft.mode === 'quick-feedback' ? { title: improvementArea, progressValue: 0, dueLabel: 'Before the next review' } : undefined),
      recommendedLessonIds: draft.recommendedLessonIds.slice(0, 2), sessionId: getDefaultSessionForSquad(player.squadId)?.id ?? '', status: 'published', source: 'coach-created',
    };
    if (isLive) {
      try {
        await publishAssessment(record);
        const loaded = await loadAssessments(); setRecords(loaded); recordsRef.current = loaded;
        // The newest assessment for this player is the one just published.
        return { record: loaded.find((item) => item.playerId === record.playerId) ?? record };
      } catch (error) {
        return { error: liveErrorMessage(error, 'The feedback could not be published. Check your connection and try again.') };
      } finally { savingRef.current = false; setIsSaving(false); }
    }
    const next = [record, ...recordsRef.current.filter((item) => item.id !== record.id)];
    setRecords(next); recordsRef.current = next;
    const saved = await assessmentService.save(next);
    setStorageWarning(!saved); savingRef.current = false; setIsSaving(false);
    return saved ? { record } : { record, error: 'Saved for this session, but device persistence is unavailable.' };
  }, [author?.id, getDefaultSessionForSquad, getPlayer]);

  const resetAssessments = useCallback(async () => { if (isLive) return; const result = await assessmentService.load(); const seeds = result.records.filter((item) => item.source === 'seed'); setRecords(seeds); recordsRef.current = seeds; await assessmentService.save(seeds); }, []);
  const value = useMemo(() => ({ records, status, isSaving, storageWarning, getAssessmentById, getPlayerAssessments, getLatestAssessment, getLatestFullAssessment, getRecommendedLessonIds: getRecommendedLessonIdsForPlayer, publish, retry: load, resetAssessments }), [getAssessmentById, getLatestAssessment, getLatestFullAssessment, getPlayerAssessments, getRecommendedLessonIdsForPlayer, isSaving, load, publish, records, resetAssessments, status, storageWarning]);
  return <AssessmentContext.Provider value={value}>{children}</AssessmentContext.Provider>;
}

export function useAssessments() {
  const value = useContext(AssessmentContext);
  if (!value) throw new Error('useAssessments must be used inside AssessmentProvider');
  return value;
}
