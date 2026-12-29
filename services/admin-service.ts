import { seedAdminDirectory } from '@/data/admin';
import { AdminAnnouncementAudience, AdminAnnouncementRecord, AdminDirectory, AdminOperationsPayload } from '@/types/admin';
import { AcademyCommunicationUpdate } from '@/types/updates';
import { adminStorageKeys, clearAdminStorage, readAdminValueResult, writeAdminValue } from '@/utils/admin-storage';

export const emptyAdminOperations: AdminOperationsPayload = { payments: [], decisions: [], enrolments: [], coaches: [], announcements: [], squadOverrides: [], expenses: [], incomes: [], memberOverrides: [] };

function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null; }
function hasString(value: Record<string, unknown>, key: string) { return typeof value[key] === 'string'; }
function isStringArray(value: unknown): value is readonly string[] { return Array.isArray(value) && value.every((item) => typeof item === 'string'); }

function isPayment(value: unknown) { return isRecord(value) && hasString(value, 'feeId') && hasString(value, 'memberId') && typeof value.amount === 'number' && hasString(value, 'method') && hasString(value, 'recordedOn'); }
function isDecision(value: unknown) { return isRecord(value) && hasString(value, 'approvalId') && (value.state === 'approved' || value.state === 'declined') && hasString(value, 'decidedOn'); }
function isEnrolment(value: unknown) { return isRecord(value) && hasString(value, 'id') && hasString(value, 'name') && hasString(value, 'playerId') && hasString(value, 'squadId') && typeof value.monthlyFee === 'number'; }
function isCoach(value: unknown) { return isRecord(value) && hasString(value, 'id') && hasString(value, 'name') && hasString(value, 'roleTitle') && isStringArray(value.squadIds); }
function isAnnouncement(value: unknown) { return isRecord(value) && hasString(value, 'id') && hasString(value, 'title') && hasString(value, 'message') && isStringArray(value.categoryIds) && (value.category === undefined || typeof value.category === 'string'); }
function isSquadOverride(value: unknown) { return isRecord(value) && hasString(value, 'squadId'); }
function isExpense(value: unknown) { return isRecord(value) && hasString(value, 'id') && hasString(value, 'category') && typeof value.amount === 'number' && hasString(value, 'period') && hasString(value, 'paidTo') && hasString(value, 'method'); }
function isIncome(value: unknown) { return isRecord(value) && hasString(value, 'id') && hasString(value, 'category') && typeof value.amount === 'number' && hasString(value, 'period') && hasString(value, 'receivedFrom') && hasString(value, 'method'); }
/** Money In and Money Out arrived after the first release, so a payload saved before then is still valid. */
function isMemberOverride(value: unknown) { return isRecord(value) && hasString(value, 'memberId') && hasString(value, 'name') && hasString(value, 'squadId') && (typeof value.dateOfBirth === 'string' || typeof value.age === 'number') && isRecord(value.guardian); }
function isOptionalArrayOf(value: unknown, check: (item: unknown) => boolean) { return value === undefined || (Array.isArray(value) && value.every(check)); }

function isOperationsPayload(value: unknown): value is AdminOperationsPayload {
  return isRecord(value)
    && Array.isArray(value.payments) && value.payments.every(isPayment)
    && Array.isArray(value.decisions) && value.decisions.every(isDecision)
    && Array.isArray(value.enrolments) && value.enrolments.every(isEnrolment)
    && Array.isArray(value.coaches) && value.coaches.every(isCoach)
    && Array.isArray(value.announcements) && value.announcements.every(isAnnouncement)
    && Array.isArray(value.squadOverrides) && value.squadOverrides.every(isSquadOverride)
    && isOptionalArrayOf(value.expenses, isExpense)
    && isOptionalArrayOf(value.incomes, isIncome)
    && isOptionalArrayOf(value.memberOverrides, isMemberOverride);
}

export const adminService = {
  /** Typed local directory. The Admin module has no API layer in this MVP. */
  async loadDirectory(): Promise<AdminDirectory> {
    await new Promise((resolve) => setTimeout(resolve, 260));
    return seedAdminDirectory;
  },
  async loadOperations(): Promise<{ readonly payload: AdminOperationsPayload; readonly failed: boolean }> {
    const result = await readAdminValueResult(adminStorageKeys.adminOperations, isOperationsPayload);
    // Normalising against the empty payload fills in arrays an older save predates.
    return { payload: result.value ? { ...emptyAdminOperations, ...result.value } : emptyAdminOperations, failed: result.failed };
  },
  saveOperations(payload: AdminOperationsPayload) {
    return writeAdminValue(adminStorageKeys.adminOperations, payload);
  },
  clearOperations() {
    return clearAdminStorage();
  },
};

const audienceLabels: Readonly<Record<AdminAnnouncementAudience, string>> = {
  'all-players': 'All academy players',
  'selected-categories': 'Selected squads',
  coaches: 'Coaching staff',
};

/**
 * Turns Admin announcements into Player Updates entries.
 *
 * `coaches` announcements never reach a player. `all-players` reaches everyone,
 * and `selected-categories` reaches only players whose own category is targeted.
 */
export function adminAnnouncementUpdates(announcements: readonly AdminAnnouncementRecord[], playerCategoryIds: readonly string[], idPrefix: string): readonly AcademyCommunicationUpdate[] {
  return announcements
    .filter((announcement) => {
      if (announcement.audience === 'coaches') return false;
      if (announcement.audience === 'all-players') return true;
      return announcement.categoryIds.some((categoryId) => playerCategoryIds.includes(categoryId));
    })
    .map<AcademyCommunicationUpdate>((announcement) => ({
      id: `${idPrefix}announcement-${announcement.id}`,
      category: announcement.category ?? 'General Notice',
      priority: announcement.priority,
      title: announcement.title,
      preview: announcement.message,
      message: announcement.message,
      publishedAt: announcement.publishedAt,
      relativeTime: 'Just now',
      dateGroup: 'Today',
      senderName: announcement.publishedBy,
      senderRole: 'Academy Admin',
      audienceLabel: audienceLabels[announcement.audience],
      actionType: 'none',
      metadata: { audience: audienceLabels[announcement.audience] },
      initiallyRead: false,
    }));
}
