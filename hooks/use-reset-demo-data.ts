import { useCallback, useState } from 'react';

import { useAcademyOperations } from '@/contexts/academy-operations-context';
import { useAdminData } from '@/contexts/admin-data-context';
import { useAssessments } from '@/contexts/assessment-context';
import { useAttendanceDraft } from '@/contexts/attendance-context';
import { useLearning } from '@/contexts/learning-context';
import { useProfile } from '@/contexts/profile-context';
import { useTrainingPlans } from '@/contexts/training-plan-context';
import { useUpdates } from '@/contexts/updates-context';
import { clearDemoStorage } from '@/utils/app-storage';

/**
 * Restores every module to its demo starting state, on the device and in memory,
 * without signing out. The single reset used by the Player and Admin settings.
 */
export function useResetDemoData() {
  const { resetSettings } = useProfile();
  const { resetProgress } = useLearning();
  const { resetReadState } = useUpdates();
  const { resetAttendance } = useAttendanceDraft();
  const { resetAssessments } = useAssessments();
  const { resetTrainingPlans } = useTrainingPlans();
  const { resetOperations } = useAcademyOperations();
  const { resetAdminData } = useAdminData();
  const [resetting, setResetting] = useState(false);
  const resetDemo = useCallback(async () => {
    setResetting(true);
    await clearDemoStorage(true);
    resetProgress(); resetReadState(); resetSettings(); resetAttendance(); resetOperations();
    await Promise.all([resetAssessments(), resetTrainingPlans(), resetAdminData()]);
    setResetting(false);
  }, [resetAdminData, resetAssessments, resetAttendance, resetOperations, resetProgress, resetReadState, resetSettings, resetTrainingPlans]);
  return { resetDemo, resetting };
}
