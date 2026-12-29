import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { backendConfig, isBackendConfigured } from '@/config/backend';
import { Database } from '@/types/database';

let client: SupabaseClient<Database> | null = null;

/**
 * The Supabase client, created on first use in live mode only. Demo builds never call this,
 * so they make no network requests. The auth session is stored with AsyncStorage and its token
 * refreshes automatically while the app is in the foreground.
 */
export function getSupabase(): SupabaseClient<Database> {
  if (!backendConfig.isLive) throw new Error('The backend is only used in live mode.');
  if (!isBackendConfigured()) throw new Error('The backend URL and key are not configured for this build.');
  if (client) return client;
  const created = createClient<Database>(backendConfig.supabaseUrl, backendConfig.supabaseKey, {
    auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  });
  // Native apps pause token refresh in the background and resume it on return.
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active') void created.auth.startAutoRefresh();
      else void created.auth.stopAutoRefresh();
    });
  }
  client = created;
  return created;
}
