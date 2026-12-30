import { createContext, Dispatch, ReactNode, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';

import { updatesService } from '@/services/updates-service';
import { AcademyCommunicationUpdate, UpdatesAction, UpdatesState } from '@/types/updates';
import { readStoredValue, storageKeys, writeStoredValue } from '@/utils/app-storage';
import { backendConfig } from '@/config/backend';
import { useLiveAccount } from '@/hooks/use-live-account';
import { loadReadIds, saveReadIds } from '@/services/live-player';

interface UpdatesContextValue {
  readonly updates: readonly AcademyCommunicationUpdate[];
  readonly status: UpdatesState['status'];
  readonly unreadCount: number;
  isRead: (updateId: string) => boolean;
  markRead: (updateId: string) => void;
  markAllRead: () => void;
  resetReadState: () => void;
  syncAssessmentUpdates: (updates: readonly AcademyCommunicationUpdate[]) => void;
  syncTrainingUpdates: (updates: readonly AcademyCommunicationUpdate[]) => void;
  syncOperationUpdates: (updates: readonly AcademyCommunicationUpdate[]) => void;
  /** Announcements and payment status from the academy records. */
  syncAcademyRecordUpdates: (updates: readonly AcademyCommunicationUpdate[]) => void;
  retry: () => void;
}

const initialState: UpdatesState = { updates: [], readIds: new Set<string>(), status: 'loading' };
const assessmentUpdatePrefix = 'coach-assessment-update-';
const trainingUpdatePrefix = 'coach-training-update-';
const operationUpdatePrefix = 'coach-operation-update-';
export const academyRecordUpdatePrefix = 'academy-record-update-';
const domainUpdatePrefixes = [assessmentUpdatePrefix, trainingUpdatePrefix, operationUpdatePrefix, academyRecordUpdatePrefix] as const;
function isDomainUpdateId(id: string) { return domainUpdatePrefixes.some((prefix) => id.startsWith(prefix)); }

function updatesReducer(state: UpdatesState, action: UpdatesAction): UpdatesState {
  switch (action.type) {
    case 'loading': return { ...state, status: 'loading' };
    case 'load-error': return { ...state, status: 'error' };
    case 'load-success': {
      const domainUpdates = state.updates.filter((item) => isDomainUpdateId(item.id));
      return { updates: [...domainUpdates, ...action.updates], status: 'ready', readIds: new Set([...state.readIds, ...action.readIds]) };
    }
    case 'mark-read': return state.readIds.has(action.updateId) ? state : { ...state, readIds: new Set([...state.readIds, action.updateId]) };
    case 'mark-all-read': return { ...state, readIds: new Set(state.updates.map((item) => item.id)) };
    case 'sync-assessment-updates': {
      const academyUpdates = state.updates.filter((item) => !item.id.startsWith(assessmentUpdatePrefix));
      return { ...state, updates: [...action.updates, ...academyUpdates] };
    }
    case 'sync-training-updates': {
      const otherUpdates = state.updates.filter((item) => !item.id.startsWith(trainingUpdatePrefix));
      return { ...state, updates: [...action.updates, ...otherUpdates] };
    }
    case 'sync-operation-updates': {
      const otherUpdates = state.updates.filter((item) => !item.id.startsWith(operationUpdatePrefix));
      return { ...state, updates: [...action.updates, ...otherUpdates] };
    }
    case 'sync-academy-record-updates': {
      const otherUpdates = state.updates.filter((item) => !item.id.startsWith(academyRecordUpdatePrefix));
      return { ...state, updates: [...action.updates, ...otherUpdates] };
    }
    case 'replace-read-state': return { ...state, readIds: action.readIds };
  }
}

const UpdatesContext = createContext<UpdatesContextValue | undefined>(undefined);

function isReadIds(value: unknown): value is readonly string[] { return Array.isArray(value) && value.every((item) => typeof item === 'string'); }

async function loadUpdates(dispatch: Dispatch<UpdatesAction>, liveAccount: string | null) {
  dispatch({ type: 'loading' });
  if (backendConfig.isLive) {
    // Live: the feed is built only from live records (the sync channels); read state comes from the backend.
    if (!liveAccount) { dispatch({ type: 'load-success', updates: [], readIds: new Set() }); return; }
    try { dispatch({ type: 'load-success', updates: [], readIds: new Set(await loadReadIds()) }); }
    catch { dispatch({ type: 'load-error' }); }
    return;
  }
  try {
    const [updates, storedIds] = await Promise.all([updatesService.getUpdates(), readStoredValue(storageKeys.updatesReadState, isReadIds)]);
    const validIds = new Set(updates.map((update) => update.id));
    const restoredIds = new Set([
      ...updates.filter((update) => update.initiallyRead).map((update) => update.id),
      ...(storedIds?.filter((id) => validIds.has(id) || isDomainUpdateId(id)) ?? []),
    ]);
    dispatch({ type: 'load-success', updates, readIds: restoredIds });
  }
  catch { dispatch({ type: 'load-error' }); }
}

export function UpdatesProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(updatesReducer, initialState);
  const liveAccount = useLiveAccount();
  useEffect(() => { void loadUpdates(dispatch, liveAccount); }, [liveAccount]);
  const isRead = useCallback((updateId: string) => state.readIds.has(updateId), [state.readIds]);
  // Read state is written only once the stored state has loaded and been merged in, so an early tap cannot overwrite it.
  const loaded = state.status !== 'loading';
  const persistIds = useCallback((ids: ReadonlySet<string>) => {
    if (!loaded) return;
    if (backendConfig.isLive) { void saveReadIds([...ids].filter((id) => !state.readIds.has(id))).catch(() => undefined); return; }
    void writeStoredValue(storageKeys.updatesReadState, [...ids]);
  }, [loaded, state.readIds]);
  const markRead = useCallback((updateId: string) => {
    if (state.readIds.has(updateId)) return;
    const next = new Set([...state.readIds, updateId]);
    dispatch({ type: 'mark-read', updateId });
    persistIds(next);
  }, [persistIds, state.readIds]);
  const markAllRead = useCallback(() => {
    const next = new Set(state.updates.map((item) => item.id));
    dispatch({ type: 'mark-all-read' });
    persistIds(next);
  }, [persistIds, state.updates]);
  const resetReadState = useCallback(() => {
    const defaults = new Set(state.updates.filter((item) => item.initiallyRead).map((item) => item.id));
    dispatch({ type: 'replace-read-state', readIds: defaults });
    persistIds(defaults);
  }, [persistIds, state.updates]);
  const syncAssessmentUpdates = useCallback((updates: readonly AcademyCommunicationUpdate[]) => {
    dispatch({ type: 'sync-assessment-updates', updates });
  }, []);
  const syncTrainingUpdates = useCallback((updates: readonly AcademyCommunicationUpdate[]) => {
    dispatch({ type: 'sync-training-updates', updates });
  }, []);
  const syncOperationUpdates = useCallback((updates: readonly AcademyCommunicationUpdate[]) => {
    dispatch({ type: 'sync-operation-updates', updates });
  }, []);
  const syncAcademyRecordUpdates = useCallback((updates: readonly AcademyCommunicationUpdate[]) => {
    dispatch({ type: 'sync-academy-record-updates', updates });
  }, []);
  const retry = useCallback(() => { void loadUpdates(dispatch, liveAccount); }, [liveAccount]);
  const unreadCount = state.updates.reduce((count, update) => count + (state.readIds.has(update.id) ? 0 : 1), 0);
  const value = useMemo(() => ({ updates: state.updates, status: state.status, unreadCount, isRead, markRead, markAllRead, resetReadState, syncAssessmentUpdates, syncTrainingUpdates, syncOperationUpdates, syncAcademyRecordUpdates, retry }), [isRead, markAllRead, markRead, resetReadState, retry, state.status, state.updates, syncAcademyRecordUpdates, syncAssessmentUpdates, syncOperationUpdates, syncTrainingUpdates, unreadCount]);
  return <UpdatesContext.Provider value={value}>{children}</UpdatesContext.Provider>;
}

export function useUpdates() {
  const context = useContext(UpdatesContext);
  if (!context) throw new Error('useUpdates must be used inside UpdatesProvider');
  return context;
}
