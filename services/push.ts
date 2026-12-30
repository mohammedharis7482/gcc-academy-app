import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { backendConfig } from '@/config/backend';
import { getSupabase } from '@/services/supabase';

/**
 * Push notifications on phones (Phase 5, decision D11). The phone's Expo push token is stored in
 * `device_tokens` for the signed-in account; the backend's send-push function delivers to it.
 * Web and demo builds never register.
 */

export const pushSupported = backendConfig.isLive && Platform.OS !== 'web';

// Notifications that arrive while the app is open still show as a banner.
if (pushSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

/**
 * Asks for permission (once), creates the Android channel, and saves this phone's token for the
 * signed-in account. Returns the token, or null when notifications are off or unavailable.
 */
export async function registerForPush(profileId: string): Promise<string | null> {
  if (!pushSupported) return null;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('academy', { name: 'Academy updates', importance: Notifications.AndroidImportance.DEFAULT });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
  const { error } = await getSupabase().from('device_tokens').upsert({
    profile_id: profileId, expo_push_token: token, platform: Platform.OS === 'ios' ? 'ios' : 'android', updated_at: new Date().toISOString(),
  });
  if (error) throw error;
  return token;
}

/** Stops notifications to this phone for the account that is signing out. */
export async function unregisterFromPush(token: string) {
  if (!pushSupported) return;
  await getSupabase().from('device_tokens').delete().eq('expo_push_token', token);
}
