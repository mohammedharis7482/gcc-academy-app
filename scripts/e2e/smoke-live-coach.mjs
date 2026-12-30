// Phase 4b check: the Coach module on live data. Each coach action goes through the real screens of
// a live build and is confirmed in the local database; the parent then sees the result.
// Run after `npx supabase db reset` against a live-mode web build.
import { execFileSync } from 'node:child_process';
import { launch } from './cdp.mjs';

const BASE = process.env.BASE ?? 'http://localhost:8766';
const sql = (query) => execFileSync('docker', ['exec', 'supabase_db_gcc-academy-app', 'psql', '-U', 'postgres', '-tA', '-c', query]).toString().trim();
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 400) }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const signIn = async (identifier, secret, expect) => {
  await b.clearStorage(); await b.goto(BASE, 3500);
  await b.type('sign-in-identifier', identifier);
  if (/^\d{6}$/.test(secret)) { await b.tap('sign-in-submit'); await b.waitForText('Sign-in code', 8000); await b.type('sign-in-code', secret); }
  else await b.type('sign-in-password', secret);
  await b.tap('sign-in-submit');
  return b.waitForText(expect, 12000);
};
try {
  await b.goto(BASE, 3000);
  check('coach signs in', await signIn('sandeep@gccacademy.in', 'gcc-coach-2026', 'Sandeep'));

  // Schedule lists only the coach's own squad, from the backend.
  await b.tab('Coach Schedule tab');
  await wait(800);
  const schedule = await b.visibleText();
  check('schedule shows the U13 session from the backend', schedule.includes('U13 Development Squad') && !schedule.includes('U15 Performance Squad'), schedule.slice(0, 300));

  // Publish a session on the next training day.
  await b.click('Add schedule');
  check('schedule form opens with real upcoming dates', await b.waitForText('Publish Schedule', 6000) && !(await b.visibleText()).includes('July 2026'));
  const before = Number(sql(`select count(*) from training_sessions where squad_id = md5('squad-u13')::uuid`));
  await b.click('Publish Schedule');
  await wait(2500);
  const created = sql(`select id || '|' || session_date from training_sessions where squad_id = md5('squad-u13')::uuid and created_by = md5('user-sandeep')::uuid order by created_at desc limit 1`);
  const [sessionId, sessionDate] = created.split('|');
  check('the session is saved in the backend', Number(sql(`select count(*) from training_sessions where squad_id = md5('squad-u13')::uuid`)) === before + 1 && Boolean(sessionId), created);
  check('the session is on a U13 training day in the future', sessionDate > sql(`select current_date`), sessionDate);

  // Take attendance for it.
  await b.goto(BASE, 3500);
  await b.tab('Coach Attendance tab');
  await wait(800);
  const day = Number(sessionDate.slice(8));
  const sessionLabels = await b.evaluate(`[...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).filter((l) => / U1\\d/.test(l) && /, \\d{1,2}:\\d{2}/.test(l))`);
  const label = sessionLabels.find((item) => item.includes(`, ${day} `));
  check('attendance lists the new session', Boolean(label), JSON.stringify(sessionLabels));
  if (label) {
    await b.clickSelector(`[aria-label=${JSON.stringify(label)}]`);
    await b.tap('attendance-mark-all');
    await b.tap('attendance-save');
    await wait(2500);
  }
  check('attendance for the whole U13 roster is saved in the backend', sql(`select count(*) from attendance where session_id = '${sessionId}' and status = 'present'`) === '20'
    && sql(`select count(*) from training_sessions where id = '${sessionId}' and attendance_submitted_by = md5('user-sandeep')::uuid`) === '1');

  // Start the session plan.
  await b.goto(BASE, 3500);
  await b.tab('Coach Schedule tab');
  await wait(600);
  const plans = await b.evaluate(`document.querySelectorAll('[aria-label="Open session plan"]').length`);
  await b.clickSelector('[aria-label="Open session plan"]', { nth: plans - 1 });
  await wait(1500);
  await b.tap('coach-training-primary-action');
  await wait(2500);
  check('starting the session saves its plan in the backend', sql(`select status from training_plans where session_id = '${sessionId}'`) === 'in-progress', sql(`select count(*) from training_plans`));

  // Quick feedback for Farhan.
  await b.goto(BASE, 3500);
  await b.click('Add feedback for', { exact: false });
  await wait(1200);
  await b.click('Farhan Ali', { exact: false });
  await wait(800);
  await b.clickSelector('[aria-label^="Strength: "]');
  await b.clickSelector('[aria-label^="Improvement area: "]');
  await b.typeLabel('Coach comment', 'Sharp passing today. Keep your head up before receiving.');
  await b.tap('coach-assessment-save');
  await wait(2500);
  check('quick feedback is published in the backend', sql(`select count(*) from assessments where player_id = md5('player-u13-02')::uuid and comment like 'Sharp passing today%' and coach_id = md5('coach-sandeep')::uuid`) === '1');

  // Post an update to the squad and assign a Session.
  await b.goto(BASE, 3500);
  await b.tap('coach-post-update');
  await b.waitForText('Share a short academy', 6000);
  await b.typeLabel('Announcement title', 'Live water bottles');
  await b.typeLabel('Announcement message', 'Bring two water bottles to every session this week.');
  await b.click('Publish Update');
  await wait(2500);
  check('the coach update is saved for the U13 squad', sql(`select count(*) from announcements a join announcement_squads s on s.announcement_id = a.id where a.title = 'Live water bottles' and s.squad_id = md5('squad-u13')::uuid`) === '1');

  await b.goto(BASE, 3500);
  await b.waitForText('Assign Session', 10000);
  await wait(800);
  await b.tap('coach-assign-session');
  check('assign session screen opens', await b.waitForText('Choose an existing Academy Session video', 8000), (await b.visibleText()).slice(0, 300));
  await wait(800);
  await b.waitForText('Optional message', 8000);
  await b.click('Assign Session', { nth: -1 });
  await wait(2500);
  check('the Session assignment is saved for the squad', sql(`select count(*) from video_assignments va join video_assignment_targets t on t.assignment_id = va.id join videos v on v.id = va.video_id where v.slug = 'ball-control-basics' and t.squad_id = md5('squad-u13')::uuid`) === '1');

  // The parent sees the coach's work.
  check('parent signs in', await signIn('98460 31712', '123456', 'Ayaan'));
  await b.clickSelector('[aria-label^="Updates tab"]');
  await wait(800);
  const updates = await b.text();
  check('the parent sees the coach update', updates.includes('Live water bottles'), updates.slice(0, 400));
  check('the parent sees the assigned Session', updates.includes('Academy Session Assigned'), updates.slice(0, 400));
  check('the parent does not see Farhan\'s feedback', !updates.includes('Sharp passing today'));

  const errors = b.errors.filter((e) => !/AuthApiError|status of 4\d\d|Failed to load resource/.test(e));
  check('no unexpected runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, error.stack ?? error);
} finally {
  results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? ''));
  await b.close();
}
