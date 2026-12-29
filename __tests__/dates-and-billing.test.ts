import { dateLabel, periodLabel, periodValue } from '@/config/billing';
import { ageFromDateOfBirth, dateOfBirthFromLabel, dateOfBirthInput, parseDateOfBirth, validateDateOfBirth } from '@/utils/date-of-birth';

describe('dates of birth', () => {
  it('parses DD/MM/YYYY and rejects impossible dates', () => {
    expect(parseDateOfBirth('04/02/2014')).toBe('2014-02-04');
    expect(parseDateOfBirth('4-2-2014')).toBe('2014-02-04');
    expect(parseDateOfBirth('31/02/2014')).toBeNull();
    expect(parseDateOfBirth('2014-02-04')).toBeNull();
  });

  it('round-trips through the edit field and the seed label', () => {
    expect(dateOfBirthInput('2014-02-04')).toBe('04/02/2014');
    expect(dateOfBirthFromLabel('04 January 2013')).toBe('2013-01-04');
  });

  it('works out age on a given day, counting the birthday', () => {
    expect(ageFromDateOfBirth('2013-07-11', new Date(2026, 6, 11))).toBe(13);
    expect(ageFromDateOfBirth('2013-07-12', new Date(2026, 6, 11))).toBe(12);
  });

  it('accepts academy ages and refuses others (demo date: 11 July 2026)', () => {
    expect(validateDateOfBirth('04/02/2014')).toEqual({ iso: '2014-02-04' });
    expect(validateDateOfBirth('04/02/2024')).toHaveProperty('error');
    expect(validateDateOfBirth('not a date')).toHaveProperty('error');
  });
});

describe('billing periods', () => {
  it('converts between labels and backend period values', () => {
    expect(periodValue('July 2026')).toBe('2026-07-01');
    expect(periodLabel('2026-12-01')).toBe('December 2026');
    expect(dateLabel('2026-07-15')).toBe('15 July 2026');
  });
});
