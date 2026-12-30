import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { useAcademyOperations } from '@/contexts/academy-operations-context';
import { backendConfig } from '@/config/backend';
import { useLiveAccount } from '@/hooks/use-current-user';
import { liveErrorMessage } from '@/services/live-academy-records';
import { loadPlans, SavedPlanFields, savePlan as savePlanLive } from '@/services/live-training';
import { planTemplateForSchedule } from '@/data/coach-training';
import { trainingPlanService } from '@/services/training-plan-service';
import { CoachTrainingPlan } from '@/types/training';
import { AcademyCommunicationUpdate } from '@/types/updates';
import { useUpdates } from '@/contexts/updates-context';
import { demoTimestamp } from '@/utils/demo-clock';

type TrainingPlanStatus = 'loading' | 'ready' | 'error';
const isLive = backendConfig.isLive;
/** Demo builds store whole plans; live builds store the coach's choices (SavedPlanFields). */
type StoredPlan = CoachTrainingPlan | SavedPlanFields;
interface SaveTrainingResult { readonly plan?: CoachTrainingPlan; readonly error?: string }
interface TrainingPlanContextValue {
  readonly plans: readonly CoachTrainingPlan[];
  readonly status: TrainingPlanStatus;
  readonly isSaving: boolean;
  readonly storageWarning: boolean;
  getPlan: (sessionId: string) => CoachTrainingPlan | undefined;
  getAssignedLessonIds: (squadId: string) => readonly string[];
  savePlan: (plan: CoachTrainingPlan) => Promise<SaveTrainingResult>;
  retry: () => void;
  resetTrainingPlans: () => Promise<void>;
}

const TrainingPlanContext = createContext<TrainingPlanContextValue | undefined>(undefined);
function toUpdate(plan: CoachTrainingPlan): AcademyCommunicationUpdate | null {
  if (plan.source !== 'coach-saved' || !plan.savedAt) return null;
  const focus = plan.focusAreaIds.map((id) => id.replace(/-/g, ' ')).join(', ');
  const completed = plan.status === 'completed';
  return { id: `coach-training-update-${Date.parse(plan.savedAt)}`, category: 'General Notice', priority: 'important', title: completed ? 'Academy Session Completed' : 'Session Plan Updated', preview: completed ? `${plan.dateLabel}: training completed.` : `${plan.dateLabel}: ${focus}.`, message: completed ? `Coach ${plan.coachName} completed the ${plan.squadName} training session. ${plan.notes || 'The latest session plan and assigned Academy Sessions remain available.'}` : `Coach ${plan.coachName} updated the ${plan.squadName} session plan. Focus areas: ${focus}. ${plan.assignedLessonIds.length} Academy Session${plan.assignedLessonIds.length === 1 ? '' : 's'} assigned.`, publishedAt: 'Today', relativeTime: 'Just now', dateGroup: 'Today', senderName: `Coach ${plan.coachName}`, senderRole: 'Technical Coach', audienceLabel: plan.squadName, actionType: 'schedule', actionLabel: 'View schedule', targetId: plan.sessionId, metadata: { date: plan.dateLabel, time: plan.time, ground: plan.ground, coach: plan.coachName, audience: plan.squadName }, initiallyRead: false };
}

export function TrainingPlanProvider({ children }: { readonly children: ReactNode }) {
  const { syncTrainingUpdates } = useUpdates(); const [plans, setPlans] = useState<readonly StoredPlan[]>([]); const plansRef = useRef(plans); const savingRef = useRef(false); const loadedRef = useRef(false); const [status, setStatus] = useState<TrainingPlanStatus>('loading'); const [isSaving, setIsSaving] = useState(false); const [storageWarning, setStorageWarning] = useState(false);
  useEffect(() => { plansRef.current = plans; }, [plans]);
  const liveAccount = useLiveAccount();
  const load = useCallback(async () => {
    setStatus('loading');
    if (isLive) {
      if (!liveAccount) { setPlans([]); plansRef.current = []; loadedRef.current = false; setStatus('ready'); return; }
      try { const loaded = await loadPlans(); setPlans(loaded); plansRef.current = loaded; loadedRef.current = true; setStatus('ready'); } catch { setStatus('error'); }
      return;
    }
    const result = await trainingPlanService.load(); loadedRef.current = true; setPlans(result.plans); setStorageWarning(result.failed); setStatus(result.failed ? 'error' : 'ready');
  }, [liveAccount]);
  useEffect(() => { void load(); }, [load]);
  // Every scheduled session has a plan: the coach's saved plan, or the template for that schedule.
  const { schedules } = useAcademyOperations();
  const allPlans = useMemo(() => {
    const saved = new Map(plans.map((plan) => [plan.sessionId, plan]));
    // A saved plan holds the coach's choices; the session details always come from the schedule.
    return schedules.map((schedule) => { const stored = saved.get(schedule.id); return stored ? { ...planTemplateForSchedule(schedule), ...stored, source: 'coach-saved' as const } : planTemplateForSchedule(schedule); });
  }, [plans, schedules]);
  useEffect(() => { syncTrainingUpdates(allPlans.flatMap((plan) => { const update = toUpdate(plan); return update ? [update] : []; })); }, [allPlans, syncTrainingUpdates]);
  const getPlan = useCallback((sessionId: string) => allPlans.find((plan) => plan.sessionId === sessionId), [allPlans]);
  const getAssignedLessonIds = useCallback((squadId: string) => [...new Set(allPlans.filter((plan) => plan.squadId === squadId && plan.status !== 'cancelled').flatMap((plan) => plan.assignedLessonIds))], [allPlans]);
  const savePlan = useCallback(async (input: CoachTrainingPlan): Promise<SaveTrainingResult> => {
    if (savingRef.current) return { error: 'The session is already being saved.' };
    if (!loadedRef.current) return { error: 'Saved session plans are still loading. Try again in a moment.' };
    if (input.focusAreaIds.length > 3) return { error: 'Choose no more than three focus areas.' };
    if (input.assignedLessonIds.length > 2) return { error: 'Choose no more than two lessons.' };
    if (input.notes.length > 200) return { error: 'Keep Coach notes within 200 characters.' };
    savingRef.current = true; setIsSaving(true); const plan: CoachTrainingPlan = { ...input, savedAt: demoTimestamp(), source: 'coach-saved' };
    if (isLive) {
      try { await savePlanLive(plan); const loaded = await loadPlans(); setPlans(loaded); plansRef.current = loaded; setStorageWarning(false); return { plan }; }
      catch (error) { setStorageWarning(true); return { error: liveErrorMessage(error, 'The session could not be saved. Your draft remains available.') }; }
      finally { savingRef.current = false; setIsSaving(false); }
    } const next = [plan, ...plansRef.current.filter((item) => item.sessionId !== plan.sessionId)]; const saved = await trainingPlanService.save(next as readonly CoachTrainingPlan[]);
    if (saved) { setPlans(next); plansRef.current = next; setStorageWarning(false); }
    else setStorageWarning(true);
    savingRef.current = false; setIsSaving(false); return saved ? { plan } : { error: 'The session could not be saved to this device. Your draft remains available.' };
  }, []);
  const resetTrainingPlans = useCallback(async () => { if (isLive) return; setPlans([]); plansRef.current = []; await trainingPlanService.save([]); }, []);
  const value = useMemo(() => ({ plans: allPlans, status, isSaving, storageWarning, getPlan, getAssignedLessonIds, savePlan, retry: load, resetTrainingPlans }), [allPlans, getAssignedLessonIds, getPlan, isSaving, load, resetTrainingPlans, savePlan, status, storageWarning]);
  return <TrainingPlanContext.Provider value={value}>{children}</TrainingPlanContext.Provider>;
}

export function useTrainingPlans() { const value = useContext(TrainingPlanContext); if (!value) throw new Error('useTrainingPlans must be used inside TrainingPlanProvider'); return value; }
