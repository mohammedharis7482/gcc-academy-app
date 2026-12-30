import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/animated-pressable';
import { AppText } from '@/components/common/app-text';
import { colors, layout, radius, spacing } from '@/design/tokens';
import { videoUrl } from '@/services/live-learning';
import { LearningLesson } from '@/types/learning';

/**
 * Plays an uploaded Academy Session (live builds). The file is streamed through a short-lived
 * signed link. Starting playback marks the Session in progress; reaching the end marks it complete.
 */
export function LessonVideoPlayer({ lesson, onBack, onStarted, onFinished }: { lesson: LearningLesson; onBack: () => void; onStarted: () => void; onFinished: () => void }) {
  const [error, setError] = useState(false);
  const startedRef = useRef(false);
  const player = useVideoPlayer(null, (created) => { created.timeUpdateEventInterval = 0; });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const { status } = useEvent(player, 'statusChange', { status: player.status });

  useEffect(() => {
    if (!lesson.videoPath) return;
    let active = true;
    setError(false);
    void videoUrl(lesson.videoPath).then((uri) => { if (active) player.replace({ uri }); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [lesson.videoPath, player]);

  useEffect(() => {
    if (isPlaying && !startedRef.current) { startedRef.current = true; onStarted(); }
  }, [isPlaying, onStarted]);

  useEffect(() => {
    const subscription = player.addListener('playToEnd', onFinished);
    return () => subscription.remove();
  }, [onFinished, player]);

  return <View style={styles.hero}>
    <VideoView player={player} style={styles.video} nativeControls contentFit="contain" accessibilityLabel={`${lesson.title} video`} />
    {status === 'loading' && !error ? <View style={styles.center} pointerEvents="none"><ActivityIndicator color={colors.neutral.white} /></View> : null}
    {error || status === 'error' ? <View style={styles.center}><MaterialCommunityIcons name="wifi-off" size={28} color={colors.neutral.white} /><AppText variant="bodySmall" weight="bold" color={colors.neutral.white}>The video could not be loaded. Check your connection.</AppText></View> : null}
    <AnimatedPressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Go back" style={styles.back}><MaterialCommunityIcons name="arrow-left" size={22} color={colors.neutral.white} /></AnimatedPressable>
  </View>;
}

const styles = StyleSheet.create({
  hero: { aspectRatio: 16 / 9, borderRadius: radius.hero, overflow: 'hidden', backgroundColor: colors.brand.navy },
  video: { ...StyleSheet.absoluteFillObject },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, padding: spacing.md },
  back: { position: 'absolute', top: spacing.sm, left: spacing.sm, width: layout.minTouchTarget, height: layout.minTouchTarget, borderRadius: radius.pill, backgroundColor: colors.mediaControl, alignItems: 'center', justifyContent: 'center' },
});
