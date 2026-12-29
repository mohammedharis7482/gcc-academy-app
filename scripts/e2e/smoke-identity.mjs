// Step 3 check: screens follow the signed-in user, not fixed demo IDs.
import { launch } from './cdp.mjs';

const BASE = 'http://localhost:8766';
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 400) }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const signIn = async (id, pw, expect) => { await b.evaluate(`localStorage.removeItem('samp.auth.session')`); await b.goto(BASE, 3000); await b.type('sign-in-identifier', id); await b.type('sign-in-password', pw); await b.tap('sign-in-submit'); return b.waitForText(expect, 8000); };
try {
  await b.goto(BASE); await b.clearStorage();

  // A. Coach identity
  check('coach signs in', await signIn('GCC-COACH-001', 'coach123', 'Coach Sandeep'));
  const dash = await b.text();
  check('dashboard shows coach squad', dash.includes('U13 Development Squad'), dash.slice(0, 300));
  check('dashboard task names the squad', dash.includes('U13 attendance') || dash.includes('Complete U13 attendance'), dash);
  const stored = await b.evaluate(`localStorage.getItem('samp.auth.session')`);
  check('session carries profileId', stored.includes('"profileId":"coach-sandeep"'), stored);
  await b.tab('Coach Profile tab');
  const profile = await b.text();
  check('profile shows coach initials', /\nS\n/.test(profile) && profile.includes('Coach Sandeep'), profile.slice(0, 200));

  // B. Coach announcement reaches the player
  await b.tab('Coach Dashboard tab');
  await b.click('Post Update');
  check('post update form opens', await b.waitForText('Share a short academy', 5000));
  await b.typeLabel('Announcement title', 'Bring water bottles');
  await b.typeLabel('Announcement message', 'Hot weather this week, every player brings two bottles.');
  await b.click('Publish Update');
  await wait(1500);
  check('player signs in', await signIn('GCC-U13-024', 'demo123', 'Ayaan'));
  await b.clickSelector('[aria-label^="Updates tab"]');
  const updates = await b.text();
  check('coach post reaches player Updates', updates.includes('Bring water bottles'), updates.slice(0, 400));

  // C. A squad transfer changes what the player sees
  await b.tab('Home tab');
  const homeBefore = await b.text();
  check('home names U13 coach', homeBefore.includes('Sandeep'), homeBefore.slice(0, 400));
  const ops = await b.evaluate(`localStorage.getItem('samp.admin.operations')`);
  const payload = ops ? JSON.parse(ops).value : { payments: [], decisions: [], enrolments: [], coaches: [], announcements: [], squadOverrides: [], expenses: [], incomes: [], memberOverrides: [] };
  payload.memberOverrides = [{ memberId: 'player-ayaan', name: 'Ayaan Mohammed', age: 13, position: 'Midfielder', plan: 'Monthly Foundation', enrolment: 'active', squadId: 'u15', guardian: { name: 'Mohammed Shafi', relationship: 'Father', phone: '+91 9800000012', email: 'g@x.in' }, updatedOn: '11 July 2026', updatedBy: 'Admin' }];
  await b.setStorage({ 'samp.admin.operations': payload });
  await b.goto(BASE, 3500);
  await b.tab('Profile tab').catch(() => {});
  await b.tab('Home tab');
  const homeAfter = await b.text();
  check('after transfer, home no longer shows U13 coach feedback name', !homeAfter.includes('Coach Sandeep') || homeAfter.includes('Ramshad'), homeAfter.slice(0, 500));
  await b.clickSelector('[aria-label^="Updates tab"]');
  const updatesAfter = await b.text();
  check('U13-only coach post no longer shown to U15 player', !updatesAfter.includes('Bring water bottles'), updatesAfter.slice(0, 300));
  check('no runtime errors', b.errors.length === 0, b.errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, error.stack ?? error);
} finally {
  results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? ''));
  await b.close();
}
