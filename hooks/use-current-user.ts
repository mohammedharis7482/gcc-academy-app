import { useMemo } from 'react';

import { backendConfig } from '@/config/backend';
import { useAcademyData } from '@/contexts/academy-data-context';
import { useAdminData } from '@/contexts/admin-data-context';
import { useProfile } from '@/contexts/profile-context';
import { AcademyPlayer, SquadSummary } from '@/types/academy';
import { AdminCoach } from '@/types/admin';
import { PlayerProfile } from '@/types/profile';

/**
 * The signed-in player, resolved from the session against the live roster.
 * Screens use this instead of a fixed player ID, so a squad transfer or a second
 * player account shows the right records. `player` is undefined while the roster
 * loads, or when the member has left the academy.
 */
export function useCurrentPlayer(): { readonly player: AcademyPlayer | undefined; readonly squad: SquadSummary | undefined; readonly headCoach: AdminCoach | undefined } {
  const { session } = useProfile();
  const { getPlayer, squads } = useAcademyData();
  const { getCoach } = useAdminData();
  return useMemo(() => {
    const player = session?.role === 'player' ? getPlayer(session.profileId ?? session.userId) : undefined;
    const squad = player ? squads.find((item) => item.id === player.squadId) : undefined;
    return { player, squad, headCoach: squad ? getCoach(squad.headCoachId) : undefined };
  }, [getCoach, getPlayer, session, squads]);
}

/** The signed-in player's profile, membership and fees, read from the academy records. */
export function useCurrentPlayerProfile(): { readonly profile: PlayerProfile | null; readonly status: 'loading' | 'ready' | 'error'; retry: () => void } {
  const { session } = useProfile();
  const { getPlayerProfile, status, retry } = useAdminData();
  const profile = useMemo(() => session?.role === 'player' ? getPlayerProfile(session.profileId ?? session.userId) ?? null : null, [getPlayerProfile, session]);
  return { profile, status, retry };
}

interface CurrentCoach {
  readonly coach: AdminCoach | undefined;
  /** Every squad this coach leads or assists, head-coach squads first. */
  readonly squads: readonly SquadSummary[];
  readonly squadIds: readonly string[];
  /** The squad the coach leads, or the first one they assist. */
  readonly primarySquad: SquadSummary | undefined;
}

/** The signed-in coach and the squads assigned to them in the academy records. */
export function useCurrentCoach(): CurrentCoach {
  const { session } = useProfile();
  const { getCoach } = useAdminData();
  const { squads } = useAcademyData();
  return useMemo(() => {
    const coach = session?.role === 'coach' && session.profileId ? getCoach(session.profileId) : undefined;
    if (!coach) return { coach: undefined, squads: [], squadIds: [], primarySquad: undefined };
    const assigned = squads
      .filter((squad) => squad.headCoachId === coach.id || squad.assistantCoachIds.includes(coach.id) || coach.squadIds.includes(squad.id))
      .sort((a, b) => Number(b.headCoachId === coach.id) - Number(a.headCoachId === coach.id));
    return { coach, squads: assigned, squadIds: assigned.map((squad) => squad.id), primarySquad: assigned[0] };
  }, [getCoach, session, squads]);
}

/**
 * Live builds: the signed-in auth user, or null when signed out. Providers that load from the backend
 * reload when this changes, because what the backend returns depends on who is signed in.
 * Demo builds always return null (their data does not depend on the account).
 */
export function useLiveAccount(): string | null {
  const { session } = useProfile();
  return backendConfig.isLive ? session?.authUserId ?? null : null;
}
