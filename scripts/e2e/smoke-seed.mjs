// Step 7 check: the named demo stories agree with the derived records.
import { launch } from './cdp.mjs';

const BASE = 'http://localhost:8766';
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 500) }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const labels = (re) => b.evaluate(`[...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).filter(l => ${re}.test(l))`);
const signIn = async (id, pw, expect) => { await b.evaluate(`localStorage.removeItem('samp.auth.session')`); await b.goto(BASE, 3000); await b.type('sign-in-identifier', id); await b.type('sign-in-password', pw); await b.tap('sign-in-submit'); return b.waitForText(expect, 8000); };
try {
  await b.goto(BASE); await b.clearStorage();
  check('admin signs in', await signIn('GCC-ADMIN-001', 'admin123', 'ACADEMY CONTROL'));

  await b.tab('Admin Finance tab');
  await b.type('admin-fee-search', 'Farhan');
  await b.clickSelector('[aria-label="Fee status: Paid"]');
  await wait(700);
  const farhan = await labels('/^Farhan Ali, July 2026/');
  check('Farhan July fee is paid (matches activity)', farhan.some((l) => /paid/i.test(l)), JSON.stringify(farhan));
  await b.evaluate(`(() => { const el = document.querySelector('[data-testid="admin-fee-search"]'); el.focus(); el.select(); })()`);
  await b.type('admin-fee-search', 'Mazin');
  await b.clickSelector('[aria-label="Fee status: Pending"]');
  await wait(700);
  const mazinBefore = await labels('/^Mazin A., July 2026/');
  check('Mazin July fee is due before the concession', mazinBefore.some((l) => /₹1,200/.test(l) && /pending|overdue/i.test(l)), JSON.stringify(mazinBefore));
  const collectedBefore = await labels('/^Money In/');

  await b.tab('Admin Members tab');
  await b.type('admin-member-search', 'Noel');
  await wait(700);
  const noel = await b.visibleText();
  check('Noel is on trial (matches approval)', /Noel James[\s\S]{0,200}Trial/i.test(noel), noel.slice(noel.indexOf('Noel') - 50, noel.indexOf('Noel') + 250));

  await b.tab('Admin Coaches tab');
  const coaches = await b.visibleText();
  check('Niyas is a coach record', coaches.includes('Niyas') && coaches.includes('Fitness Coach'), coaches.slice(0, 600));

  // Approve Mazin's concession.
  await b.tab('Admin Overview tab');
  await b.clickSelector('[aria-label^="Open approval queue"]');
  await wait(800);
  await b.clickSelector('[aria-label="Approve: Sibling fee concession"]');
  await wait(500);
  const approveCount = await b.evaluate(`[...document.querySelectorAll('body *')].filter((el) => (el.innerText || '').trim() === 'Approve' && ![...el.children].some((c) => (c.innerText || '').trim() === 'Approve')).length`);
  await b.click('Approve', { nth: approveCount - 1 });
  await wait(1200);
  const decisions = JSON.parse((await b.evaluate(`localStorage.getItem('samp.admin.operations')`)) ?? 'null')?.value?.decisions ?? [];
  check('concession approval saved', decisions.some((d) => d.approvalId === 'approval-concession-mazin' && d.state === 'approved'), JSON.stringify(decisions));
  await b.goto(BASE, 3000);
  await b.tab('Admin Finance tab');
  await b.type('admin-fee-search', 'Mazin');
  await wait(700);
  const mazinAfter = await labels('/^Mazin A., July 2026/');
  check('concession reduces Mazin to ₹960 due', mazinAfter.some((l) => /₹960/.test(l) && /pending|overdue/i.test(l)), JSON.stringify(mazinAfter));
  const collectedAfter = await labels('/^Money In/');
  check('money already collected is unchanged', JSON.stringify(collectedBefore) === JSON.stringify(collectedAfter), `${collectedBefore} -> ${collectedAfter}`);

  check('player signs in', await signIn('GCC-U13-024', 'demo123', 'Ayaan'));
  await b.tab('Profile tab');
  const profile = await b.visibleText();
  check('player sees all U13 assistant coaches', profile.includes('Junaid') && profile.includes('Ashil') && profile.includes('Nithin'), profile.slice(profile.indexOf('Academy Information'), profile.indexOf('Academy Information') + 500));
  check('no runtime errors', b.errors.length === 0, b.errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, error.stack ?? error);
} finally {
  results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? ''));
  await b.close();
}
