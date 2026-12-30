import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppScreen } from '@/components/common/app-screen';
import { ProfileMenuItem, ProfileSection, SubpageHeader, SurfaceCard } from '@/components/profile/profile-shared';
import { ContentState } from '@/components/states/content-state';
import { InlineInfoBanner } from '@/components/states/inline-info-banner';
import { backendConfig } from '@/config/backend';
import { useLearning } from '@/contexts/learning-context';
import { getSessionTopic } from '@/data/learning';
import { adminLayout } from '@/design/tokens/admin';
import { useSingleNavigation } from '@/hooks/use-single-navigation';

/** The Academy Session library: every published video, and the way in to upload a new one (decision D9). */
export default function VideoLibraryScreen() {
  const router = useRouter(); const navigateOnce = useSingleNavigation(); const learning = useLearning();
  const back = () => { if (router.canGoBack()) router.back(); else router.replace('/(admin)/(tabs)/settings'); };
  return <AppScreen>
    <SubpageHeader title="Academy Sessions" subtitle={`${learning.lessons.length} videos in the library`} onBack={back}
      actionLabel={backendConfig.isLive ? 'Upload' : undefined} actionAccessibilityLabel="Upload an Academy Session video"
      onAction={backendConfig.isLive ? () => navigateOnce(() => router.push('/(admin)/videos/new')) : undefined} />
    <View style={styles.sections}>
      {!backendConfig.isLive ? <InlineInfoBanner tone="info" title="Uploads need the academy server" message="This demo build shows the built-in library. Uploading videos works in connected builds." /> : null}
      {learning.loadState === 'error' ? <ContentState type="error" title="Library unavailable" message="The Academy Session library could not be loaded." onRetry={learning.retry} />
        : learning.lessons.length ? <ProfileSection title="Library"><SurfaceCard>{learning.lessons.map((lesson) => <ProfileMenuItem key={lesson.id} testID={`admin-video-${lesson.id}`} icon={lesson.videoPath ? 'play-circle-outline' : 'image-outline'} label={lesson.title} supportingText={`${getSessionTopic(lesson)} · ${lesson.durationMinutes} min · ${lesson.suitableCategories.join(', ')}`} trailingText={lesson.videoPath ? 'Video' : 'Preview'} />)}</SurfaceCard></ProfileSection>
        : <ContentState type="empty" icon="play-box-multiple-outline" title="No Academy Sessions yet" message="Upload the first video so coaches can assign it." />}
    </View>
  </AppScreen>;
}

const styles = StyleSheet.create({ sections: { gap: adminLayout.sectionGap } });
