// Phase 4c check: the Player/Parent module on live data. Run after `npx supabase db reset` against a
// live-mode web build. Links a second child to Ayaan's parent first, to test the child switcher.
import { execFileSync } from 'node:child_process';
import { launch } from './cdp.mjs';

const BASE = process.env.BASE ?? 'http://localhost:8766';
const sql = (query) => execFileSync('docker', ['exec', 'supabase_db_gcc-academy-app', 'psql', '-U', 'postgres', '-tA', '-c', query]).toString().trim();
const parent = `md5('user-ayaan-parent')::uuid`;
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 400) }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  // A sibling: Favas P. (U10) is linked to the same guardian account as Ayaan.
  sql(`insert into player_guardians (player_id, guardian_id, is_primary) values (md5('player-u10-04')::uuid, md5('guardian-' || md5('player-ayaan')::uuid)::uuid, false) on conflict do nothing`);

  await b.goto(BASE, 3000); await b.clearStorage(); await b.goto(BASE, 3500);
  await b.type('sign-in-identifier', '98460 31712'); await b.tap('sign-in-submit');
  await b.waitForText('Sign-in code', 8000); await b.type('sign-in-code', '123456'); await b.tap('sign-in-submit');
  check('parent signs in to the first child', await b.waitForText('Ayaan', 12000));

  // Updates come from live records only, and read state is saved to the backend.
  await b.clickSelector('[aria-label^="Updates tab"]');
  await wait(1200);
  const updates = await b.visibleText();
  check('updates show live records (announcement, fee reminder, assigned Session)', updates.includes('Ground maintenance this weekend') && /Academy Payment Pending/.test(updates) && updates.includes('Academy Session Assigned'), updates.slice(0, 500));
  check('updates leave out the scripted demo items', !updates.includes('Weekend Training Time Updated') && !updates.includes('June Payment Recorded'), updates.slice(0, 500));
  await b.click('Ground maintenance this weekend', { exact: false });
  await wait(1500);
  check('opening an update saves it as read in the backend', sql(`select count(*) from feed_reads where profile_id = ${parent} and item_key like '%announcement-%'`) === '1', sql(`select string_agg(item_key, ',') from feed_reads`));

  // Academy Session progress is saved for the child.
  await b.goto(BASE, 3500);
  await b.tab('Sessions tab');
  await wait(800);
  const sessionsText = await b.visibleText();
  check('assigned Session due dates read as dates, not database values', !/DUE \d{4}-\d{2}-\d{2}/.test(sessionsText), sessionsText.slice(0, 300));
  await b.tap('learn-lesson-weak-foot-passing-drill');
  await b.waitForSelector('[aria-label="Mark Weak-foot Passing Drill complete"]', 8000);
  await b.clickSelector('[aria-label="Mark Weak-foot Passing Drill complete"]');
  await wait(2000);
  check('completing a Session saves progress for the child', sql(`select status from video_progress vp join videos v on v.id = vp.video_id where vp.player_id = md5('player-ayaan')::uuid and v.slug = 'weak-foot-passing-drill'`) === 'completed');

  // Notification settings are saved to the account.
  await b.goto(BASE, 3500);
  await b.tab('Profile tab');
  await b.click('Notification Settings', { exact: false });
  await wait(1000);
  await b.clickSelector('[aria-label="Payment reminders notifications"]');
  await wait(1500);
  check('turning off payment reminders is saved to the account', sql(`select fee_reminders from notification_preferences where profile_id = ${parent}`) === 'f');

  // The child switcher shows both children and switches every screen.
  await b.goto(BASE, 3500);
  await b.tab('Profile tab');
  check('profile lists both children', await b.waitForText('Your Children', 6000) && (await b.visibleText()).includes('Favas P.'));
  await b.tap('profile-child-GCC-U10-004');
  await wait(2000);
  await b.tab('Home tab');
  await wait(1200);
  const home = await b.visibleText();
  check('switching shows the second child on Home', home.includes('Favas P.') && home.includes('U10 Foundation Squad'), home.slice(0, 300));
  await b.tab('Progress tab');
  await wait(800);
  await b.click('Performance');
  await wait(800);
  const progress = await b.visibleText();
  check('a child without a review sees an honest empty state, not another child\'s history', progress.includes('No coach review yet') && !progress.includes('Weak-foot'), progress.slice(0, 500));
  check('the switch survives a reload', (await (async () => { await b.goto(BASE, 4000); return (await b.visibleText()).includes('Favas P.'); })()));
  await b.tab('Profile tab');
  await b.tap('profile-child-GCC-U13-024');
  await wait(2000);
  await b.tab('Home tab');
  check('switching back shows Ayaan again', (await b.visibleText()).includes('Ayaan Mohammed'));

  const errors = b.errors.filter((e) => !/AuthApiError|status of 4\d\d|Failed to load resource/.test(e));
  check('no unexpected runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, error.stack ?? error);
} finally {
  results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? ''));
  await b.close();
}
