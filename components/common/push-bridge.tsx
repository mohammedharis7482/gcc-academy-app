import * as Notifications from 'expo-notifications';
import { Href, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useProfile } from '@/contexts/profile-context';
import { pushSupported, registerForPush, unregisterFromPush } from '@/services/push';

/**
 * Connects push notifications to the session: registers this phone after a live sign-in, removes it
 * on sign-out, and opens the screen a notification points to when it is tapped. Renders nothing.
 */
export function PushBridge() {
  const { session } = useProfile();
  const router = useRouter();
  const tokenRef = useRef<string | null>(null);
  const account = session?.authUserId ?? null;

  useEffect(() => {
    if (!pushSupported) return;
    if (!account) {
      const token = tokenRef.current; tokenRef.current = null;
      if (token) void unregisterFromPush(token).catch(() => undefined);
      return;
    }
    void registerForPush(account).then((token) => { tokenRef.current = token; }).catch(() => undefined);
  }, [account]);

  useEffect(() => {
    if (!pushSupported || !account) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const route = response?.notification.request.content.data?.route;
      if (typeof route === 'string' && route.startsWith('/')) router.push(route as Href);
    };
    // A notification tapped while the app was closed opens it; later taps arrive as events.
    void Notifications.getLastNotificationResponseAsync().then(open).catch(() => undefined);
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [account, router]);

  return null;
}
