import { ImageSource } from 'expo-image';

import { NotificationPreferences } from '@/types/profile';

/** Player photos supplied by the academy, keyed by member ID. */
export const playerPhotos: Readonly<Record<string, ImageSource>> = {
  'player-ayaan': require('@/assets/images/home/training-hero.png'),
};

export const defaultNotificationPreferences: NotificationPreferences = {
  trainingUpdates: true,
  progressFeedback: true,
  feeReminders: true,
  learningRecommendations: true,
  academyAnnouncements: true,
};
