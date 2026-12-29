import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { adminDemoConfig } from '@/config/admin';
import { backendConfig } from '@/config/backend';
import { useProfile } from '@/contexts/profile-context';
import { academyRecordUpdatePrefix, useUpdates } from '@/contexts/updates-context';
import { buildAdminOverview, buildCoachSalaries, buildCollectionSummary, buildExpenseBreakdown, buildMoneySummary, buildSquadReports, seedAdminDirectory } from '@/data/admin';
import { adminAnnouncementUpdates, adminService, emptyAdminOperations } from '@/services/admin-service';
import { emptyDirectory, liveAcademyWrites, liveErrorMessage, LiveRecords, loadLiveRecords } from '@/services/live-academy-records';
import { buildPlayerProfile, feeUpdates } from '@/services/player-profile-service';
import { AdminActivityEntry, AdminAnnouncementInput, AdminAnnouncementRecord, AdminApprovalItem, AdminCoach, AdminCoachInput, AdminDirectory, AdminEnrolmentInput, AdminExpense, AdminExpenseInput, AdminFeeRecord, AdminIncome, AdminIncomeInput, AdminMember, AdminMemberEditInput, AdminOperationsPayload, AdminPaymentInput, AdminSalaryPaymentInput, AdminSquad, AdminSquadOverride, ApprovalState } from '@/types/admin';
import { PlayerProfile } from '@/types/profile';
import { ageFromDateOfBirth } from '@/utils/date-of-birth';
import { formatCurrency } from '@/utils/format';
import { billingCalendar } from '@/config/billing';

type AdminDataStatus = 'loading' | 'ready' | 'error';
const isLive = backendConfig.isLive;
interface SaveResult<T> { readonly value?: T; readonly error?: string }

const currentPeriod = billingCalendar.currentPeriod;
/** Records are stamped with the scripted demo date, not the device clock. */
function todayLabel() { return billingCalendar.todayLabel; }

interface AdminDataContextValue {
  readonly status: AdminDataStatus;
  readonly isSaving: boolean;
  readonly storageWarning: boolean;
  readonly directory: AdminDirectory;
  readonly members: readonly AdminMember[];
  readonly coaches: readonly AdminCoach[];
  readonly squads: readonly AdminSquad[];
  readonly feeRecords: readonly AdminFeeRecord[];
  readonly approvals: readonly AdminApprovalItem[];
  readonly activity: readonly AdminActivityEntry[];
  readonly announcements: readonly AdminAnnouncementRecord[];
  readonly expenses: readonly AdminExpense[];
  readonly incomes: readonly AdminIncome[];
  getMember: (id: string) => AdminMember | undefined;
  getCoach: (id: string) => AdminCoach | undefined;
  getSquad: (id: string) => AdminSquad | undefined;
  getFeeRecord: (id: string) => AdminFeeRecord | undefined;
  getMemberFees: (memberId: string) => readonly AdminFeeRecord[];
  getSquadMembers: (squadId: string) => readonly AdminMember[];
  getCollectionSummary: (period: string) => ReturnType<typeof buildCollectionSummary>;
  getSquadReports: (period: string) => ReturnType<typeof buildSquadReports>;
  getMoneySummary: (period: string) => ReturnType<typeof buildMoneySummary>;
  getExpenseBreakdown: (period: string) => ReturnType<typeof buildExpenseBreakdown>;
  getCoachSalaries: (period: string) => ReturnType<typeof buildCoachSalaries>;
  getExpense: (id: string) => AdminExpense | undefined;
  /** The Player/Parent view of a member: identity, squad, guardian, membership and fees. */
  getPlayerProfile: (memberId: string) => PlayerProfile | undefined;
  readonly overview: ReturnType<typeof buildAdminOverview>;
  recordPayment: (input: AdminPaymentInput) => Promise<SaveResult<AdminFeeRecord>>;
  decideApproval: (approvalId: string, state: Exclude<ApprovalState, 'pending'>) => Promise<SaveResult<AdminApprovalItem>>;
  enrolMember: (input: AdminEnrolmentInput) => Promise<SaveResult<AdminMember>>;
  addCoach: (input: AdminCoachInput) => Promise<SaveResult<AdminCoach>>;
  postAnnouncement: (input: AdminAnnouncementInput) => Promise<SaveResult<AdminAnnouncementRecord>>;
  updateSquad: (override: AdminSquadOverride) => Promise<SaveResult<AdminSquad>>;
  updateMember: (input: AdminMemberEditInput) => Promise<SaveResult<AdminMember>>;
  recordExpense: (input: AdminExpenseInput) => Promise<SaveResult<AdminExpense>>;
  recordIncome: (input: AdminIncomeInput) => Promise<SaveResult<AdminIncome>>;
  payCoachSalary: (input: AdminSalaryPaymentInput) => Promise<SaveResult<AdminExpense>>;
  retry: () => void;
  /** Clears every Admin record saved on this device. Used by the demo reset. */
  resetAdminData: () => Promise<void>;
}

const AdminDataContext = createContext<AdminDataContextValue | undefined>(undefined);

/**
 * Academy records: members, guardians, squads, coaches, fees, money and
 * announcements. The typed local directory is merged with the operations the
 * Admin has saved on this device, so every screen reads one consistent state
 * without any network layer.
 *
 * It is mounted in the root layout, not inside `(admin)`, because these records
 * are the single source the Coach and Player modules read too. Only Admin screens
 * call the write actions.
 */
export function AdminDataProvider({ children }: { readonly children: ReactNode }) {
  const { syncAcademyRecordUpdates } = useUpdates();
  const { session } = useProfile();
  // Live builds start empty and load the signed-in user's records; demo builds start from the seed.
  const [directory, setDirectory] = useState<AdminDirectory>(isLive ? emptyDirectory : seedAdminDirectory);
  const [liveAnnouncements, setLiveAnnouncements] = useState<readonly AdminAnnouncementRecord[]>([]);
  const [operations, setOperations] = useState<AdminOperationsPayload>(emptyAdminOperations);
  const operationsRef = useRef(operations);
  const savingRef = useRef(false);
  const [status, setStatus] = useState<AdminDataStatus>('loading');
  const [isSaving, setIsSaving] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);

  useEffect(() => { operationsRef.current = operations; }, [operations]);

  /** Saves are refused until stored records have loaded, so a fast tap cannot overwrite them with an empty payload. */
  const loadedRef = useRef(false);

  // Live: who is signed in decides what the backend returns, so records reload when the account changes.
  const liveAccount = isLive ? session?.authUserId ?? null : null;
  const applyLive = useCallback((records: LiveRecords) => { setDirectory(records.directory); setLiveAnnouncements(records.announcements); }, []);

  const load = useCallback(async () => {
    setStatus('loading');
    if (isLive) {
      if (!liveAccount) { applyLive({ directory: emptyDirectory, announcements: [] }); loadedRef.current = false; setStatus('ready'); return; }
      try { applyLive(await loadLiveRecords()); loadedRef.current = true; setStatus('ready'); } catch { setStatus('error'); }
      return;
    }
    try {
      const [loadedDirectory, loadedOperations] = await Promise.all([adminService.loadDirectory(), adminService.loadOperations()]);
      setDirectory(loadedDirectory);
      setOperations(loadedOperations.payload);
      operationsRef.current = loadedOperations.payload;
      loadedRef.current = true;
      setStorageWarning(loadedOperations.failed);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [applyLive, liveAccount]);
  useEffect(() => { void load(); }, [load]);

  /** Live writes: call the backend, then reload so every screen shows what the backend now holds. */
  const liveWrite = useCallback(async <T,>(run: () => Promise<void>, pick: (records: LiveRecords) => T | undefined, failure: string): Promise<SaveResult<T>> => {
    if (savingRef.current) return { error: 'A change is already being saved.' };
    if (!loadedRef.current) return { error: 'Academy records are still loading. Try again in a moment.' };
    savingRef.current = true; setIsSaving(true);
    try {
      await run();
      const records = await loadLiveRecords();
      applyLive(records);
      const value = pick(records);
      return value ? { value } : { error: failure };
    } catch (error) {
      return { error: liveErrorMessage(error, failure) };
    } finally {
      savingRef.current = false; setIsSaving(false);
    }
  }, [applyLive]);

  const persist = useCallback(async (next: AdminOperationsPayload) => {
    if (savingRef.current || !loadedRef.current) return false;
    savingRef.current = true;
    setIsSaving(true);
    const saved = await adminService.saveOperations(next);
    if (saved) {
      setOperations(next);
      operationsRef.current = next;
      setStorageWarning(false);
    } else setStorageWarning(true);
    savingRef.current = false;
    setIsSaving(false);
    return saved;
  }, []);

  const approvedApprovals = useMemo(() => {
    const approvedIds = new Set(operations.decisions.filter((decision) => decision.state === 'approved').map((decision) => decision.approvalId));
    return directory.approvals.filter((approval) => approvedIds.has(approval.id));
  }, [directory.approvals, operations.decisions]);

  const squads = useMemo(() => directory.squads.map<AdminSquad>((squad) => {
    const override = operations.squadOverrides.find((item) => item.squadId === squad.id);
    if (!override) return squad;
    return {
      ...squad,
      headCoachId: override.headCoachId ?? squad.headCoachId,
      batch: override.batch ?? squad.batch,
      ground: override.ground ?? squad.ground,
      monthlyFee: override.monthlyFee ?? squad.monthlyFee,
      status: override.status ?? squad.status,
    };
  }), [directory.squads, operations.squadOverrides]);

  const coaches = useMemo(() => [...operations.coaches, ...directory.coaches], [directory.coaches, operations.coaches]);

  const expenses = useMemo(() => [...operations.expenses, ...directory.expenses], [directory.expenses, operations.expenses]);
  const incomes = useMemo(() => [...operations.incomes, ...directory.incomes], [directory.incomes, operations.incomes]);

  const feeRecords = useMemo(() => {
    const concessions = new Map<string, number>();
    approvedApprovals.forEach((approval) => { if (approval.kind === 'fee-concession' && approval.memberId && approval.amount) concessions.set(approval.memberId, approval.amount); });
    const payments = new Map(operations.payments.map((payment) => [payment.feeId, payment]));
    const created = operations.enrolments.map<AdminFeeRecord>((member) => ({ id: `fee-${member.id}-current`, memberId: member.id, memberName: member.name, playerId: member.playerId, squadId: member.squadId, squadName: member.squadName, period: currentPeriod, amount: member.monthlyFee, status: 'pending', dueDate: member.feeDueDate }));
    return [...created, ...directory.feeRecords].map((record) => {
      const concession = record.period === currentPeriod && record.status !== 'paid' ? concessions.get(record.memberId) ?? 0 : 0;
      const amount = Math.max(0, record.amount - concession);
      const payment = payments.get(record.id);
      return payment ? { ...record, amount, status: 'paid' as const, paidOn: payment.recordedOn, method: payment.method, reference: payment.reference } : { ...record, amount };
    });
  }, [approvedApprovals, directory.feeRecords, operations.enrolments, operations.payments]);

  const members = useMemo(() => [...operations.enrolments, ...directory.members].map((member) => {
    let next = member;
    approvedApprovals.forEach((approval) => {
      if (approval.memberId !== member.id) return;
      if (approval.kind === 'enrolment') next = { ...next, enrolment: 'active' };
      if (approval.kind === 'squad-transfer' && approval.targetSquadId) {
        const squad = squads.find((item) => item.id === approval.targetSquadId);
        if (squad) next = { ...next, squadId: squad.id, squadName: squad.name, category: squad.ageCategory, monthlyFee: squad.monthlyFee };
      }
    });
    const override = operations.memberOverrides.find((item) => item.memberId === member.id);
    if (override) {
      const squad = squads.find((item) => item.id === override.squadId);
      next = {
        ...next, name: override.name, position: override.position,
        ...(override.dateOfBirth ? { dateOfBirth: override.dateOfBirth, age: ageFromDateOfBirth(override.dateOfBirth) } : override.age ? { age: override.age } : {}),
        plan: override.plan, enrolment: override.enrolment, guardian: override.guardian,
        ...(squad ? { squadId: squad.id, squadName: squad.name, category: squad.ageCategory, monthlyFee: squad.monthlyFee } : {}),
      };
    }
    const current = feeRecords.find((record) => record.memberId === member.id && record.period === currentPeriod);
    return current ? { ...next, feeStatus: current.status, feeDueDate: current.dueDate, outstandingAmount: current.status === 'paid' ? 0 : current.amount } : next;
  }), [approvedApprovals, directory.members, feeRecords, operations.enrolments, operations.memberOverrides, squads]);

  const approvals = useMemo(() => directory.approvals.map<AdminApprovalItem>((approval) => {
    const decision = operations.decisions.find((item) => item.approvalId === approval.id);
    return { ...approval, state: decision?.state ?? approval.state ?? 'pending', decidedOn: decision?.decidedOn ?? approval.decidedOn };
  }), [directory.approvals, operations.decisions]);

  const activity = useMemo(() => {
    const memberName = (memberId: string) => members.find((member) => member.id === memberId)?.name ?? 'Academy member';
    const generated: AdminActivityEntry[] = [
      ...operations.payments.map<AdminActivityEntry>((payment) => ({ id: `activity-payment-${payment.feeId}`, kind: 'payment', title: 'Fee payment recorded', summary: `${memberName(payment.memberId)} · ${formatCurrency(payment.amount)} by ${payment.method}.`, at: payment.recordedOn })),
      ...operations.decisions.map<AdminActivityEntry>((decision) => ({ id: `activity-approval-${decision.approvalId}`, kind: 'approval', title: decision.state === 'approved' ? 'Request approved' : 'Request declined', summary: directory.approvals.find((approval) => approval.id === decision.approvalId)?.title ?? 'Academy request', at: decision.decidedOn })),
      ...operations.enrolments.map<AdminActivityEntry>((member) => ({ id: `activity-enrolment-${member.id}`, kind: 'enrolment', title: 'New member enrolled', summary: `${member.name} joined the ${member.squadName}.`, at: member.enrolledOn })),
      ...operations.coaches.map<AdminActivityEntry>((coach) => ({ id: `activity-coach-${coach.id}`, kind: 'coach', title: 'Coach added', summary: `${coach.name} joined as ${coach.roleTitle}.`, at: coach.joinedOn })),
      ...operations.announcements.map<AdminActivityEntry>((announcement) => ({ id: `activity-announcement-${announcement.id}`, kind: 'announcement', title: 'Academy announcement published', summary: announcement.title, at: announcement.publishedAt })),
      ...operations.memberOverrides.map<AdminActivityEntry>((override) => ({ id: `activity-member-edit-${override.memberId}`, kind: 'enrolment', title: 'Member record updated', summary: `${override.name}'s details were corrected.`, at: override.updatedOn })),
      ...operations.expenses.map<AdminActivityEntry>((expense) => ({ id: `activity-expense-${expense.id}`, kind: 'expense', title: expense.category === 'Coach Salary' ? 'Coach salary paid' : 'Money out recorded', summary: `${expense.category} · ${formatCurrency(expense.amount)} to ${expense.paidTo}.`, at: expense.date })),
      ...operations.incomes.map<AdminActivityEntry>((income) => ({ id: `activity-income-${income.id}`, kind: 'income', title: 'Money in recorded', summary: `${income.category} · ${formatCurrency(income.amount)} from ${income.receivedFrom}.`, at: income.date })),
      ...operations.squadOverrides.map<AdminActivityEntry>((override) => ({ id: `activity-squad-${override.squadId}`, kind: 'squad', title: 'Squad details updated', summary: `${squads.find((squad) => squad.id === override.squadId)?.name ?? 'Squad'} settings were changed.`, at: todayLabel() })),
    ];
    return [...generated, ...directory.activity];
  }, [directory.activity, directory.approvals, members, operations, squads]);

  const announcements = isLive ? liveAnnouncements : operations.announcements;


  const overview = useMemo(() => buildAdminOverview(members, coaches, squads, approvals.filter((approval) => approval.state === 'pending').length), [approvals, coaches, members, squads]);

  const getMember = useCallback((id: string) => members.find((member) => member.id === id || member.playerId === id), [members]);
  const getCoach = useCallback((id: string) => coaches.find((coach) => coach.id === id), [coaches]);
  const getSquad = useCallback((id: string) => squads.find((squad) => squad.id === id), [squads]);
  const getFeeRecord = useCallback((id: string) => feeRecords.find((record) => record.id === id), [feeRecords]);
  const getMemberFees = useCallback((memberId: string) => feeRecords.filter((record) => record.memberId === memberId), [feeRecords]);
  const getSquadMembers = useCallback((squadId: string) => members.filter((member) => member.squadId === squadId), [members]);
  const getCollectionSummary = useCallback((period: string) => buildCollectionSummary(feeRecords, period), [feeRecords]);
  const getSquadReports = useCallback((period: string) => buildSquadReports(members, squads, feeRecords, period), [feeRecords, members, squads]);
  const getMoneySummary = useCallback((period: string) => buildMoneySummary(feeRecords, incomes, expenses, period), [expenses, feeRecords, incomes]);
  const getExpenseBreakdown = useCallback((period: string) => buildExpenseBreakdown(expenses, period), [expenses]);
  const getCoachSalaries = useCallback((period: string) => buildCoachSalaries(coaches, expenses, period), [coaches, expenses]);
  const getExpense = useCallback((id: string) => expenses.find((expense) => expense.id === id), [expenses]);
  const getPlayerProfile = useCallback((memberId: string) => {
    const member = getMember(memberId);
    if (!member) return undefined;
    return buildPlayerProfile({ member, squad: squads.find((squad) => squad.id === member.squadId), coaches, fees: getMemberFees(member.id) });
  }, [coaches, getMember, getMemberFees, squads]);

  // The signed-in player's Updates feed: Admin announcements for their current squad,
  // and payment reminders or confirmations that follow their fee records.
  const viewerProfileId = session?.role === 'player' ? session.profileId ?? session.userId : undefined;
  const viewer = useMemo(() => viewerProfileId ? getMember(viewerProfileId) : undefined, [getMember, viewerProfileId]);
  const viewerProfile = useMemo(() => viewer ? getPlayerProfile(viewer.id) : undefined, [getPlayerProfile, viewer]);
  useEffect(() => {
    const announcementUpdates = adminAnnouncementUpdates(announcements, viewer ? [viewer.squadId] : [], academyRecordUpdatePrefix);
    syncAcademyRecordUpdates(viewerProfile ? [...feeUpdates(viewerProfile, academyRecordUpdatePrefix), ...announcementUpdates] : announcementUpdates);
  }, [announcements, syncAcademyRecordUpdates, viewer, viewerProfile]);

  const recordPayment = useCallback(async (input: AdminPaymentInput): Promise<SaveResult<AdminFeeRecord>> => {
    const record = feeRecords.find((item) => item.id === input.feeId);
    if (!record) return { error: 'This fee record is no longer available.' };
    if (record.status === 'paid') return { error: 'This fee has already been collected.' };
    const recordedOn = todayLabel();
    if (isLive) return liveWrite(() => liveAcademyWrites.recordPayment(record.id, input.method, input.reference.trim()), (records) => records.directory.feeRecords.find((item) => item.id === record.id), 'The payment could not be recorded.');
    const next: AdminOperationsPayload = { ...operationsRef.current, payments: [{ feeId: record.id, memberId: record.memberId, amount: record.amount, method: input.method, reference: input.reference.trim() || `GCCP-${Date.now().toString().slice(-6)}`, recordedOn, recordedBy: adminDemoConfig.admin.name }, ...operationsRef.current.payments] };
    return await persist(next) ? { value: { ...record, status: 'paid', paidOn: recordedOn, method: input.method, reference: input.reference } } : { error: 'The payment could not be saved on this device.' };
  }, [feeRecords, liveWrite, persist]);

  const decideApproval = useCallback(async (approvalId: string, state: Exclude<ApprovalState, 'pending'>): Promise<SaveResult<AdminApprovalItem>> => {
    const approval = approvals.find((item) => item.id === approvalId);
    if (!approval) return { error: 'This request is no longer available.' };
    if (approval.state !== 'pending') return { error: 'This request has already been reviewed.' };
    const decidedOn = todayLabel();
    if (isLive) return liveWrite(() => liveAcademyWrites.decideApproval(approvalId, state), (records) => { const item = records.directory.approvals.find((entry) => entry.id === approvalId); return item ? { ...item, state: item.state ?? state } : undefined; }, 'The decision could not be saved.');
    const next: AdminOperationsPayload = { ...operationsRef.current, decisions: [{ approvalId, state, decidedOn, decidedBy: adminDemoConfig.admin.name }, ...operationsRef.current.decisions] };
    return await persist(next) ? { value: { ...approval, state, decidedOn } } : { error: 'The decision could not be saved on this device.' };
  }, [approvals, liveWrite, persist]);

  const enrolMember = useCallback(async (input: AdminEnrolmentInput): Promise<SaveResult<AdminMember>> => {
    const squad = squads.find((item) => item.id === input.squadId);
    if (!squad) return { error: 'Select a squad for this member.' };
    if (getSquadMembers(squad.id).filter((member) => member.enrolment !== 'left').length >= squad.capacity) return { error: `${squad.name} has reached its capacity of ${squad.capacity} players.` };
    if (isLive) { let newId = ''; return liveWrite(async () => { newId = await liveAcademyWrites.enrolMember(input); }, (records) => records.directory.members.find((member) => member.id === newId), 'The enrolment could not be saved.'); }
    const usedJerseys = new Set(getSquadMembers(squad.id).map((member) => member.jerseyNumber));
    let jerseyNumber = 1;
    while (usedJerseys.has(jerseyNumber)) jerseyNumber += 1;
    const sequence = operationsRef.current.enrolments.length + 1;
    const value: AdminMember = {
      id: `admin-member-${Date.now()}`,
      playerId: `GCC-${squad.ageCategory}-${String(900 + sequence).padStart(3, '0')}`,
      name: input.name.trim(),
      category: squad.ageCategory,
      squadId: squad.id,
      squadName: squad.name,
      jerseyNumber,
      dateOfBirth: input.dateOfBirth,
      age: ageFromDateOfBirth(input.dateOfBirth),
      position: input.position,
      enrolment: input.enrolment,
      enrolledOn: todayLabel(),
      plan: input.plan,
      monthlyFee: input.monthlyFee,
      feeStatus: 'pending',
      feeDueDate: billingCalendar.dueDate,
      outstandingAmount: input.monthlyFee,
      attendancePercent: 0,
      coachName: coaches.find((coach) => coach.id === squad.headCoachId)?.name ?? 'Unassigned',
      guardian: input.guardian,
      source: 'admin-created',
    };
    const next: AdminOperationsPayload = { ...operationsRef.current, enrolments: [value, ...operationsRef.current.enrolments] };
    return await persist(next) ? { value } : { error: 'The enrolment could not be saved on this device.' };
  }, [coaches, getSquadMembers, liveWrite, persist, squads]);

  const addCoach = useCallback(async (input: AdminCoachInput): Promise<SaveResult<AdminCoach>> => {
    if (!input.squadIds.length) return { error: 'Assign at least one squad to this coach.' };
    if (isLive) { let newId = ''; return liveWrite(async () => { newId = await liveAcademyWrites.addCoach(directory.profile.id, input); }, (records) => records.directory.coaches.find((coach) => coach.id === newId), 'The coach record could not be saved.'); }
    const value: AdminCoach = { ...input, id: `admin-coach-${Date.now()}`, name: input.name.trim(), joinedOn: todayLabel(), sessionsThisMonth: 0, source: 'admin-created' };
    const next: AdminOperationsPayload = { ...operationsRef.current, coaches: [value, ...operationsRef.current.coaches] };
    return await persist(next) ? { value } : { error: 'The coach record could not be saved on this device.' };
  }, [directory.profile.id, liveWrite, persist]);

  const postAnnouncement = useCallback(async (input: AdminAnnouncementInput): Promise<SaveResult<AdminAnnouncementRecord>> => {
    if (isLive) return liveWrite(() => liveAcademyWrites.postAnnouncement(directory.profile.id, input), (records) => records.announcements[0], 'The announcement could not be saved.');
    const value: AdminAnnouncementRecord = { ...input, id: `admin-announcement-${Date.now()}`, publishedBy: adminDemoConfig.admin.name, publishedAt: todayLabel() };
    const next: AdminOperationsPayload = { ...operationsRef.current, announcements: [value, ...operationsRef.current.announcements] };
    return await persist(next) ? { value } : { error: 'The announcement could not be saved on this device.' };
  }, [directory.profile.id, liveWrite, persist]);

  const updateSquad = useCallback(async (override: AdminSquadOverride): Promise<SaveResult<AdminSquad>> => {
    const squad = squads.find((item) => item.id === override.squadId);
    if (!squad) return { error: 'This squad is no longer available.' };
    if (isLive) return liveWrite(() => liveAcademyWrites.updateSquad(override), (records) => records.directory.squads.find((item) => item.id === override.squadId), 'The squad could not be saved.');
    const next: AdminOperationsPayload = { ...operationsRef.current, squadOverrides: [override, ...operationsRef.current.squadOverrides.filter((item) => item.squadId !== override.squadId)] };
    const value: AdminSquad = { ...squad, headCoachId: override.headCoachId ?? squad.headCoachId, batch: override.batch ?? squad.batch, ground: override.ground ?? squad.ground, monthlyFee: override.monthlyFee ?? squad.monthlyFee, status: override.status ?? squad.status };
    return await persist(next) ? { value } : { error: 'The squad could not be saved on this device.' };
  }, [liveWrite, persist, squads]);

  const updateMember = useCallback(async (input: AdminMemberEditInput): Promise<SaveResult<AdminMember>> => {
    const member = members.find((item) => item.id === input.memberId);
    if (!member) return { error: 'This member is no longer available.' };
    const squad = squads.find((item) => item.id === input.squadId);
    if (!squad) return { error: 'Select a squad for this member.' };
    if (squad.id !== member.squadId) {
      const occupied = getSquadMembers(squad.id).filter((item) => item.enrolment !== 'left' && item.id !== member.id).length;
      if (occupied >= squad.capacity) return { error: `${squad.name} has reached its capacity of ${squad.capacity} players.` };
    }
    if (isLive) return liveWrite(() => liveAcademyWrites.updateMember(input), (records) => records.directory.members.find((item) => item.id === input.memberId), 'The member could not be saved.');
    const value: AdminMember = {
      ...member, name: input.name.trim(), dateOfBirth: input.dateOfBirth, age: ageFromDateOfBirth(input.dateOfBirth), position: input.position, plan: input.plan,
      enrolment: input.enrolment, guardian: input.guardian,
      squadId: squad.id, squadName: squad.name, category: squad.ageCategory, monthlyFee: squad.monthlyFee,
    };
    const override = { ...input, name: input.name.trim(), updatedOn: todayLabel(), updatedBy: adminDemoConfig.admin.name };
    const next: AdminOperationsPayload = { ...operationsRef.current, memberOverrides: [override, ...operationsRef.current.memberOverrides.filter((item) => item.memberId !== input.memberId)] };
    return await persist(next) ? { value } : { error: 'The member could not be saved on this device.' };
  }, [getSquadMembers, liveWrite, members, persist, squads]);

  const recordExpense = useCallback(async (input: AdminExpenseInput): Promise<SaveResult<AdminExpense>> => {
    if (!(input.amount > 0)) return { error: 'Enter an amount greater than zero.' };
    if (!input.paidTo.trim()) return { error: 'Enter who this was paid to.' };
    if (isLive) return liveWrite(() => liveAcademyWrites.recordExpense(directory.profile.id, input), (records) => records.directory.expenses.find((item) => item.paidTo === input.paidTo.trim() && item.amount === input.amount), 'The expense could not be saved.');
    const value: AdminExpense = {
      id: `admin-expense-${Date.now()}`, category: input.category, amount: input.amount, date: todayLabel(), period: currentPeriod,
      paidTo: input.paidTo.trim(), method: input.method, note: input.note.trim(), recordedBy: adminDemoConfig.admin.name, source: 'admin-created',
    };
    const next: AdminOperationsPayload = { ...operationsRef.current, expenses: [value, ...operationsRef.current.expenses] };
    return await persist(next) ? { value } : { error: 'The expense could not be saved on this device.' };
  }, [directory.profile.id, liveWrite, persist]);

  const recordIncome = useCallback(async (input: AdminIncomeInput): Promise<SaveResult<AdminIncome>> => {
    if (!(input.amount > 0)) return { error: 'Enter an amount greater than zero.' };
    if (!input.receivedFrom.trim()) return { error: 'Enter who this was received from.' };
    if (isLive) return liveWrite(() => liveAcademyWrites.recordIncome(directory.profile.id, input), (records) => records.directory.incomes.find((item) => item.receivedFrom === input.receivedFrom.trim() && item.amount === input.amount), 'The income could not be saved.');
    const value: AdminIncome = {
      id: `admin-income-${Date.now()}`, category: input.category, amount: input.amount, date: todayLabel(), period: currentPeriod,
      receivedFrom: input.receivedFrom.trim(), method: input.method, note: input.note.trim(), recordedBy: adminDemoConfig.admin.name, source: 'admin-created',
    };
    const next: AdminOperationsPayload = { ...operationsRef.current, incomes: [value, ...operationsRef.current.incomes] };
    return await persist(next) ? { value } : { error: 'The income could not be saved on this device.' };
  }, [directory.profile.id, liveWrite, persist]);

  /**
   * One action, both records: paying a coach salary writes a single Coach Salary
   * expense. The salary status is read back from that expense, so Money Out and
   * the salary screen can never drift apart.
   */
  const payCoachSalary = useCallback(async (input: AdminSalaryPaymentInput): Promise<SaveResult<AdminExpense>> => {
    const coach = coaches.find((item) => item.id === input.coachId);
    if (!coach) return { error: 'This coach is no longer available.' };
    const alreadyPaid = expenses.some((expense) => expense.category === 'Coach Salary' && expense.coachId === coach.id && expense.period === input.period);
    if (alreadyPaid) return { error: `${coach.name}'s ${input.period} salary has already been paid.` };
    if (isLive) return liveWrite(() => liveAcademyWrites.payCoachSalary(directory.profile.id, coach, input), (records) => records.directory.expenses.find((item) => item.category === 'Coach Salary' && item.coachId === coach.id && item.period === input.period), 'The salary payment could not be saved.');
    const value: AdminExpense = {
      id: `admin-expense-salary-${coach.id}-${Date.now()}`, category: 'Coach Salary', amount: coach.monthlySalary, date: todayLabel(), period: input.period,
      paidTo: `Coach ${coach.name}`, method: input.method, note: input.note.trim() || `${input.period} salary`, recordedBy: adminDemoConfig.admin.name,
      coachId: coach.id, source: 'admin-created',
    };
    const next: AdminOperationsPayload = { ...operationsRef.current, expenses: [value, ...operationsRef.current.expenses] };
    return await persist(next) ? { value } : { error: 'The salary payment could not be saved on this device.' };
  }, [coaches, directory.profile.id, expenses, liveWrite, persist]);

  const resetAdminData = useCallback(async () => {
    if (isLive) return;
    await adminService.clearOperations();
    setOperations(emptyAdminOperations);
    operationsRef.current = emptyAdminOperations;
    setStorageWarning(false);
  }, []);

  const value = useMemo(() => ({
    status, isSaving, storageWarning, directory, members, coaches, squads, feeRecords, approvals, activity,
    announcements, expenses, incomes, overview,
    getMember, getCoach, getSquad, getFeeRecord, getMemberFees, getSquadMembers, getCollectionSummary, getSquadReports,
    getMoneySummary, getExpenseBreakdown, getCoachSalaries, getExpense, getPlayerProfile,
    recordPayment, decideApproval, enrolMember, addCoach, postAnnouncement, updateSquad, updateMember,
    recordExpense, recordIncome, payCoachSalary, retry: load, resetAdminData,
  }), [activity, addCoach, announcements, approvals, coaches, decideApproval, directory, enrolMember, expenses, feeRecords, getCoach, getCoachSalaries, getCollectionSummary, getExpense, getExpenseBreakdown, getFeeRecord, getMember, getMemberFees, getMoneySummary, getPlayerProfile, getSquad, getSquadMembers, getSquadReports, incomes, isSaving, load, members, overview, payCoachSalary, postAnnouncement, recordExpense, recordIncome, recordPayment, squads, status, storageWarning, updateMember, updateSquad, resetAdminData]);

  return <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>;
}

export function useAdminData() {
  const value = useContext(AdminDataContext);
  if (!value) throw new Error('useAdminData must be used inside AdminDataProvider');
  return value;
}
