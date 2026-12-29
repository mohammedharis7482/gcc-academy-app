import { authService, isEmail, normalizeIndianPhone } from '@/services/auth-service';

describe('sign-in identifiers', () => {
  it.each([
    ['98460 31712', '+919846031712'],
    ['+91 98460 31712', '+919846031712'],
    ['919846031712', '+919846031712'],
    ['(984) 603-1712', '+919846031712'],
  ])('normalises the Indian mobile number %s', (input, expected) => {
    expect(normalizeIndianPhone(input)).toBe(expected);
  });

  it.each(['12345', '04912345678', 'sandeep@gccacademy.in', '+1 415 212 7777'])('rejects %s as a parent phone number', (input) => {
    expect(normalizeIndianPhone(input)).toBeNull();
  });

  it('recognises staff email addresses', () => {
    expect(isEmail('sandeep@gccacademy.in')).toBe(true);
    expect(isEmail(' sandeep@gccacademy.in ')).toBe(true);
    expect(isEmail('GCC-COACH-001')).toBe(false);
  });
});

describe('demo sign-in', () => {
  it('runs in demo mode by default, with no backend', () => {
    expect(authService.mode).toBe('demo');
  });

  it('signs in the demo coach and links the coach record', async () => {
    const result = await authService.signInWithPassword({ identifier: 'gcc-coach-001', password: 'coach123' });
    expect('session' in result && result.session.profileId).toBe('coach-sandeep');
  });

  it('refuses a wrong password', async () => {
    await expect(authService.signInWithPassword({ identifier: 'GCC-COACH-001', password: 'wrong' })).resolves.toEqual({ error: 'invalid' });
  });
});
