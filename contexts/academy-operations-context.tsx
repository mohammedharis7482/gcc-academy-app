import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { useUpdates } from '@/contexts/updates-context';
import { useAcademyData } from '@/contexts/academy-data-context';
import { useAdminData } from '@/contexts/admin-data-context';
import { backendConfig } from '@/config/backend';
import { useCurrentPlayer } from '@/hooks/use-current-user';
import { useLiveAccount } from '@/hooks/use-live-account';
import { liveErrorMessage } from '@/services/live-academy-records';
import { liveOperationsWrites, loadOperations } from '@/services/live-training';
import { getLessonById } from '@/data/learning';
import { seedAcademyOperations } from '@/data/operations';
import { operationsService } from '@/services/operations-service';
import { AcademyCommunicationUpdate } from '@/types/updates';
import { AcademyOperationsPayload, AcademySchedule, AcademySessionAssignment, CoachAnnouncement } from '@/types/operations';
import { demoTimestamp } from '@/utils/demo-clock';

type OperationsStatus = 'loading' | 'ready' | 'error';
const isLive = backendConfig.isLive;
const emptyOperations: AcademyOperationsPayload = { schedules: [], announcements: [], assignments: [] };
type ScheduleInput = Omit<AcademySchedule, 'id' | 'publishedAt' | 'source' | 'notifiedAt'> & { readonly id?: string };
type AnnouncementInput = Omit<CoachAnnouncement, 'id' | 'publishedAt' | 'source'>;
type AssignmentInput = Omit<AcademySessionAssignment, 'id' | 'assignedAt' | 'source'>;
interface SaveResult<T> { readonly value?: T; readonly error?: string }

interface AcademyOperationsContextValue extends AcademyOperationsPayload {
  readonly status: OperationsStatus;
  readonly isSaving: boolean;
  readonly storageWarning: boolean;
  getSchedule: (id: string) => AcademySchedule | undefined;
  getSchedulesForCategory: (categoryId: string) => readonly AcademySchedule[];
  getAssignmentsForPlayer: (playerId: string, categoryId: string) => readonly AcademySessionAssignment[];
  publishSchedule: (input: ScheduleInput) => Promise<SaveResult<AcademySchedule>>;
  cancelSchedule: (id: string) => Promise<boolean>;
  notifySchedule: (id: string) => Promise<boolean>;
  postAnnouncement: (input: AnnouncementInput) => Promise<SaveResult<CoachAnnouncement>>;
  assignSession: (input: AssignmentInput) => Promise<SaveResult<AcademySessionAssignment>>;
  retry: () => void;
  /** Returns schedules, announcements and assignments to the seed. Used by the demo reset. */
  resetOperations: () => void;
}

const AcademyOperationsContext = createContext<AcademyOperationsContextValue | undefined>(undefined);
/** Who is reading the Updates feed. Coach operations only reach the player and squad they target. */
interface UpdateViewer { readonly playerId: string; readonly squadId: string; readonly squadName: string }

function toUpdateType(type: CoachAnnouncement['type']): AcademyCommunicationUpdate['category'] { return type; }
function operationUpdates(payload: AcademyOperationsPayload, viewer: UpdateViewer | null): readonly AcademyCommunicationUpdate[] {
  if (!viewer) return [];
  const audienceLabels: Readonly<Record<CoachAnnouncement['audience'], string>> = { 'my-category': viewer.squadName, 'selected-categories': 'Selected categories', 'all-players': 'All players' };
  const announcements = payload.announcements.filter((item) => item.audience === 'all-players' || item.categoryIds.includes(viewer.squadId)).map<AcademyCommunicationUpdate>((item) => ({
    id: `coach-operation-update-announcement-${item.id}`, category: toUpdateType(item.type), priority: item.priority,
    title: item.title, preview: item.message, message: item.message, publishedAt: 'Today', relativeTime: 'Just now', dateGroup: 'Today',
    senderName: item.creatorName, senderRole: 'Coach', audienceLabel: audienceLabels[item.audience], actionType: 'none',
    metadata: { audience: audienceLabels[item.audience] }, initiallyRead: false,
  }));
  const assignments = payload.assignments.filter((item) => item.source === 'coach-created' && (item.targetIds.includes(viewer.playerId) || item.targetIds.includes(viewer.squadId))).flatMap<AcademyCommunicationUpdate>((item) => {
    const session = getLessonById(item.sessionId); if (!session) return [];
    const audience = item.targetType === 'category' ? viewer.squadName : item.targetType === 'player' ? 'Assigned player' : 'Selected players';
    return [{ id: `coach-operation-update-assignment-${item.id}`, category: 'General Notice', priority: 'normal', title: 'Academy Session Assigned', preview: `${session.title} has been assigned by Coach ${item.assignedByName}.`, message: item.message || `Coach ${item.assignedByName} assigned ${session.title}. Watch the Session Video before your next training review.`, publishedAt: 'Today', relativeTime: 'Just now', dateGroup: 'Today', senderName: `Coach ${item.assignedByName}`, senderRole: 'Technical Coach', audienceLabel: audience, actionType: 'session', actionLabel: 'Watch session', targetId: session.id, metadata: { sessionDuration: `${session.durationMinutes} minutes`, coach: `Coach ${item.assignedByName}`, dueDate: item.dueDate, audience }, initiallyRead: false }];
  });
  const schedules = payload.schedules.filter((item) => item.categoryId === viewer.squadId && (item.source === 'coach-created' || item.notifiedAt)).map<AcademyCommunicationUpdate>((item) => ({
    id: `coach-operation-update-schedule-${item.id}-${item.notifiedAt ?? item.publishedAt}`, category: 'Schedule Change', priority: item.status === 'cancelled' ? 'important' : 'normal',
    title: item.status === 'cancelled' ? 'Training Schedule Cancelled' : 'Training Schedule Published', preview: `${item.dateLabel} · ${item.time} · ${item.pitch}.`, message: item.status === 'cancelled' ? `${item.categoryName} training on ${item.dateLabel} has been cancelled. The academy will publish a replacement when confirmed.` : `${item.categoryName} training is scheduled for ${item.dateLabel} from ${item.time} at ${item.pitch}. ${item.note ?? ''}`.trim(),
    publishedAt: 'Today', relativeTime: 'Just now', dateGroup: 'Today', senderName: `Coach ${item.coachName}`, senderRole: 'Technical Coach', audienceLabel: item.categoryName,
    actionType: 'schedule', actionLabel: 'View schedule', targetId: item.id, metadata: { date: item.dateLabel, time: item.time, ground: item.pitch, coach: `Coach ${item.coachName}`, audience: item.categoryName }, initiallyRead: false,
  }));
  return [...announcements, ...assignments, ...schedules];
}

export function AcademyOperationsProvider({ children }: { readonly children: ReactNode }) {
  const { syncOperationUpdates } = useUpdates();
  const { player, squad } = useCurrentPlayer();
  const liveAccount = useLiveAccount();
  const academyId = useAdminData().directory.profile.id;
  const { squads } = useAcademyData();
  const squadIds = useMemo(() => squads.map((item) => item.id), [squads]);
  const viewer = useMemo<UpdateViewer | null>(() => player && squad ? { playerId: player.id, squadId: squad.id, squadName: squad.name } : null, [player, squad]);
  const [payload, setPayload] = useState<AcademyOperationsPayload>({ schedules: [], announcements: [], assignments: [] });
  const payloadRef = useRef(payload); const savingRef = useRef(false); const loadedRef = useRef(false);
  const [status, setStatus] = useState<OperationsStatus>('loading'); const [isSaving, setIsSaving] = useState(false); const [storageWarning, setStorageWarning] = useState(false);
  useEffect(() => { payloadRef.current = payload; }, [payload]);
  const load = useCallback(async () => {
    setStatus('loading');
    if (isLive) {
      if (!liveAccount) { setPayload(emptyOperations); payloadRef.current = emptyOperations; loadedRef.current = false; setStatus('ready'); return; }
      try { const next = await loadOperations(); setPayload(next); payloadRef.current = next; loadedRef.current = true; setStatus('ready'); } catch { setStatus('error'); }
      return;
    }
    const result = await operationsService.load(); loadedRef.current = true; setPayload(result.payload); payloadRef.current = result.payload; setStorageWarning(result.failed); setStatus(result.failed ? 'error' : 'ready');
  }, [liveAccount]);

  /** Live writes: call the backend, then reload so coaches and players see what it now holds. */
  const liveWrite = useCallback(async <T,>(run: () => Promise<T>): Promise<{ readonly result?: T; readonly payload?: AcademyOperationsPayload; readonly error?: string }> => {
    if (savingRef.current) return { error: 'A change is already being saved.' };
    if (!loadedRef.current) return { error: 'Schedules are still loading. Try again in a moment.' };
    savingRef.current = true; setIsSaving(true);
    try {
      const result = await run();
      const next = await loadOperations(); setPayload(next); payloadRef.current = next; setStorageWarning(false);
      return { result, payload: next };
    } catch (error) {
      return { error: liveErrorMessage(error, 'The change could not be saved.') };
    } finally { savingRef.current = false; setIsSaving(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { syncOperationUpdates(operationUpdates(payload, viewer)); }, [payload, syncOperationUpdates, viewer]);
  const persist = useCallback(async (next: AcademyOperationsPayload) => { if (savingRef.current || !loadedRef.current) return false; savingRef.current = true; setIsSaving(true); const saved = await operationsService.save(next); if (saved) { setPayload(next); payloadRef.current = next; setStorageWarning(false); } else setStorageWarning(true); savingRef.current = false; setIsSaving(false); return saved; }, []);
  const getSchedule = useCallback((id: string) => payload.schedules.find((item) => item.id === id), [payload.schedules]);
  const getSchedulesForCategory = useCallback((categoryId: string) => payload.schedules.filter((item) => item.categoryId === categoryId).sort((a, b) => b.date.localeCompare(a.date)), [payload.schedules]);
  const getAssignmentsForPlayer = useCallback((playerId: string, categoryId: string) => payload.assignments.filter((item) => item.targetIds.includes(playerId) || item.targetIds.includes(categoryId)).sort((a, b) => b.assignedAt.localeCompare(a.assignedAt)), [payload.assignments]);
  const publishSchedule = useCallback(async (input: ScheduleInput): Promise<SaveResult<AcademySchedule>> => {
    if (isLive) { const done = await liveWrite(() => liveOperationsWrites.publishSchedule(input)); const value = done.payload?.schedules.find((item) => item.id === done.result); return value ? { value } : { error: done.error ?? 'The schedule could not be saved.' }; }
    const now = demoTimestamp(); const value: AcademySchedule = { ...input, id: input.id ?? `schedule-${Date.now()}`, publishedAt: now, source: 'coach-created' }; const next = { ...payloadRef.current, schedules: [value, ...payloadRef.current.schedules.filter((item) => item.id !== value.id)] }; return await persist(next) ? { value } : { error: 'The schedule could not be saved on this device.' }; }, [liveWrite, persist]);
  const updateSchedule = useCallback(async (id: string, change: Partial<Pick<AcademySchedule, 'status' | 'notifiedAt'>>) => {
    if (isLive) { const done = await liveWrite(() => change.status === 'cancelled' ? liveOperationsWrites.cancelSchedule(id) : liveOperationsWrites.notifySchedule(id)); return !done.error; }
    const next = { ...payloadRef.current, schedules: payloadRef.current.schedules.map((item) => item.id === id ? { ...item, ...change } : item) }; return persist(next); }, [liveWrite, persist]);
  const cancelSchedule = useCallback((id: string) => updateSchedule(id, { status: 'cancelled', notifiedAt: demoTimestamp() }), [updateSchedule]);
  const notifySchedule = useCallback((id: string) => updateSchedule(id, { notifiedAt: demoTimestamp() }), [updateSchedule]);
  const postAnnouncement = useCallback(async (input: AnnouncementInput): Promise<SaveResult<CoachAnnouncement>> => {
    if (isLive) { const done = await liveWrite(() => liveOperationsWrites.postAnnouncement(academyId, input)); const value = done.payload?.announcements.find((item) => item.title === input.title && item.creatorId === input.creatorId); return value ? { value } : { error: done.error ?? 'The announcement could not be saved.' }; }
    const value: CoachAnnouncement = { ...input, id: `announcement-${Date.now()}`, publishedAt: demoTimestamp(), source: 'coach-created' }; const next = { ...payloadRef.current, announcements: [value, ...payloadRef.current.announcements] }; return await persist(next) ? { value } : { error: 'The announcement could not be saved on this device.' }; }, [academyId, liveWrite, persist]);
  const assignSession = useCallback(async (input: AssignmentInput): Promise<SaveResult<AcademySessionAssignment>> => { if (!getLessonById(input.sessionId)) return { error: 'Select a valid Academy Session.' };
    if (isLive) { const done = await liveWrite(() => liveOperationsWrites.assignSession(input, squadIds)); const value = done.payload?.assignments.find((item) => item.sessionId === input.sessionId && item.assignedById === input.assignedById); return value ? { value } : { error: done.error ?? 'The Session assignment could not be saved.' }; }
    const value: AcademySessionAssignment = { ...input, id: `assignment-${Date.now()}`, assignedAt: demoTimestamp(), source: 'coach-created' }; const next = { ...payloadRef.current, assignments: [value, ...payloadRef.current.assignments] }; return await persist(next) ? { value } : { error: 'The Session assignment could not be saved on this device.' }; }, [liveWrite, persist, squadIds]);
  const resetOperations = useCallback(() => { if (isLive) return; setPayload(seedAcademyOperations); payloadRef.current = seedAcademyOperations; setStorageWarning(false); }, []);
  const value = useMemo(() => ({ ...payload, status, isSaving, storageWarning, getSchedule, getSchedulesForCategory, getAssignmentsForPlayer, publishSchedule, cancelSchedule, notifySchedule, postAnnouncement, assignSession, retry: load, resetOperations }), [assignSession, cancelSchedule, getAssignmentsForPlayer, getSchedule, getSchedulesForCategory, isSaving, load, notifySchedule, payload, postAnnouncement, publishSchedule, resetOperations, status, storageWarning]);
  return <AcademyOperationsContext.Provider value={value}>{children}</AcademyOperationsContext.Provider>;
}

export function useAcademyOperations() { const value = useContext(AcademyOperationsContext); if (!value) throw new Error('useAcademyOperations must be used inside AcademyOperationsProvider'); return value; }
