import { backendConfig } from '@/config/backend';
import { useProfile } from '@/contexts/profile-context';

/**
 * Live builds: the signed-in auth user, or null when signed out. Providers that load from the backend
 * reload when this changes, because what the backend returns depends on who is signed in.
 * Demo builds always return null (their data does not depend on the account).
 *
 * Kept apart from hooks/use-current-user.ts so providers high in the tree can use it without
 * importing the academy data providers.
 */
export function useLiveAccount(): string | null {
  const { session } = useProfile();
  return backendConfig.isLive ? session?.authUserId ?? null : null;
}
