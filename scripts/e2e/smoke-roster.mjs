// Step 2 check: a member enrolled by Admin through the real form appears on the Coach roster.
import { launch } from './cdp.mjs';

const BASE = 'http://localhost:8766';
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail }) });
const signIn = async (id, pw, expect) => { await b.evaluate(`localStorage.removeItem('samp.auth.session')`); await b.goto(BASE, 3000); await b.type('sign-in-identifier', id); await b.type('sign-in-password', pw); await b.tap('sign-in-submit'); return b.waitForText(expect, 8000); };
try {
  await b.goto(BASE); await b.clearStorage();
  check('admin signs in', await signIn('GCC-ADMIN-001', 'admin123', 'ACADEMY CONTROL'));
  await b.click('Enrol Member');
  check('enrol form open', await b.waitForText('Add a player to an academy squad'));
  await b.click('U10 Foundation Squad', { exact: false });
  await b.click('U13 Development Squad', { exact: false });
  await b.type('admin-member-name', 'Test Kid Rahman');
  await b.type('admin-member-dob', '04/02/2014');
  await b.type('admin-member-guardian', 'Rahman K');
  await b.type('admin-member-phone', '+91 9876543210');
  await b.tap('admin-member-save');
  await new Promise((r) => setTimeout(r, 1500));
  const afterSave = await b.text();
  check('enrolment saved', afterSave.includes('Test Kid Rahman'), afterSave.slice(0, 300));
  const stored = await b.evaluate(`localStorage.getItem('samp.admin.operations')`);
  check('enrolment persisted', Boolean(stored && stored.includes('Test Kid Rahman')));

  check('coach signs in', await signIn('GCC-COACH-001', 'coach123', 'Coach Sandeep'));
  await b.tab('Coach Players tab');
  await b.type('coach-player-search', 'Test Kid');
  await new Promise((r) => setTimeout(r, 800));
  const roster = await b.text();
  check('coach roster shows Admin-enrolled member', roster.includes('Test Kid Rahman'), roster.slice(0, 400));
  if (roster.includes('Test Kid Rahman')) {
    await b.click('Test Kid Rahman', { exact: false });
    const detail = await b.text();
    check('new member detail opens', detail.includes('Test Kid Rahman') && !detail.includes('not found'), detail.slice(0, 400));
  }
  await b.goto(BASE, 3000); await b.tab('Coach Attendance tab');
  const att = await b.text();
  check('attendance roster shows new member', att.includes('Test Kid Rahman'), att.slice(0, 300));
  check('no runtime errors', b.errors.length === 0, b.errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, String(error));
} finally {
  console.log(JSON.stringify(results, null, 1));
  await b.close();
}
