import { adminDemoConfig } from '@/config/admin';
import { demoConfig } from '@/config/demo';
import { academySupportContact } from '@/config/academy';
import { sharedAcademyData } from '@/data/academy';
import { ageFromDateOfBirth, dateOfBirthFromLabel } from '@/utils/date-of-birth';
import { AcademyPlayer, AgeCategory } from '@/types/academy';
import { AdminAcademyProfile, AdminActivityEntry, AdminApproval, AdminCoach, AdminCoachSalary, AdminCollectionSummary, AdminDirectory, AdminExpense, AdminExpenseBreakdownRow, AdminFeeRecord, AdminFeeStatus, AdminIncome, AdminMember, AdminMoneySummary, AdminOverview, AdminSquad, AdminSquadReport, EnrolmentStatus, ExpenseCategory } from '@/types/admin';

const guardianFirstNames = ['Mohammed', 'Suresh', 'Ranjith', 'Fathima', 'Anil', 'Shiny', 'Basheer', 'Latha', 'Noushad', 'Geetha'] as const;
const relationships = ['Father', 'Mother', 'Father', 'Guardian', 'Mother'] as const;
const enrolmentPlans = ['Annual Development', 'Quarterly Development', 'Monthly Foundation'] as const;

/**
 * Named demo stories. The Admin activity and approval seeds describe these players,
 * so their records are pinned to match: Ayaan's July fee is pending, Farhan paid
 * July this morning, Mazin's fee awaits a concession, and Noel is on trial.
 */
const seedStories: Readonly<Record<string, { readonly enrolment?: EnrolmentStatus; readonly fee?: AdminFeeStatus; readonly paidOn?: string; readonly reference?: string }>> = {
  'player-ayaan': { fee: 'pending' },
  'player-u13-02': { fee: 'paid', paidOn: '11 July 2026', reference: 'GCCP-7102' },
  'player-u13-20': { fee: 'pending' },
  'player-u10-19': { enrolment: 'trial' },
};

function enrolmentForIndex(index: number, player: AcademyPlayer): EnrolmentStatus {
  const story = seedStories[player.id]?.enrolment;
  if (story) return story;
  if (player.membershipStatus === 'inactive') return 'left';
  if (player.membershipStatus === 'paused') return 'paused';
  if (index % 19 === 5) return 'trial';
  if (index % 23 === 11) return 'paused';
  if (index % 29 === 17) return 'left';
  return 'active';
}

/** FNV-1a with a final avalanche, so neighbouring player IDs do not land in neighbouring buckets. */
function stableBucket(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 15;
  return Math.abs(hash) % 100;
}

function feeStatusFor(player: AcademyPlayer, enrolment: EnrolmentStatus): AdminFeeStatus {
  if (enrolment === 'left') return 'paid';
  const story = seedStories[player.id]?.fee;
  if (story) return story;
  const bucket = stableBucket(player.id);
  if (bucket < 10) return 'overdue';
  if (bucket < 28) return 'pending';
  return 'paid';
}

function guardianFor(player: AcademyPlayer, index: number) {
  if (player.id === 'player-ayaan') return demoConfig.player.guardian;
  const surname = player.name.split(' ').slice(-1)[0];
  return {
    name: `${guardianFirstNames[index % guardianFirstNames.length]} ${surname}`,
    relationship: relationships[index % relationships.length],
    phone: `+91 9${String(40000000 + index * 137791).slice(0, 9)}`,
    email: `${player.playerId.toLowerCase()}@guardian.gccacademy.in`,
  };
}

function monthlyFeeFor(category: AgeCategory) {
  return adminDemoConfig.billing.monthlyFeeByCategory[category];
}

function buildMember(player: AcademyPlayer, index: number): AdminMember {
  const squad = sharedAcademyData.squads.find((item) => item.id === player.squadId);
  const enrolment = enrolmentForIndex(index, player);
  const feeStatus = feeStatusFor(player, enrolment);
  const monthlyFee = monthlyFeeFor(player.category);
  const headCoach = sharedAcademyData.coach.id === squad?.headCoachId ? sharedAcademyData.coach.name : squad?.headCoachId.replace('coach-', '') ?? 'Unassigned';
  return {
    id: player.id,
    playerId: player.playerId,
    name: player.name,
    category: player.category,
    squadId: player.squadId,
    squadName: squad?.name ?? 'Unassigned squad',
    jerseyNumber: player.jerseyNumber,
    dateOfBirth: dateOfBirthFromLabel(player.dateOfBirth),
    age: ageFromDateOfBirth(dateOfBirthFromLabel(player.dateOfBirth)),
    position: player.position,
    enrolment,
    enrolledOn: player.joiningDate,
    plan: enrolmentPlans[index % enrolmentPlans.length],
    monthlyFee,
    feeStatus,
    feeDueDate: adminDemoConfig.billing.dueDate,
    outstandingAmount: feeStatus === 'paid' ? 0 : monthlyFee,
    attendancePercent: player.attendance.percentage,
    coachName: headCoach.charAt(0).toUpperCase() + headCoach.slice(1),
    guardian: guardianFor(player, index),
    source: 'seed',
  };
}

const seedMembers: readonly AdminMember[] = sharedAcademyData.players.map(buildMember);

function buildFeeRecords(members: readonly AdminMember[]): readonly AdminFeeRecord[] {
  const historyPeriods = adminDemoConfig.billing.periods.filter((period) => period !== adminDemoConfig.billing.currentPeriod);
  return members.flatMap((member, index) => {
    const current: AdminFeeRecord = {
      id: `fee-${member.id}-current`, memberId: member.id, memberName: member.name, playerId: member.playerId,
      squadId: member.squadId, squadName: member.squadName, period: adminDemoConfig.billing.currentPeriod,
      amount: member.monthlyFee, status: member.feeStatus, dueDate: member.feeDueDate,
      ...(member.feeStatus === 'paid' ? { paidOn: seedStories[member.id]?.paidOn ?? '5 July 2026', method: 'Bank Transfer' as const, reference: seedStories[member.id]?.reference ?? `GCCP-${7000 + index}` } : {}),
    };
    const history = historyPeriods.map<AdminFeeRecord>((period, periodIndex) => ({
      id: `fee-${member.id}-${period.split(' ')[0].toLowerCase()}`, memberId: member.id, memberName: member.name, playerId: member.playerId,
      squadId: member.squadId, squadName: member.squadName, period, amount: member.monthlyFee, status: 'paid',
      dueDate: `15 ${period}`, paidOn: `${8 + (index % 6)} ${period}`, method: index % 3 === 0 ? 'Cash' : index % 3 === 1 ? 'UPI' : 'Bank Transfer',
      reference: `GCCP-${5000 + index * 3 + periodIndex}`,
    }));
    return [current, ...history];
  });
}

const seedCoaches: readonly AdminCoach[] = [
  { id: 'coach-sandeep', name: 'Sandeep', roleTitle: 'Technical Coach', engagement: 'Full-time', availability: 'available', squadIds: ['u13'], phoneMasked: '+91 98XXXXXX10', email: 'sandeep@gccacademy.in', certification: 'AIFF D Licence', joinedOn: '12 January 2022', sessionsThisMonth: 14, monthlySalary: 16000, source: 'seed' },
  { id: 'coach-junaid', name: 'Junaid', roleTitle: 'Foundation Coach', engagement: 'Full-time', availability: 'available', squadIds: ['u10', 'u13'], phoneMasked: '+91 97XXXXXX44', email: 'junaid@gccacademy.in', certification: 'AIFF D Licence', joinedOn: '3 June 2022', sessionsThisMonth: 16, monthlySalary: 14000, source: 'seed' },
  { id: 'coach-ramshad', name: 'Ramshad', roleTitle: 'Performance Coach', engagement: 'Full-time', availability: 'available', squadIds: ['u15'], phoneMasked: '+91 95XXXXXX21', email: 'ramshad@gccacademy.in', certification: 'AIFF C Licence', joinedOn: '20 August 2021', sessionsThisMonth: 13, monthlySalary: 15000, source: 'seed' },
  { id: 'coach-ashil', name: 'Ashil', roleTitle: 'Assistant Coach', engagement: 'Part-time', availability: 'available', squadIds: ['u13'], phoneMasked: '+91 99XXXXXX07', email: 'ashil@gccacademy.in', certification: 'Grassroots Leader', joinedOn: '14 February 2024', sessionsThisMonth: 8, monthlySalary: 7000, source: 'seed' },
  { id: 'coach-niyas', name: 'Niyas', roleTitle: 'Fitness Coach', engagement: 'Part-time', availability: 'available', squadIds: ['u10', 'u15'], phoneMasked: '+91 94XXXXXX38', email: 'niyas@gccacademy.in', certification: 'Strength & Conditioning Level 1', joinedOn: '3 March 2025', sessionsThisMonth: 6, monthlySalary: 7000, source: 'seed' },
  { id: 'coach-nithin', name: 'Nithin', roleTitle: 'Goalkeeping Coach', engagement: 'Guest', availability: 'on-leave', squadIds: ['u13', 'u15'], phoneMasked: '+91 90XXXXXX63', email: 'nithin@gccacademy.in', certification: 'Goalkeeping Level 1', joinedOn: '9 September 2025', sessionsThisMonth: 4, monthlySalary: 4000, source: 'seed' },
];

const seedSquads: readonly AdminSquad[] = sharedAcademyData.squads.map((squad) => ({
  id: squad.id,
  name: squad.name,
  ageCategory: squad.ageCategory,
  batch: squad.batch,
  trainingDays: squad.trainingDays,
  ground: demoConfig.academy.primaryTrainingGround,
  headCoachId: squad.headCoachId,
  assistantCoachIds: squad.assistantCoachIds,
  capacity: adminDemoConfig.squadCapacity,
  monthlyFee: monthlyFeeFor(squad.ageCategory),
  status: squad.playerCount >= adminDemoConfig.squadCapacity ? 'full' : 'open',
}));

const salaryByCoach: Readonly<Record<string, number>> = Object.fromEntries(seedCoaches.map((coach) => [coach.id, coach.monthlySalary]));

/** Coach Salary expenses for a settled period, one per coach. */
function seedSalaryExpenses(period: string, day: number): readonly AdminExpense[] {
  return seedCoaches.map((coach) => ({
    id: `expense-salary-${coach.id}-${period.split(' ')[0].toLowerCase()}`,
    category: 'Coach Salary' as const,
    amount: salaryByCoach[coach.id],
    date: `${day} ${period}`,
    period,
    paidTo: `Coach ${coach.name}`,
    method: 'Bank Transfer' as const,
    note: `${period} salary`,
    recordedBy: adminDemoConfig.admin.name,
    coachId: coach.id,
    source: 'seed' as const,
  }));
}

/**
 * Money out. July coach salaries are deliberately absent so the Coach Salaries
 * screen has pending work; May and June are fully settled.
 */
const seedExpenses: readonly AdminExpense[] = [
  { id: 'expense-rent-july', category: 'Ground Rent', amount: 18000, date: '2 July 2026', period: 'July 2026', paidTo: 'GCC Football Ground', method: 'Bank Transfer', note: 'July ground rent', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'expense-equipment-july', category: 'Equipment', amount: 6400, date: '4 July 2026', period: 'July 2026', paidTo: 'Kerala Sports Depot', method: 'UPI', note: 'Match balls and training bibs', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'expense-office-july', category: 'Office', amount: 1800, date: '3 July 2026', period: 'July 2026', paidTo: 'Chalissery Stationers', method: 'Cash', note: 'Registration forms and printing', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'expense-maintenance-july', category: 'Maintenance', amount: 3200, date: '6 July 2026', period: 'July 2026', paidTo: 'Turf Care Services', method: 'Cash', note: 'Pitch line marking and net repair', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'expense-transport-july', category: 'Transportation', amount: 2600, date: '8 July 2026', period: 'July 2026', paidTo: 'Safar Travels', method: 'Cash', note: 'U15 away friendly travel', recordedBy: adminDemoConfig.admin.name, source: 'seed' },

  ...seedSalaryExpenses('June 2026', 30),
  { id: 'expense-rent-june', category: 'Ground Rent', amount: 18000, date: '2 June 2026', period: 'June 2026', paidTo: 'GCC Football Ground', method: 'Bank Transfer', note: 'June ground rent', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'expense-equipment-june', category: 'Equipment', amount: 4200, date: '9 June 2026', period: 'June 2026', paidTo: 'Kerala Sports Depot', method: 'UPI', note: 'Goalkeeper gloves and cones', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'expense-tournament-june', category: 'Tournament', amount: 7500, date: '14 June 2026', period: 'June 2026', paidTo: 'District Football Association', method: 'Bank Transfer', note: 'U15 district league entry', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'expense-marketing-june', category: 'Marketing', amount: 2400, date: '18 June 2026', period: 'June 2026', paidTo: 'Palakkad Print House', method: 'UPI', note: 'Trial camp posters', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'expense-maintenance-june', category: 'Maintenance', amount: 2900, date: '22 June 2026', period: 'June 2026', paidTo: 'Turf Care Services', method: 'Cash', note: 'Drainage clearing before monsoon', recordedBy: adminDemoConfig.admin.name, source: 'seed' },

  ...seedSalaryExpenses('May 2026', 31),
  { id: 'expense-rent-may', category: 'Ground Rent', amount: 18000, date: '2 May 2026', period: 'May 2026', paidTo: 'GCC Football Ground', method: 'Bank Transfer', note: 'May ground rent', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'expense-events-may', category: 'Events', amount: 5600, date: '17 May 2026', period: 'May 2026', paidTo: 'Chalissery Community Hall', method: 'Cash', note: 'Parents open day', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'expense-equipment-may', category: 'Equipment', amount: 3100, date: '11 May 2026', period: 'May 2026', paidTo: 'Kerala Sports Depot', method: 'UPI', note: 'Training vests', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'expense-office-may', category: 'Office', amount: 1500, date: '5 May 2026', period: 'May 2026', paidTo: 'Chalissery Stationers', method: 'Cash', note: 'Attendance registers', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'expense-transport-may', category: 'Transportation', amount: 2200, date: '24 May 2026', period: 'May 2026', paidTo: 'Safar Travels', method: 'Cash', note: 'U13 friendly travel', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
];

/** Money in that is not a player fee. */
const seedIncomes: readonly AdminIncome[] = [
  { id: 'income-sponsorship-july', category: 'Sponsorship', amount: 18000, date: '1 July 2026', period: 'July 2026', receivedFrom: 'Chalissery Sports Hub', method: 'Bank Transfer', note: 'Quarterly kit sponsorship', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'income-camp-july', category: 'Camp Fees', amount: 12000, date: '5 July 2026', period: 'July 2026', receivedFrom: 'Summer camp batch 2', method: 'UPI', note: '8 camp participants', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'income-tournament-july', category: 'Tournament Fees', amount: 6000, date: '7 July 2026', period: 'July 2026', receivedFrom: 'Monsoon Cup entries', method: 'Cash', note: 'U13 and U15 squad entries', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'income-merch-july', category: 'Merchandise', amount: 4500, date: '9 July 2026', period: 'July 2026', receivedFrom: 'Academy jersey sales', method: 'Cash', note: '15 training jerseys', recordedBy: adminDemoConfig.admin.name, source: 'seed' },

  { id: 'income-camp-june', category: 'Camp Fees', amount: 18000, date: '6 June 2026', period: 'June 2026', receivedFrom: 'Summer camp batch 1', method: 'UPI', note: '12 camp participants', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'income-sponsorship-june', category: 'Sponsorship', amount: 15000, date: '1 June 2026', period: 'June 2026', receivedFrom: 'Chalissery Sports Hub', method: 'Bank Transfer', note: 'Monthly ground board sponsorship', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'income-tournament-june', category: 'Tournament Fees', amount: 5500, date: '13 June 2026', period: 'June 2026', receivedFrom: 'District league entries', method: 'Bank Transfer', note: 'Reimbursed squad entries', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'income-merch-june', category: 'Merchandise', amount: 3200, date: '20 June 2026', period: 'June 2026', receivedFrom: 'Academy jersey sales', method: 'Cash', note: '11 training jerseys', recordedBy: adminDemoConfig.admin.name, source: 'seed' },

  { id: 'income-sponsorship-may', category: 'Sponsorship', amount: 15000, date: '2 May 2026', period: 'May 2026', receivedFrom: 'Chalissery Sports Hub', method: 'Bank Transfer', note: 'Monthly ground board sponsorship', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'income-camp-may', category: 'Camp Fees', amount: 9500, date: '19 May 2026', period: 'May 2026', receivedFrom: 'Skills clinic', method: 'UPI', note: '7 clinic participants', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
  { id: 'income-merch-may', category: 'Merchandise', amount: 2800, date: '26 May 2026', period: 'May 2026', receivedFrom: 'Academy jersey sales', method: 'Cash', note: '9 training jerseys', recordedBy: adminDemoConfig.admin.name, source: 'seed' },
];

const seedApprovals: readonly AdminApproval[] = [
  { id: 'approval-enrolment-noel', kind: 'enrolment', title: 'Confirm U10 enrolment', summary: 'Noel James has completed the two-week trial and requests a full Foundation membership.', requestedBy: 'Coach Junaid', requestedOn: '10 July 2026', memberId: 'player-u10-19', amount: monthlyFeeFor('U10') },
  { id: 'approval-transfer-gokul', kind: 'squad-transfer', title: 'Squad transfer to U15', summary: 'Gokul Das is above the U13 age band from August and should move to the Performance Squad.', requestedBy: 'Coach Sandeep', requestedOn: '9 July 2026', memberId: 'player-u13-17', targetSquadId: 'u15' },
  { id: 'approval-concession-mazin', kind: 'fee-concession', title: 'Sibling fee concession', summary: 'A 20% sibling concession has been requested for the July billing cycle.', requestedBy: 'Front desk', requestedOn: '8 July 2026', memberId: 'player-u13-20', amount: Math.round(monthlyFeeFor('U13') * 0.2) },
  { id: 'approval-leave-nithin', kind: 'coach-leave', title: 'Coach leave request', summary: 'Nithin has requested leave from 18 to 26 July; goalkeeping cover is required for U13 and U15.', requestedBy: 'Coach Nithin', requestedOn: '7 July 2026' },
];

const seedActivity: readonly AdminActivityEntry[] = [
  { id: 'activity-payment-farhan', kind: 'payment', title: 'Fee payment recorded', summary: 'Farhan Ali · July 2026 · ₹1,200 by bank transfer.', at: 'Today, 9:40 AM' },
  { id: 'activity-announcement-holiday', kind: 'announcement', title: 'Academy announcement published', summary: 'Ground maintenance notice sent to all squads.', at: 'Yesterday, 6:15 PM' },
  { id: 'activity-enrolment-noel', kind: 'enrolment', title: 'Trial member added', summary: 'Noel James started a two-week trial with the U10 Foundation Squad.', at: '26 June 2026' },
  { id: 'activity-coach-ashil', kind: 'coach', title: 'Coach assignment updated', summary: 'Ashil added as assistant coach for the U13 squad.', at: '9 July 2026' },
  { id: 'activity-squad-u15', kind: 'squad', title: 'Squad schedule changed', summary: 'U15 Performance Squad moved to the evening batch.', at: '8 July 2026' },
];

export const adminAcademyProfile: AdminAcademyProfile = {
  id: sharedAcademyData.academy.id,
  name: sharedAcademyData.academy.name,
  shortName: sharedAcademyData.academy.shortName,
  registrationId: 'GCC/KL/2021/0184',
  establishedYear: 2021,
  address: 'Chalissery, Palakkad, Kerala 679536',
  phone: academySupportContact.phone,
  email: academySupportContact.email,
  grounds: [demoConfig.academy.primaryTrainingGround, 'Chalissery Turf Arena'],
};

export const seedAdminDirectory: AdminDirectory = {
  profile: adminAcademyProfile,
  members: seedMembers,
  coaches: seedCoaches,
  squads: seedSquads,
  feeRecords: buildFeeRecords(seedMembers),
  expenses: seedExpenses,
  incomes: seedIncomes,
  approvals: seedApprovals,
  activity: seedActivity,
};

export function searchAdminMembers(members: readonly AdminMember[], query: string): readonly AdminMember[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return members;
  return members.filter((member) => member.name.toLowerCase().includes(normalized) || member.playerId.toLowerCase().includes(normalized) || member.guardian.name.toLowerCase().includes(normalized) || member.squadName.toLowerCase().includes(normalized) || String(member.jerseyNumber) === normalized);
}

export function searchAdminCoaches(coaches: readonly AdminCoach[], query: string): readonly AdminCoach[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return coaches;
  return coaches.filter((coach) => coach.name.toLowerCase().includes(normalized) || coach.roleTitle.toLowerCase().includes(normalized) || coach.certification.toLowerCase().includes(normalized));
}

export function buildAdminOverview(members: readonly AdminMember[], coaches: readonly AdminCoach[], squads: readonly AdminSquad[], pendingApprovals: number): AdminOverview {
  const enrolled = members.filter((member) => member.enrolment !== 'left');
  const capacity = squads.reduce((total, squad) => total + squad.capacity, 0);
  const attendanceTotal = enrolled.reduce((total, member) => total + member.attendancePercent, 0);
  return {
    totalMembers: enrolled.length,
    activeMembers: members.filter((member) => member.enrolment === 'active').length,
    trialMembers: members.filter((member) => member.enrolment === 'trial').length,
    pausedMembers: members.filter((member) => member.enrolment === 'paused').length,
    totalCoaches: coaches.length,
    availableCoaches: coaches.filter((coach) => coach.availability === 'available').length,
    totalSquads: squads.length,
    capacityUsedPercent: capacity ? Math.round((enrolled.length / capacity) * 100) : 0,
    averageAttendance: enrolled.length ? Math.round(attendanceTotal / enrolled.length) : 0,
    pendingApprovals,
  };
}

export function buildCollectionSummary(feeRecords: readonly AdminFeeRecord[], period: string): AdminCollectionSummary {
  const scoped = feeRecords.filter((record) => record.period === period);
  const sum = (status: AdminFeeStatus) => scoped.filter((record) => record.status === status).reduce((total, record) => total + record.amount, 0);
  const collected = sum('paid');
  const pending = sum('pending');
  const overdue = sum('overdue');
  const billed = collected + pending + overdue;
  return {
    period,
    billed,
    collected,
    pending,
    overdue,
    collectionRate: billed ? Math.round((collected / billed) * 100) : 0,
    paidCount: scoped.filter((record) => record.status === 'paid').length,
    pendingCount: scoped.filter((record) => record.status === 'pending').length,
    overdueCount: scoped.filter((record) => record.status === 'overdue').length,
  };
}

export function buildSquadReports(members: readonly AdminMember[], squads: readonly AdminSquad[], feeRecords: readonly AdminFeeRecord[], period: string): readonly AdminSquadReport[] {
  return squads.map((squad) => {
    const squadMembers = members.filter((member) => member.squadId === squad.id && member.enrolment !== 'left');
    const squadFees = feeRecords.filter((record) => record.squadId === squad.id && record.period === period);
    const billed = squadFees.reduce((total, record) => total + record.amount, 0);
    const collected = squadFees.filter((record) => record.status === 'paid').reduce((total, record) => total + record.amount, 0);
    const attendanceTotal = squadMembers.reduce((total, member) => total + member.attendancePercent, 0);
    return {
      squadId: squad.id,
      squadName: squad.name,
      memberCount: squadMembers.length,
      capacity: squad.capacity,
      averageAttendance: squadMembers.length ? Math.round(attendanceTotal / squadMembers.length) : 0,
      collectionRate: billed ? Math.round((collected / billed) * 100) : 0,
      outstandingAmount: billed - collected,
    };
  });
}

/** Money In, Money Out, and Net for one period. Money In counts fees actually collected. */
export function buildMoneySummary(feeRecords: readonly AdminFeeRecord[], incomes: readonly AdminIncome[], expenses: readonly AdminExpense[], period: string): AdminMoneySummary {
  const collectedFees = feeRecords.filter((record) => record.period === period && record.status === 'paid');
  const periodIncomes = incomes.filter((income) => income.period === period);
  const periodExpenses = expenses.filter((expense) => expense.period === period);
  const feeIncome = collectedFees.reduce((total, record) => total + record.amount, 0);
  const otherIncome = periodIncomes.reduce((total, income) => total + income.amount, 0);
  const moneyOut = periodExpenses.reduce((total, expense) => total + expense.amount, 0);
  const moneyIn = feeIncome + otherIncome;
  return {
    period,
    moneyIn,
    feeIncome,
    otherIncome,
    moneyOut,
    net: moneyIn - moneyOut,
    incomeCount: collectedFees.length + periodIncomes.length,
    expenseCount: periodExpenses.length,
  };
}

export function buildExpenseBreakdown(expenses: readonly AdminExpense[], period: string): readonly AdminExpenseBreakdownRow[] {
  const periodExpenses = expenses.filter((expense) => expense.period === period);
  const total = periodExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const byCategory = new Map<ExpenseCategory, { amount: number; count: number }>();
  periodExpenses.forEach((expense) => {
    const current = byCategory.get(expense.category) ?? { amount: 0, count: 0 };
    byCategory.set(expense.category, { amount: current.amount + expense.amount, count: current.count + 1 });
  });
  return [...byCategory.entries()]
    .map<AdminExpenseBreakdownRow>(([category, entry]) => ({ category, amount: entry.amount, count: entry.count, share: total ? Math.round((entry.amount / total) * 100) : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

/** A salary is paid when a Coach Salary expense exists for that coach and period. */
export function buildCoachSalaries(coaches: readonly AdminCoach[], expenses: readonly AdminExpense[], period: string): readonly AdminCoachSalary[] {
  return coaches.map<AdminCoachSalary>((coach) => {
    const expense = expenses.find((item) => item.category === 'Coach Salary' && item.coachId === coach.id && item.period === period);
    return {
      coachId: coach.id,
      coachName: coach.name,
      roleTitle: coach.roleTitle,
      engagement: coach.engagement,
      period,
      amount: expense?.amount ?? coach.monthlySalary,
      status: expense ? 'paid' : 'pending',
      paidOn: expense?.date,
      method: expense?.method,
      expenseId: expense?.id,
    };
  });
}

export function searchAdminExpenses(expenses: readonly AdminExpense[], query: string): readonly AdminExpense[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return expenses;
  return expenses.filter((expense) => expense.paidTo.toLowerCase().includes(normalized) || expense.category.toLowerCase().includes(normalized) || expense.note.toLowerCase().includes(normalized));
}
