// Step 6 check: a session the coach schedules can take attendance, has a plan, and reaches the player.
import { launch } from './cdp.mjs';

const BASE = 'http://localhost:8766';
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 500) }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const signIn = async (id, pw, expect) => { await b.evaluate(`localStorage.removeItem('samp.auth.session')`); await b.goto(BASE, 3000); await b.type('sign-in-identifier', id); await b.type('sign-in-password', pw); await b.tap('sign-in-submit'); return b.waitForText(expect, 8000); };
const stored = async (key) => JSON.parse((await b.evaluate(`localStorage.getItem(${JSON.stringify(key)})`)) ?? 'null')?.value;
try {
  await b.goto(BASE); await b.clearStorage();
  check('coach signs in', await signIn('GCC-COACH-001', 'coach123', 'Coach Sandeep'));

  // Publish a new U13 session for 21 July.
  await b.tab('Coach Schedule tab');
  await b.click('Add schedule');
  check('schedule form opens', await b.waitForText('Publish Schedule', 5000));
  check('assigned coach is the signed-in coach', (await b.evaluate(`!!document.querySelector('[aria-label="Assigned Coach Sandeep"]')`)) === true);
  await b.click('Publish Schedule');
  await wait(1500);
  const ops = await stored('samp.academy.operations');
  const created = ops?.schedules?.find((item) => item.source === 'coach-created');
  check('schedule saved', Boolean(created), JSON.stringify(ops?.schedules?.map((s) => s.id)));

  // Attendance can be taken for it.
  await b.goto(BASE, 3000);
  await b.tab('Coach Attendance tab');
  const shortDate = created ? `${Number(created.date.slice(8))} Jul` : '';
  const selector = created ? `[aria-label^="${created.dateLabel.includes(',') ? created.dateLabel : ''}"]` : '';
  const sessionLabels = await b.evaluate(`[...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).filter(l => / U1\\d/.test(l) && /, \\d{1,2}:\\d{2}/.test(l))`);
  const newLabel = sessionLabels.find((label) => created && label.includes(`${Number(created.date.slice(8))} July 2026`) && label.includes('U13'));
  check('attendance lists the new session', Boolean(newLabel), JSON.stringify(sessionLabels));
  if (newLabel) {
    await b.clickSelector(`[aria-label=${JSON.stringify(newLabel)}]`);
    await b.tap('attendance-mark-all');
    await b.tap('attendance-save');
    await wait(1200);
    const confirmText = await b.text();
    const confirm = confirmText.match(/Save Attendance|Confirm|Submit Attendance/g)?.pop();
    if (confirm && !(await stored('samp.attendance.records'))?.records?.some((r) => r.sessionId === created.id)) { await b.click(confirm).catch(() => {}); await wait(1200); }
    const att = await stored('samp.attendance.records');
    const record = att?.records?.find((r) => r.sessionId === created.id);
    check('attendance saved for the new session', Boolean(record), JSON.stringify(att?.records?.map((r) => r.sessionId)));
    check('attendance savedAt is on the demo date, not the device date', record?.savedAt?.startsWith('2026-07-1'), record?.savedAt);
    check('attendance covers the U13 roster', record?.entries?.length >= 20 && record.entries.every((e) => e.status === 'present'), record?.entries?.length);
  }

  // It has a session plan.
  await b.goto(BASE, 3000);
  await b.tab('Coach Schedule tab');
  const planButtons = await b.evaluate(`document.querySelectorAll('[aria-label="Open session plan"]').length`);
  check('every active U13 schedule offers a session plan', planButtons >= 2, planButtons);
  const scheduleText = await b.visibleText();
  check('schedule lists only the coach\'s squads', !scheduleText.includes('U10 Foundation Squad') && !scheduleText.includes('U15 Performance Squad'), scheduleText.slice(0, 400));
  await b.clickSelector('[aria-label="Open session plan"]', { nth: planButtons - 1 });
  await wait(2000);
  const plan = await b.visibleText();
  check('plan opens for the coach-created session', created && plan.includes(created.dateLabel.replace(/^\w+, /, '')), plan.slice(0, 500));

  // The player sees the session and its attendance.
  check('player signs in', await signIn('GCC-U13-024', 'demo123', 'Ayaan'));
  await b.tab('Progress tab');
  const progress = await b.text();
  check('player attendance history includes the new session', created && progress.includes(`${Number(created.date.slice(8))} July`), progress.slice(0, 600));
  check('no runtime errors', b.errors.length === 0, b.errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, error.stack ?? error);
} finally {
  results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? ''));
  await b.close();
}
