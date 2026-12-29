import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppScreen } from '@/components/common/app-screen';
import { AppText } from '@/components/common/app-text';
import { SubpageHeader } from '@/components/profile/profile-shared';
import { useAcademyData } from '@/contexts/academy-data-context';
import { useAcademyOperations } from '@/contexts/academy-operations-context';
import { useAdminData } from '@/contexts/admin-data-context';
import { colors, layout, radius, spacing } from '@/design/tokens';

interface UpdateView { readonly label: string; readonly title: string; readonly body: string; readonly publishedAt: string; readonly note?: string }

/** Shows the Recent Activity item the coach opened: an Admin staff notice, the coach's own post, or the academy update. */
export default function CoachUpdateScreen() {
  const router = useRouter(); const params = useLocalSearchParams<{ updateId?: string | string[] }>();
  const updateId = Array.isArray(params.updateId) ? params.updateId[0] : params.updateId;
  const { latestUpdate } = useAcademyData(); const records = useAdminData(); const operations = useAcademyOperations();
  const notice = records.announcements.find((item) => item.id === updateId);
  const own = operations.announcements.find((item) => item.id === updateId);
  const view: UpdateView = notice
    ? { label: 'ACADEMY NOTICE', title: notice.title, body: notice.message, publishedAt: notice.publishedAt, note: `Sent by ${notice.publishedBy} to coaching staff.` }
    : own
      ? { label: 'YOUR ANNOUNCEMENT', title: own.title, body: own.message, publishedAt: 'Just now', note: `Sent to ${own.categoryIds.length} squad${own.categoryIds.length === 1 ? '' : 's'}.` }
      : { label: 'SCHEDULE UPDATE', title: latestUpdate.title, body: latestUpdate.summary, publishedAt: latestUpdate.publishedAt, note: 'Review Schedule before Saturday’s session.' };
  const back = () => { if (router.canGoBack()) router.back(); else router.replace('/(coach)/(tabs)'); };
  return <AppScreen withTabBarClearance={false}><SubpageHeader title="Academy Update" subtitle={view.publishedAt} onBack={back} /><View style={styles.card}><AppText variant="caption" weight="extraBold" color={colors.brand.blue}>{view.label}</AppText><AppText variant="title" weight="extraBold">{view.title}</AppText><AppText color={colors.neutral.textSecondary}>{view.body}</AppText>{view.note ? <View style={styles.note}><AppText variant="bodySmall" weight="semibold">{view.note}</AppText></View> : null}</View></AppScreen>;
}
const styles = StyleSheet.create({ card: { padding: layout.largeCardPadding, borderWidth: 1, borderColor: colors.neutral.border, borderRadius: radius.standard, backgroundColor: colors.neutral.surface, gap: spacing.sm }, note: { marginTop: spacing.xs, padding: spacing.sm, borderRadius: radius.medium, backgroundColor: colors.brand.blueSoft } });
