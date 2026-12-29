// Step 4 check: the fee payment chain. Admin records a payment; the Player sees it everywhere.
import { launch } from './cdp.mjs';

const BASE = 'http://localhost:8766';
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 500) }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const signIn = async (id, pw, expect) => { await b.evaluate(`localStorage.removeItem('samp.auth.session')`); await b.goto(BASE, 3000); await b.type('sign-in-identifier', id); await b.type('sign-in-password', pw); await b.tap('sign-in-submit'); return b.waitForText(expect, 8000); };
try {
  await b.goto(BASE); await b.clearStorage();

  // Before: the Player sees July pending everywhere, with one consistent story.
  check('player signs in', await signIn('GCC-U13-024', 'demo123', 'Ayaan'));
  const home = await b.text();
  check('home shows July payment pending', /July academy payment pending/i.test(home), home.slice(0, 600));
  await b.tab('Profile tab');
  const profile = await b.text();
  check('profile guardian is Mohammed Shafi (Father)', profile.includes('Mohammed Shafi') && profile.includes('Father'), profile.slice(0, 900));
  check('profile join date matches records (2024)', profile.includes('10 June 2024') || profile.includes('2024'), profile.slice(0, 900));
  check('profile guardian phone is masked', /\+91 98X+12/.test(profile), profile.match(/\+91[^\n]*/g));
  await b.clickSelector('[aria-label^="Updates tab"]');
  const updates = await b.text();
  check('updates has July payment reminder', updates.includes('July Academy Payment Pending'), updates.slice(0, 600));
  check('updates has June payment recorded', updates.includes('June Payment Recorded'), updates.slice(0, 600));

  // Admin records the July payment through the real form.
  check('admin signs in', await signIn('GCC-ADMIN-001', 'admin123', 'ACADEMY CONTROL'));
  await b.tab('Admin Finance tab');
  await b.type('admin-fee-search', 'Ayaan');
  await wait(800);
  await b.clickSelector('[aria-label^="Ayaan Mohammed, July 2026"]');
  check('fee record opens', await b.waitForText('Record Payment', 5000), (await b.text()).slice(0, 400));
  await b.type('admin-payment-reference', 'UPI-77881');
  await b.tap('admin-payment-save');
  await wait(800);
  const afterTap = await b.text();
  if (/Confirm|Collect/.test(afterTap) && !afterTap.includes('Paid')) {
    // A confirmation dialog may follow; press its confirm action.
    const confirm = afterTap.match(/(Confirm[^\n]*|Record Payment|Collect ₹[\d,]+)/g)?.pop();
    if (confirm) await b.click(confirm).catch(() => {});
    await wait(1200);
  }
  const stored = await b.evaluate(`localStorage.getItem('samp.admin.operations')`);
  check('payment persisted', Boolean(stored && stored.includes('fee-player-ayaan-current') && stored.includes('UPI-77881')), stored?.slice(0, 300));

  // After: the Player sees it as paid.
  check('player signs in again', await signIn('GCC-U13-024', 'demo123', 'Ayaan'));
  const homeAfter = await b.text();
  check('home no longer shows payment pending', !/payment pending/i.test(homeAfter), homeAfter.slice(0, 600));
  await b.tab('Profile tab');
  check('profile shows payments up to date', (await b.text()).includes('Payments up to date'));
  await b.clickSelector('[aria-label="View payment history"]');
  await wait(800);
  const fees = await b.text();
  check('payments screen opened', fees.includes('Monthly status and recorded payment history'), fees.slice(0, 300));
  check('payments screen shows no pending payment', fees.includes('No pending payment'), fees.slice(fees.indexOf('Payments'), fees.indexOf('Payments') + 400));
  check('payments screen shows July paid with reference', fees.includes('Receipt UPI-77881'), fees.slice(fees.indexOf('Payments'), fees.indexOf('Payments') + 700));
  await b.goto(BASE, 3000);
  await b.clickSelector('[aria-label^="Updates tab"]');
  const updatesAfter = await b.text();
  check('updates shows July payment recorded', updatesAfter.includes('July Payment Recorded'), updatesAfter.slice(0, 600));
  check('July reminder removed', !updatesAfter.includes('July Academy Payment Pending'), updatesAfter.slice(0, 600));
  check('no runtime errors', b.errors.length === 0, b.errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, error.stack ?? error);
} finally {
  results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? ''));
  await b.close();
}
