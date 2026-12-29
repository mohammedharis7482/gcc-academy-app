// Step 8 check (development build): Reset Demo Data restores every module, in storage and in memory.
import { launch } from './cdp.mjs';

const BASE = process.env.BASE ?? 'http://localhost:8767';
const b = await launch(9334);
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 500) }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const keys = () => b.evaluate(`Object.keys(localStorage).filter(k => k.startsWith('samp.')).sort()`);
const signIn = async (id, pw, expect) => { await b.evaluate(`localStorage.removeItem('samp.auth.session')`); await b.goto(BASE, 6000); await b.type('sign-in-identifier', id); await b.type('sign-in-password', pw); await b.tap('sign-in-submit'); return b.waitForText(expect, 15000); };
try {
  await b.goto(BASE, 8000); await b.clearStorage();

  // Make changes in two modules.
  check('coach signs in', await signIn('GCC-COACH-001', 'coach123', 'Coach Sandeep'));
  await b.tab('Coach Schedule tab');
  await b.click('Add schedule');
  await b.waitForText('Publish Schedule', 8000);
  await b.click('Publish Schedule');
  await wait(1500);
  check('coach schedule saved', (await b.evaluate(`localStorage.getItem('samp.academy.operations') || ''`)).includes('coach-created'));

  check('admin signs in', await signIn('GCC-ADMIN-001', 'admin123', 'ACADEMY CONTROL'));
  await b.click('Enrol Member');
  await b.waitForText('Add a player to an academy squad', 8000);
  await b.type('admin-member-name', 'Reset Test Kid');
  await b.type('admin-member-dob', '04/02/2015');
  await b.type('admin-member-guardian', 'Guardian R');
  await b.type('admin-member-phone', '+91 9876500000');
  await b.tap('admin-member-save');
  await wait(1500);
  check('admin enrolment saved', (await b.evaluate(`localStorage.getItem('samp.admin.operations') || ''`)).includes('Reset Test Kid'));

  // Reset from Admin Settings (dev only).
  await b.goto(BASE, 6000);
  await b.tab('Admin Settings tab');
  check('admin settings offers reset in development', await b.waitForText('Developer Demo', 5000));
  await b.tap('admin-reset-demo-data');
  await wait(600);
  const resetCount = await b.evaluate(`[...document.querySelectorAll('body *')].filter((el) => (el.innerText || '').trim() === 'Reset Demo Data' && ![...el.children].some((c) => (c.innerText || '').trim() === 'Reset Demo Data')).length`);
  await b.click('Reset Demo Data', { nth: resetCount - 1 });
  await wait(2000);
  const remaining = await keys();
  check('storage holds only the session and default values', JSON.stringify(remaining) === JSON.stringify(['samp.auth.session']) || remaining.every((k) => ['samp.auth.session', 'samp.learn.progress', 'samp.updates.readState', 'samp.settings.notifications', 'samp.settings.language', 'samp.training.plans', 'samp.assessments.records', 'samp.demo.version'].includes(k)), JSON.stringify(remaining));
  check('no Admin or Coach records left in storage', !remaining.includes('samp.admin.operations') && !remaining.includes('samp.academy.operations'), JSON.stringify(remaining));
  await b.tab('Admin Members tab');
  await b.type('admin-member-search', 'Reset Test');
  await wait(800);
  check('enrolled member gone from memory', !(await b.visibleText()).includes('Reset Test Kid'));

  // Sign in as the coach without reloading: in-memory schedules must be back to the seed.
  await b.tab('Admin Settings tab');
  await b.tap('admin-logout');
  await wait(500);
  await b.tap('admin-logout-confirm');
  await b.waitForText('Welcome back', 8000);
  await b.type('sign-in-identifier', 'GCC-COACH-001'); await b.type('sign-in-password', 'coach123'); await b.tap('sign-in-submit');
  await b.waitForText('Coach Sandeep', 15000);
  await b.tab('Coach Schedule tab');
  const schedule = await b.visibleText();
  check('coach-created schedule gone from memory', !schedule.includes('21 July 2026'), schedule.slice(0, 500));
  const errors = b.errors.filter((e) => !/Warning:|DevTools|Download the React DevTools/.test(e));
  check('no runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, error.stack ?? error);
} finally {
  results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? ''));
  await b.close();
}
