import { seedAdminDirectory } from '@/data/admin';
import { buildFeeReminder, buildPlayerProfile, feeUpdates, maskPhone } from '@/services/player-profile-service';
import { AdminFeeRecord } from '@/types/admin';

const ayaan = seedAdminDirectory.members.find((member) => member.id === 'player-ayaan')!;
const squad = seedAdminDirectory.squads.find((item) => item.id === ayaan.squadId);
const fees = seedAdminDirectory.feeRecords.filter((fee) => fee.memberId === ayaan.id);
const profileFor = (feeRecords: readonly AdminFeeRecord[]) => buildPlayerProfile({ member: ayaan, squad, coaches: seedAdminDirectory.coaches, fees: feeRecords });

describe('player profile from academy records', () => {
  it('uses the member record for guardian, joining date and plan', () => {
    const profile = profileFor(fees);
    expect(profile.guardian.name).toBe('Mohammed Shafi');
    expect(profile.academy.joiningDate).toBe('10 June 2024');
    expect(profile.identity.joinedYear).toBe(2024);
    expect(profile.academy.headCoach).toBe('Sandeep');
    expect(profile.academy.assistantCoaches).toEqual(['Junaid', 'Ashil', 'Nithin']);
  });

  it('masks the guardian phone number', () => {
    expect(maskPhone('+91 98460 31712')).toBe('+91 98XXXXXX12');
  });

  it('shows a pending current fee and a Home reminder', () => {
    const profile = profileFor(fees);
    expect(profile.currentFee?.status).toBe('pending');
    expect(buildFeeReminder(profile.currentFee)).toMatchObject({ title: 'July academy payment pending', dueDate: '15 July', amount: 1200 });
    expect(feeUpdates(profile, 'p-').map((update) => update.title)).toEqual(['July Academy Payment Pending', 'June Payment Recorded']);
  });

  it('moves a paid current fee into history and confirms it', () => {
    const paid = fees.map((fee) => fee.period === 'July 2026' ? { ...fee, status: 'paid' as const, paidOn: '11 July 2026', reference: 'UPI-77881' } : fee);
    const profile = profileFor(paid);
    expect(profile.currentFee).toBeNull();
    expect(profile.feeHistory[0]).toMatchObject({ period: 'July 2026', status: 'paid', receiptNumber: 'UPI-77881' });
    expect(buildFeeReminder(profile.currentFee)).toBeNull();
    expect(feeUpdates(profile, 'p-').map((update) => update.title)).toEqual(['July Payment Recorded']);
  });
});
