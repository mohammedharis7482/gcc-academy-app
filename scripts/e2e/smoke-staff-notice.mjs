// Step 5 check: an Admin "Coaches Only" announcement reaches the coach and not the player.
import { launch } from './cdp.mjs';

const BASE = 'http://localhost:8766';
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 500) }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const signIn = async (id, pw, expect) => { await b.evaluate(`localStorage.removeItem('samp.auth.session')`); await b.goto(BASE, 3000); await b.type('sign-in-identifier', id); await b.type('sign-in-password', pw); await b.tap('sign-in-submit'); return b.waitForText(expect, 8000); };
try {
  await b.goto(BASE); await b.clearStorage();
  check('admin signs in', await signIn('GCC-ADMIN-001', 'admin123', 'ACADEMY CONTROL'));
  await b.click('Post Announcement');
  check('announcement form opens', await b.waitForText('Publish Announcement', 5000));
  await b.click('All Players');
  await b.click('Coaches Only');
  await b.type('admin-announcement-title', 'Staff meeting Friday');
  await b.type('admin-announcement-message', 'All coaches meet at the office at 4 PM on Friday.');
  await b.tap('admin-announcement-save');
  await wait(1500);
  const stored = await b.evaluate(`localStorage.getItem('samp.admin.operations')`);
  check('announcement saved for coaches', Boolean(stored && stored.includes('Staff meeting Friday') && stored.includes('"audience":"coaches"')), stored?.slice(0, 300));

  check('coach signs in', await signIn('GCC-COACH-001', 'coach123', 'Coach Sandeep'));
  const dash = await b.text();
  check('coach dashboard shows the staff notice', dash.includes('Staff meeting Friday'), dash.slice(dash.indexOf('Recent Activity') - 20, dash.indexOf('Recent Activity') + 300));
  await b.click('Staff meeting Friday', { exact: false });
  await wait(800);
  const detail = await b.text();
  check('notice detail opens with message', detail.includes('ACADEMY NOTICE') && detail.includes('All coaches meet at the office'), detail.slice(0, 400));

  check('player signs in', await signIn('GCC-U13-024', 'demo123', 'Ayaan'));
  await b.clickSelector('[aria-label^="Updates tab"]');
  check('player does not see the staff notice', !(await b.text()).includes('Staff meeting Friday'));
  check('no runtime errors', b.errors.length === 0, b.errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, error.stack ?? error);
} finally {
  results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? ''));
  await b.close();
}
