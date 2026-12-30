import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { AdminChoiceChips, AdminField } from '@/components/admin/admin-form';
import { AppBottomSheet } from '@/components/common/app-bottom-sheet';
import { AppButton } from '@/components/common/app-button';
import { AppScreen } from '@/components/common/app-screen';
import { AppSelectRow } from '@/components/common/app-select-row';
import { AppTextInput } from '@/components/common/app-text-input';
import { SubpageHeader } from '@/components/profile/profile-shared';
import { InlineInfoBanner } from '@/components/states/inline-info-banner';
import { useToast } from '@/components/states/success-toast';
import { useAdminData } from '@/contexts/admin-data-context';
import { useLearning } from '@/contexts/learning-context';
import { adminLayout } from '@/design/tokens/admin';
import { liveErrorMessage } from '@/services/live-academy-records';
import { uploadVideo } from '@/services/live-learning';
import { AgeCategory } from '@/types/academy';
import { LessonCategory } from '@/types/learning';

const categories: readonly LessonCategory[] = ['Technical', 'Tactical', 'Fitness', 'Recovery', 'Nutrition', 'Coach Talks'];
const ageGroups: readonly AgeCategory[] = ['U10', 'U13', 'U15'];
/** Decision D10: up to 200 MB per video. */
const maxBytes = 200 * 1024 * 1024;

interface PickedFile { readonly uri: string; readonly name: string; readonly mimeType: string; readonly size: number }

/** Upload an Academy Session video to the library (decisions D9, D10). */
export default function UploadVideoScreen() {
  const router = useRouter(); const admin = useAdminData(); const learning = useLearning(); const { showSuccess } = useToast();
  const savingRef = useRef(false);
  const [title, setTitle] = useState(''); const [description, setDescription] = useState(''); const [objective, setObjective] = useState('');
  const [category, setCategory] = useState<LessonCategory>('Technical'); const [ages, setAges] = useState<readonly AgeCategory[]>(['U13']);
  const [presenterId, setPresenterId] = useState<string | null>(null); const [minutes, setMinutes] = useState('');
  const [file, setFile] = useState<PickedFile | null>(null); const [sheet, setSheet] = useState<'ages' | 'presenter' | null>(null);
  const [error, setError] = useState<string>(); const [saving, setSaving] = useState(false);
  const back = () => { if (router.canGoBack()) router.back(); else router.replace('/(admin)/videos'); };
  const presenter = admin.coaches.find((coach) => coach.id === presenterId);

  const pickFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'video/*', copyToCacheDirectory: true, multiple: false });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if ((asset.size ?? 0) > maxBytes) { setError('Choose a video of 200 MB or less.'); return; }
    setFile({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? 'video/mp4', size: asset.size ?? 0 });
    setError(undefined);
  };

  const save = async () => {
    if (savingRef.current) return;
    if (!title.trim()) { setError('Enter a title for this Session.'); return; }
    const duration = Number(minutes);
    if (!Number.isFinite(duration) || duration <= 0 || duration > 60) { setError('Enter the video length in minutes (1 to 60).'); return; }
    if (!ages.length) { setError('Choose at least one age group.'); return; }
    if (!file) { setError('Choose the video file to upload.'); return; }
    savingRef.current = true; setSaving(true); setError(undefined);
    try {
      await uploadVideo(admin.directory.profile.id, { title, description, category, suitableCategories: ages, presenterCoachId: presenterId, durationMinutes: duration, learningObjective: objective, file });
      learning.retry();
      showSuccess('Session uploaded', `${title.trim()} is now in the library for coaches to assign.`);
      back();
    } catch (uploadError) {
      setError(liveErrorMessage(uploadError, 'The video could not be uploaded. Check your connection and try again.'));
    } finally { savingRef.current = false; setSaving(false); }
  };

  return <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <AppScreen keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.content}>
      <SubpageHeader title="Upload Session" subtitle="Add a video to the Academy Session library" onBack={back} backDisabled={saving} />
      <View style={styles.form}>
        {error ? <InlineInfoBanner tone="error" title="Check the upload" message={error} actionLabel="Dismiss" onAction={() => setError(undefined)} /> : null}
        <AdminField title="Video file" supporting="MP4, MOV or WebM, up to 200 MB">
          <AppButton testID="admin-video-pick" label={file ? `${file.name} · ${(file.size / (1024 * 1024)).toFixed(1)} MB` : 'Choose video'} variant="secondary" onPress={() => { void pickFile(); }} disabled={saving} accessibilityLabel="Choose the video file" />
        </AdminField>
        <AdminField title="Title"><AppTextInput testID="admin-video-title" value={title} onChangeText={(value) => { setTitle(value.slice(0, 80)); setError(undefined); }} maxLength={80} placeholder="e.g. Receiving on the half-turn" accessibilityLabel="Session title" /></AdminField>
        <AdminField title="Category"><AdminChoiceChips values={categories} selected={category} onSelect={setCategory} label="Session category" disabled={saving} /></AdminField>
        <AppSelectRow label="Suitable for" value={ages.join(', ') || 'Choose age groups'} icon="account-group-outline" disabled={saving} onPress={() => setSheet('ages')} />
        <AppSelectRow label="Presented by" value={presenter?.name ?? 'Academy'} icon="whistle-outline" disabled={saving} onPress={() => setSheet('presenter')} />
        <AdminField title="Length" supporting="Minutes"><AppTextInput testID="admin-video-minutes" value={minutes} onChangeText={(value) => { setMinutes(value.replace(/\D/g, '').slice(0, 2)); setError(undefined); }} keyboardType="number-pad" maxLength={2} placeholder="8" accessibilityLabel="Video length in minutes" /></AdminField>
        <AdminField title="What players will learn" supporting="Optional"><AppTextInput testID="admin-video-objective" value={objective} onChangeText={(value) => setObjective(value.slice(0, 160))} maxLength={160} multiline placeholder="One sentence about the skill" accessibilityLabel="Learning objective" /></AdminField>
        <AdminField title="Description" supporting="Optional"><AppTextInput testID="admin-video-description" value={description} onChangeText={(value) => setDescription(value.slice(0, 300))} maxLength={300} multiline placeholder="What the video shows" accessibilityLabel="Session description" /></AdminField>
        <AppButton testID="admin-video-save" label={saving ? 'Uploading…' : 'Upload Session'} onPress={() => { void save(); }} loading={saving} disabled={saving} />
      </View>
    </AppScreen>
    <AppBottomSheet visible={sheet === 'ages'} multiple title="Suitable for" description="Which squads can watch this Session?" options={ageGroups.map((age) => ({ id: age, label: age, icon: 'account-group-outline' as const }))} selectedIds={ages} onClose={() => setSheet(null)} onSelect={(id) => setAges((current) => current.includes(id as AgeCategory) ? current.filter((item) => item !== id) : [...current, id as AgeCategory])} />
    <AppBottomSheet visible={sheet === 'presenter'} title="Presented by" description="The coach in the video" options={[{ id: 'academy', label: 'Academy', icon: 'shield-star-outline' as const }, ...admin.coaches.map((coach) => ({ id: coach.id, label: coach.name, supportingText: coach.roleTitle, icon: 'whistle-outline' as const }))]} selectedIds={[presenterId ?? 'academy']} onClose={() => setSheet(null)} onSelect={(id) => { setPresenterId(id === 'academy' ? null : id); setSheet(null); }} />
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({ flex: { flex: 1 }, content: { paddingBottom: 32 }, form: { gap: adminLayout.sectionGap } });
