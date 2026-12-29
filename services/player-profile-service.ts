import { adminDemoConfig } from '@/config/admin';
import { playerPhotos } from '@/data/profile';
import { AdminCoach, AdminFeeRecord, AdminMember, AdminSquad, EnrolmentStatus } from '@/types/admin';
import { FeeReminder } from '@/types/player';
import { FeeRecord, MembershipStatus, PlayerProfile } from '@/types/profile';
import { AcademyCommunicationUpdate } from '@/types/updates';
import { formatCurrency } from '@/utils/format';

/**
 * The Player/Parent view of an academy member. Everything here is read from the
 * academy records the Admin manages, so a payment, guardian correction or squad
 * transfer recorded by the Admin is what the parent sees.
 */

function toMembershipStatus(enrolment: EnrolmentStatus): MembershipStatus {
  if (enrolment === 'paused') return 'paused';
  if (enrolment === 'left') return 'inactive';
  return 'active';
}

/** Shows the country code, first two digits and last two digits, e.g. +91 98XXXXXX12. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 6) return phone;
  const local = digits.startsWith('91') && digits.length > 10 ? digits.slice(2) : digits;
  return `+91 ${local.slice(0, 2)}${'X'.repeat(Math.max(0, local.length - 4))}${local.slice(-2)}`;
}

function yearOf(dateLabel: string): number {
  const match = dateLabel.match(/\b(19|20)\d{2}\b/);
  return match ? Number(match[0]) : new Date(`${adminDemoConfig.billing.currentPeriod} 1`).getFullYear();
}

function toFeeRecord(record: AdminFeeRecord): FeeRecord {
  return {
    id: record.id,
    period: record.period,
    amount: record.amount,
    status: record.status,
    dueDate: record.dueDate,
    ...(record.status === 'paid' ? { paidDate: record.paidOn, receiptNumber: record.reference } : {}),
  };
}

interface ProfileSources {
  readonly member: AdminMember;
  readonly squad: AdminSquad | undefined;
  readonly coaches: readonly AdminCoach[];
  readonly fees: readonly AdminFeeRecord[];
}

export function buildPlayerProfile({ member, squad, coaches, fees }: ProfileSources): PlayerProfile {
  const coachName = (id: string) => coaches.find((coach) => coach.id === id)?.name;
  const current = fees.find((fee) => fee.period === adminDemoConfig.billing.currentPeriod);
  const history = fees.filter((fee) => fee.period !== adminDemoConfig.billing.currentPeriod);
  return {
    identity: {
      name: member.name,
      category: member.squadName,
      jerseyNumber: member.jerseyNumber,
      playerId: member.playerId,
      joinedYear: yearOf(member.enrolledOn),
      photo: playerPhotos[member.id] ?? null,
    },
    academy: {
      category: member.squadName,
      batch: squad?.batch ?? 'Not assigned',
      headCoach: squad ? coachName(squad.headCoachId) ?? 'Not assigned' : 'Not assigned',
      assistantCoaches: squad ? squad.assistantCoachIds.flatMap((id) => { const name = coachName(id); return name ? [name] : []; }) : [],
      trainingGround: squad?.ground ?? 'Not assigned',
      trainingDays: squad?.trainingDays ?? [],
      joiningDate: member.enrolledOn,
    },
    membership: {
      status: toMembershipStatus(member.enrolment),
      plan: member.plan,
      membershipId: member.playerId,
      currentPeriod: adminDemoConfig.billing.currentPeriod,
      renewalDate: adminDemoConfig.billing.renewalDate,
    },
    guardian: {
      name: member.guardian.name,
      relationship: member.guardian.relationship,
      primaryPhone: maskPhone(member.guardian.phone),
      emergencyPhone: 'Not recorded',
    },
    // The Payments screen treats the current fee as an outstanding balance, so a paid
    // current fee moves to the top of the history and the card shows nothing pending.
    currentFee: current && current.status !== 'paid' ? toFeeRecord(current) : null,
    feeHistory: [...(current?.status === 'paid' ? [current] : []), ...history].map(toFeeRecord),
  };
}

function monthOf(period: string) { return period.split(' ')[0]; }
function shortDate(dateLabel: string) { return dateLabel.replace(/\s\d{4}$/, ''); }

/** The Home payment card. Hidden once the current fee is paid. */
export function buildFeeReminder(fee: FeeRecord | null): FeeReminder | null {
  if (!fee || fee.status === 'paid') return null;
  return {
    id: fee.id,
    title: `${monthOf(fee.period)} academy payment ${fee.status === 'overdue' ? 'overdue' : 'pending'}`,
    amount: fee.amount,
    dueDate: shortDate(fee.dueDate ?? ''),
    status: fee.status,
  };
}

/**
 * Payment entries for the player's Updates feed, generated from the fee records
 * so they always match the fee status: a reminder while the current fee is due,
 * and a confirmation once the Admin records the payment.
 */
export function feeUpdates(profile: PlayerProfile, idPrefix: string): readonly AcademyCommunicationUpdate[] {
  const updates: AcademyCommunicationUpdate[] = [];
  const name = profile.identity.name;
  const current = profile.currentFee;
  if (current && current.status !== 'paid') {
    const overdue = current.status === 'overdue';
    updates.push({
      id: `${idPrefix}fee-due-${current.id}`, category: 'Payment Reminder', priority: 'important',
      title: `${monthOf(current.period)} Academy Payment ${overdue ? 'Overdue' : 'Pending'}`,
      preview: `${formatCurrency(current.amount)} ${overdue ? 'was due' : 'is due'} by ${shortDate(current.dueDate ?? '')}.`,
      message: `The ${monthOf(current.period)} academy payment for ${name} is ${overdue ? 'overdue' : 'pending'}. Please complete it at the academy office. This is a routine reminder and does not affect current training access.`,
      publishedAt: adminDemoConfig.recordDateLabel, relativeTime: 'Today', dateGroup: 'Today',
      senderName: 'GCC Accounts', senderRole: 'Academy Accounts', audienceLabel: name, actionType: 'fee-details', actionLabel: 'View payment details',
      metadata: { amount: formatCurrency(current.amount), dueDate: current.dueDate ?? '', audience: name }, initiallyRead: false,
    });
  }
  const paid = profile.feeHistory.find((fee) => fee.status === 'paid');
  if (paid) {
    const isCurrent = paid.period === adminDemoConfig.billing.currentPeriod;
    updates.push({
      id: `${idPrefix}fee-paid-${paid.id}`, category: 'General Notice', priority: 'normal',
      title: `${monthOf(paid.period)} Payment Recorded`,
      preview: `Your ${monthOf(paid.period)} academy payment has been confirmed.`,
      message: `The ${monthOf(paid.period)} academy payment of ${formatCurrency(paid.amount)} has been received and recorded${paid.receiptNumber ? ` (reference ${paid.receiptNumber})` : ''}. No further action is required.`,
      publishedAt: paid.paidDate ?? adminDemoConfig.recordDateLabel, relativeTime: isCurrent ? 'Today' : shortDate(paid.paidDate ?? ''), dateGroup: isCurrent ? 'Today' : 'Earlier',
      senderName: 'GCC Accounts', senderRole: 'Academy Accounts', audienceLabel: name, actionType: 'fee-details', actionLabel: 'View payment details',
      metadata: { amount: formatCurrency(paid.amount), date: paid.paidDate ?? '', audience: name }, initiallyRead: !isCurrent,
    });
  }
  return updates;
}
