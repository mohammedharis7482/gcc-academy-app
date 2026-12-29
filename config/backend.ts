/**
 * Which data source the app runs on, fixed at build time from EXPO_PUBLIC_* variables.
 *
 * - `demo` (default): typed local data saved on the device, demo sign-in. No network calls.
 * - `live`: Supabase sign-in and data (`services/supabase.ts`).
 *
 * The publishable key is designed to ship in the app; access is enforced by the database's
 * row level security, never by keeping this key secret.
 */
export type DataMode = 'demo' | 'live';

const dataMode: DataMode = process.env.EXPO_PUBLIC_DATA_MODE === 'live' ? 'live' : 'demo';

export const backendConfig = {
  dataMode,
  isLive: dataMode === 'live',
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseKey: process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '',
} as const;

/** True when live mode has what it needs to reach the backend. */
export function isBackendConfigured() {
  return backendConfig.supabaseUrl.startsWith('http') && backendConfig.supabaseKey.length > 20;
}
