import { billingCalendar, dateLabel, periodLabel, periodValue } from '@/config/billing';
import { getSupabase } from '@/services/supabase';
import {
  AdminActivityEntry, AdminAnnouncementAudience, AdminAnnouncementInput, AdminApproval, AdminCoach, AdminCoachInput, AdminDirectory,
  AdminEnrolmentInput, AdminExpense, AdminExpenseInput, AdminFeeRecord, AdminIncome, AdminIncomeInput, AdminMember, AdminMemberEditInput,
  AdminSalaryPaymentInput, AdminSquad, AdminSquadOverride, ApprovalState, PaymentMethod,
} from '@/types/admin';
import { ageFromDateOfBirth } from '@/utils/date-of-birth';
import { formatCurrency } from '@/utils/format';

/**
 * Live academy records: loads what the signed-in user may see (row level security decides) and
 * converts it to the Admin types every screen already uses, so screens do not change between demo
 * and live builds. Writes call the backend (docs/API_CONTRACT.md) and the caller reloads.
 *
 * The office sees everything. Coaches and parents receive less: coach names without salaries,
 * no guardians or fees for coaches, and only their own children for parents.
 */

export const emptyDirectory: AdminDirectory = {
  profile: { id: '', name: '', shortName: '', registrationId: '', establishedYear: 0, address: '', phone: '', email: '', grounds: [] },
  members: [], coaches: [], squads: [], feeRecords: [], expenses: [], incomes: [], approvals: [], activity: [],
};

export interface LiveRecords {
  readonly directory: AdminDirectory;
  readonly announcements: readonly import('@/types/admin').AdminAnnouncementRecord[];
}

function mask(phone: string | null): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  const local = digits.length > 10 ? digits.slice(-10) : digits;
  return local.length === 10 ? `+91 ${local.slice(0, 2)}XXXXXX${local.slice(-2)}` : phone ?? '';
}

/** Turns a backend error into a sentence for the screen. Our database functions raise plain-English messages. */
export function liveErrorMessage(error: unknown, fallback: string): string {
  const message = typeof error === 'object' && error !== null && 'message' in error ? String((error as { message: unknown }).message) : '';
  if (/fetch|network|timeout/i.test(message)) return 'The academy server could not be reached. Check your connection and try again.';
  if (/duplicate key|unique/i.test(message)) return 'This has already been recorded.';
  if (/row-level security|permission denied/i.test(message)) return 'Your account is not allowed to make this change.';
  return message && message.length < 160 && !/[{}]|SQLSTATE|violates/i.test(message) ? message : fallback;
}

function check<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) throw result.error;
  return (result.data ?? []) as T;
}

/** For single-row writes: the saved row, or an error if none came back. */
function one<T>(result: { data: T | null; error: unknown }): NonNullable<T> {
  if (result.error) throw result.error;
  if (!result.data) throw new Error('The change could not be saved.');
  return result.data as NonNullable<T>;
}

export async function loadLiveRecords(): Promise<LiveRecords> {
  const db = getSupabase();
  const monthStart = periodValue(billingCalendar.currentPeriod);
  const [academies, grounds, coachRows, directoryRows, squads, squadCoaches, players, guardians, links, fees, attendance, expenses, incomes, approvals, announcements, announcementSquads, staff, audit, sessions] = await Promise.all([
    db.from('academies').select('*').limit(1),
    db.from('grounds').select('id, name'),
    db.from('coaches').select('*').is('archived_at', null),
    db.from('coach_directory_v').select('*'),
    db.from('squads').select('*').order('age_category'),
    db.from('squad_coaches').select('*'),
    db.from('players').select('*').order('player_code'),
    db.from('guardians').select('*'),
    db.from('player_guardians').select('*').eq('is_primary', true),
    db.from('fee_status_v').select('*'),
    db.from('player_attendance_v').select('player_id, percentage'),
    db.from('expenses').select('*').order('paid_on', { ascending: false }),
    db.from('income').select('*').order('received_on', { ascending: false }),
    db.from('approvals').select('*').order('requested_on', { ascending: false }),
    db.from('announcements').select('*').order('published_at', { ascending: false }),
    db.from('announcement_squads').select('*'),
    db.from('profiles').select('id, role, display_name'),
    db.from('audit_log').select('id, actor_id, table_name, action, after, at').not('actor_id', 'is', null).order('at', { ascending: false }).limit(30),
    db.from('training_sessions').select('coach_id, session_date').gte('session_date', monthStart),
  ]);

  const academy = check(academies)[0];
  const groundName = new Map(check(grounds).map((ground) => [ground.id, ground.name]));
  const staffName = new Map(check(staff).map((person) => [person.id, person]));
  const fullCoaches = new Map(check(coachRows).map((coach) => [coach.id, coach]));
  const sessionCount = new Map<string, number>();
  check(sessions).forEach((session) => sessionCount.set(session.coach_id, (sessionCount.get(session.coach_id) ?? 0) + 1));

  const squadRows = check(squads);
  const assistants = check(squadCoaches);
  const squadList: AdminSquad[] = squadRows.map((squad) => ({
    id: squad.id, name: squad.name, ageCategory: squad.age_category, batch: squad.batch, trainingDays: squad.training_days,
    ground: squad.ground_id ? groundName.get(squad.ground_id) ?? '' : '', headCoachId: squad.head_coach_id ?? '',
    assistantCoachIds: assistants.filter((row) => row.squad_id === squad.id).map((row) => row.coach_id),
    capacity: squad.capacity, monthlyFee: squad.monthly_fee, status: squad.status,
  }));
  const squadById = new Map(squadList.map((squad) => [squad.id, squad]));

  // Everyone gets coach names and squads; only the office (and a coach's own row) has the full record.
  const coachList: AdminCoach[] = check(directoryRows).flatMap((entry) => {
    if (!entry.id || !entry.name) return [];
    const full = fullCoaches.get(entry.id);
    const squadIds = squadList.filter((squad) => squad.headCoachId === entry.id || squad.assistantCoachIds.includes(entry.id!)).map((squad) => squad.id);
    return [{
      id: entry.id, name: entry.name, roleTitle: entry.role_title ?? '', engagement: full?.engagement ?? 'Full-time',
      availability: entry.availability ?? 'available', squadIds, phoneMasked: mask(full?.phone ?? null), email: full?.email ?? '',
      certification: full?.certification ?? '', joinedOn: full ? dateLabel(full.joined_on) : '', sessionsThisMonth: sessionCount.get(entry.id) ?? 0,
      monthlySalary: full?.monthly_salary ?? 0, source: 'seed' as const,
    }];
  });
  const coachName = new Map(coachList.map((coach) => [coach.id, coach.name]));

  const feeRecords: AdminFeeRecord[] = check(fees).flatMap((fee) => fee.fee_id && fee.player_id && fee.squad_id && fee.period ? [{
    id: fee.fee_id, memberId: fee.player_id, memberName: fee.full_name ?? '', playerId: fee.player_code ?? '', squadId: fee.squad_id,
    squadName: fee.squad_name ?? '', period: periodLabel(fee.period), amount: fee.amount_due ?? 0,
    status: (fee.status ?? 'pending') as AdminFeeRecord['status'], dueDate: fee.due_date ? dateLabel(fee.due_date) : '',
    ...(fee.status === 'paid' ? { paidOn: fee.paid_on ? dateLabel(fee.paid_on) : undefined, method: (fee.method ?? undefined) as PaymentMethod | undefined, reference: fee.reference ?? fee.receipt_number ?? undefined } : {}),
  }] : []);

  const guardianById = new Map(check(guardians).map((guardian) => [guardian.id, guardian]));
  const guardianOf = new Map(check(links).map((link) => [link.player_id, guardianById.get(link.guardian_id)]));
  const attendanceOf = new Map(check(attendance).map((row) => [row.player_id, row.percentage]));
  const members: AdminMember[] = check(players).map((player) => {
    const squad = squadById.get(player.squad_id);
    const current = feeRecords.find((fee) => fee.memberId === player.id && fee.period === billingCalendar.currentPeriod);
    const guardian = guardianOf.get(player.id);
    return {
      id: player.id, playerId: player.player_code, name: player.full_name, category: squad?.ageCategory ?? 'U13', squadId: player.squad_id,
      squadName: squad?.name ?? '', jerseyNumber: player.jersey_number, dateOfBirth: player.date_of_birth, age: ageFromDateOfBirth(player.date_of_birth),
      position: player.position, enrolment: player.enrolment_status, enrolledOn: dateLabel(player.enrolled_on), plan: player.plan,
      monthlyFee: squad?.monthlyFee ?? 0, feeStatus: current?.status ?? 'pending', feeDueDate: current?.dueDate ?? billingCalendar.dueDate,
      outstandingAmount: current && current.status !== 'paid' ? current.amount : 0, attendancePercent: Number(attendanceOf.get(player.id) ?? 0),
      coachName: squad ? coachName.get(squad.headCoachId) ?? 'Unassigned' : 'Unassigned',
      guardian: guardian ? { name: guardian.name, relationship: guardian.relationship, phone: guardian.phone, email: guardian.email ?? '' } : { name: '', relationship: '', phone: '', email: '' },
      source: 'seed' as const,
    };
  });
  const memberName = new Map(members.map((member) => [member.id, member.name]));

  const recordedBy = (id: string | null) => (id ? staffName.get(id)?.display_name : undefined) ?? 'Academy office';
  const expenseList: AdminExpense[] = check(expenses).map((row) => ({
    id: row.id, category: row.category, amount: row.amount, date: dateLabel(row.paid_on), period: periodLabel(row.period), paidTo: row.paid_to,
    method: row.method, note: row.note, recordedBy: recordedBy(row.created_by), ...(row.coach_id ? { coachId: row.coach_id } : {}), source: 'seed' as const,
  }));
  const incomeList: AdminIncome[] = check(incomes).map((row) => ({
    id: row.id, category: row.category, amount: row.amount, date: dateLabel(row.received_on), period: periodLabel(row.period),
    receivedFrom: row.received_from, method: row.method, note: row.note, recordedBy: recordedBy(row.created_by), source: 'seed' as const,
  }));

  const approvalList: AdminApproval[] = check(approvals).map((row) => ({
    id: row.id, kind: row.kind, title: row.title, summary: row.summary, requestedBy: row.requested_by_label ?? recordedBy(row.requested_by),
    requestedOn: dateLabel(row.requested_on), ...(row.player_id ? { memberId: row.player_id } : {}), ...(row.target_squad_id ? { targetSquadId: row.target_squad_id } : {}),
    ...(row.amount != null ? { amount: row.amount } : {}), state: row.state as ApprovalState, ...(row.decided_on ? { decidedOn: dateLabel(row.decided_on) } : {}),
  }));

  // Admin announcements are those written by the office; coach posts belong to the Coach module.
  const squadIdsOf = (id: string) => check(announcementSquads).filter((row) => row.announcement_id === id).map((row) => row.squad_id);
  const adminAnnouncements = check(announcements).filter((row) => ['owner', 'admin'].includes(staffName.get(row.author_id)?.role ?? '')).map((row) => ({
    id: row.id, title: row.title, message: row.message, category: row.type, audience: (row.audience === 'squads' ? 'selected-categories' : row.audience) as AdminAnnouncementAudience,
    categoryIds: squadIdsOf(row.id), priority: row.priority === 'normal' ? 'normal' as const : 'important' as const,
    publishedBy: staffName.get(row.author_id)?.display_name ?? 'Academy office', publishedAt: dateLabel(row.published_at),
  }));

  const feeById = new Map(feeRecords.map((fee) => [fee.id, fee]));
  const activity: AdminActivityEntry[] = check(audit).flatMap<AdminActivityEntry>((row) => {
    const after = (row.after ?? {}) as Record<string, unknown>;
    const at = dateLabel(row.at);
    const text = (key: string) => String(after[key] ?? '');
    const amount = Number(after.amount ?? 0);
    if (row.table_name === 'payments' && row.action === 'insert') { const fee = feeById.get(text('fee_id')); return [{ id: `audit-${row.id}`, kind: 'payment' as const, title: 'Fee payment recorded', summary: `${fee?.memberName ?? 'Academy member'} · ${formatCurrency(amount)} by ${text('method')}.`, at }]; }
    if (row.table_name === 'players' && row.action === 'insert') return [{ id: `audit-${row.id}`, kind: 'enrolment' as const, title: 'New member enrolled', summary: `${text('full_name')} joined the ${squadById.get(text('squad_id'))?.name ?? 'academy'}.`, at }];
    if (row.table_name === 'players' && row.action === 'update') return [{ id: `audit-${row.id}`, kind: 'enrolment' as const, title: 'Member record updated', summary: `${text('full_name')}'s details were updated.`, at }];
    if (row.table_name === 'approvals' && row.action === 'update') return [{ id: `audit-${row.id}`, kind: 'approval' as const, title: text('state') === 'approved' ? 'Request approved' : 'Request declined', summary: text('title'), at }];
    if (row.table_name === 'expenses' && row.action === 'insert') return [{ id: `audit-${row.id}`, kind: 'expense' as const, title: text('category') === 'Coach Salary' ? 'Coach salary paid' : 'Money out recorded', summary: `${text('category')} · ${formatCurrency(amount)} to ${text('paid_to')}.`, at }];
    if (row.table_name === 'income' && row.action === 'insert') return [{ id: `audit-${row.id}`, kind: 'income' as const, title: 'Money in recorded', summary: `${text('category')} · ${formatCurrency(amount)} from ${text('received_from')}.`, at }];
    if (row.table_name === 'coaches' && row.action === 'insert') return [{ id: `audit-${row.id}`, kind: 'coach' as const, title: 'Coach added', summary: `${text('name')} joined as ${text('role_title')}.`, at }];
    if (row.table_name === 'squads' && row.action === 'update') return [{ id: `audit-${row.id}`, kind: 'squad' as const, title: 'Squad details updated', summary: `${text('name')} settings were changed.`, at }];
    return [];
  });
  void memberName;

  return {
    directory: {
      profile: {
        id: academy?.id ?? '', name: academy?.name ?? '', shortName: academy?.short_name ?? '', registrationId: academy?.registration_id ?? '',
        establishedYear: academy?.established_year ?? 0, address: academy?.address ?? '', phone: academy?.phone ?? '', email: academy?.email ?? '',
        grounds: [...groundName.values()],
      },
      members, coaches: coachList, squads: squadList, feeRecords, expenses: expenseList, incomes: incomeList, approvals: approvalList, activity,
    },
    announcements: adminAnnouncements,
  };
}

// ---------------------------------------------------------------------------
// Writes. Each throws a backend error; AdminDataProvider turns it into a sentence and reloads.
// ---------------------------------------------------------------------------

const audienceValue = (audience: AdminAnnouncementAudience) => (audience === 'selected-categories' ? 'squads' : audience);

export const liveAcademyWrites = {
  async recordPayment(feeId: string, method: PaymentMethod, reference: string) {
    check(await getSupabase().rpc('record_payment', { p_fee_id: feeId, p_method: method, p_reference: reference || undefined }));
  },
  async decideApproval(approvalId: string, state: Exclude<ApprovalState, 'pending'>) {
    check(await getSupabase().rpc('decide_approval', { p_approval_id: approvalId, p_state: state }));
  },
  async enrolMember(input: AdminEnrolmentInput): Promise<string> {
    const player = check(await getSupabase().rpc('enrol_member', {
      p_full_name: input.name, p_squad_id: input.squadId, p_date_of_birth: input.dateOfBirth, p_position: input.position as never, p_plan: input.plan,
      p_enrolment_status: input.enrolment, p_guardian_name: input.guardian.name, p_relationship: input.guardian.relationship,
      p_phone: input.guardian.phone, p_email: input.guardian.email || undefined,
    }));
    return (player as unknown as { id: string }).id;
  },
  async updateMember(input: AdminMemberEditInput) {
    check(await getSupabase().rpc('update_member', {
      p_player_id: input.memberId, p_full_name: input.name, p_position: input.position as never, p_plan: input.plan, p_enrolment_status: input.enrolment,
      p_squad_id: input.squadId, p_guardian_name: input.guardian.name, p_relationship: input.guardian.relationship, p_phone: input.guardian.phone,
      p_email: input.guardian.email || undefined,
    }));
    check(await getSupabase().from('players').update({ date_of_birth: input.dateOfBirth }).eq('id', input.memberId));
  },
  async addCoach(academyId: string, input: AdminCoachInput): Promise<string> {
    const db = getSupabase();
    const coach = one<{ id: string }>(await db.from('coaches').insert({
      academy_id: academyId, name: input.name.trim(), role_title: input.roleTitle, engagement: input.engagement, availability: input.availability,
      phone: input.phoneMasked, email: input.email || null, certification: input.certification || null, monthly_salary: input.monthlySalary,
    }).select('id').single());
    if (input.squadIds.length) check(await db.from('squad_coaches').insert(input.squadIds.map((squadId) => ({ squad_id: squadId, coach_id: coach.id }))));
    return coach.id;
  },
  async updateSquad(override: AdminSquadOverride) {
    const grounds = override.ground ? check(await getSupabase().from('grounds').select('id, name')) : [];
    const groundIdByName = new Map(grounds.map((ground) => [ground.name, ground.id]));
    check(await getSupabase().from('squads').update({
      ...(override.headCoachId ? { head_coach_id: override.headCoachId } : {}), ...(override.batch ? { batch: override.batch } : {}),
      ...(override.ground && groundIdByName.get(override.ground) ? { ground_id: groundIdByName.get(override.ground) } : {}),
      ...(override.monthlyFee != null ? { monthly_fee: override.monthlyFee } : {}), ...(override.status ? { status: override.status } : {}),
    }).eq('id', override.squadId));
  },
  async postAnnouncement(academyId: string, input: AdminAnnouncementInput) {
    const db = getSupabase();
    const row = one<{ id: string }>(await db.from('announcements').insert({
      academy_id: academyId, type: input.category, priority: input.priority, title: input.title.trim(), message: input.message.trim(), audience: audienceValue(input.audience),
    }).select('id').single());
    if (input.audience === 'selected-categories' && input.categoryIds.length) {
      check(await db.from('announcement_squads').insert(input.categoryIds.map((squadId) => ({ announcement_id: row.id, squad_id: squadId }))));
    }
  },
  async recordExpense(academyId: string, input: AdminExpenseInput) {
    check(await getSupabase().from('expenses').insert({
      academy_id: academyId, category: input.category, amount: input.amount, period: periodValue(billingCalendar.currentPeriod),
      paid_to: input.paidTo.trim(), method: input.method, note: input.note.trim(),
    }));
  },
  async recordIncome(academyId: string, input: AdminIncomeInput) {
    check(await getSupabase().from('income').insert({
      academy_id: academyId, category: input.category, amount: input.amount, period: periodValue(billingCalendar.currentPeriod),
      received_from: input.receivedFrom.trim(), method: input.method, note: input.note.trim(),
    }));
  },
  async payCoachSalary(academyId: string, coach: AdminCoach, input: AdminSalaryPaymentInput) {
    check(await getSupabase().from('expenses').insert({
      academy_id: academyId, category: 'Coach Salary', amount: coach.monthlySalary, period: periodValue(input.period), paid_to: `Coach ${coach.name}`,
      method: input.method, note: input.note.trim() || `${input.period} salary`, coach_id: coach.id,
    }));
  },
};
