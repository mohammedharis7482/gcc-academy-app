import { createContext, ReactNode, useCallback, useContext, useMemo } from 'react';

import { useAdminData } from '@/contexts/admin-data-context';
import { sharedAcademyData } from '@/data/academy';
import { buildRoster, buildSquadSummaries } from '@/services/roster-service';
import { AcademyPlayer, AgeCategory, SharedAcademyData } from '@/types/academy';

type RosterStatus = 'loading' | 'ready' | 'error';
interface AcademyDataContextValue extends SharedAcademyData {
  readonly rosterStatus: RosterStatus;
  retryRoster: () => void;
  /** Finds a player on the live roster by internal ID or academy player ID. */
  getPlayer: (id: string) => AcademyPlayer | undefined;
  getSquadPlayers: (squadId: string) => readonly AcademyPlayer[];
  getCategoryPlayers: (category: AgeCategory) => readonly AcademyPlayer[];
}
const AcademyDataContext = createContext<AcademyDataContextValue | undefined>(undefined);

/**
 * The academy as Coach and Player see it. Players and squads are derived from the
 * academy records in `AdminDataProvider`, so an enrolment, squad transfer or edit
 * made by the Admin reaches every role.
 */
export function AcademyDataProvider({ children }: { readonly children: ReactNode }) {
  const records = useAdminData();
  const players = useMemo(() => buildRoster(records.members), [records.members]);
  const squads = useMemo(() => buildSquadSummaries(records.squads, players), [players, records.squads]);
  const getPlayer = useCallback((id: string) => players.find((player) => player.id === id || player.playerId === id), [players]);
  const getSquadPlayers = useCallback((squadId: string) => players.filter((player) => player.squadId === squadId), [players]);
  const getCategoryPlayers = useCallback((category: AgeCategory) => players.filter((player) => player.category === category), [players]);
  const value = useMemo(() => ({
    ...sharedAcademyData, players, squads, rosterStatus: records.status, retryRoster: records.retry, getPlayer, getSquadPlayers, getCategoryPlayers,
  }), [getCategoryPlayers, getPlayer, getSquadPlayers, players, records.retry, records.status, squads]);
  return <AcademyDataContext.Provider value={value}>{children}</AcademyDataContext.Provider>;
}

export function useAcademyData() {
  const value = useContext(AcademyDataContext);
  if (!value) throw new Error('useAcademyData must be used inside AcademyDataProvider');
  return value;
}
