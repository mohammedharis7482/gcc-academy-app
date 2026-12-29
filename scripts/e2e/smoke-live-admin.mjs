// Phase 4a check: the Admin module on live data. Each Admin action goes through the real screens
// of a live build and is confirmed in the local database. Run after `npx supabase db reset`.
import { execFileSync } from 'node:child_process';
import { launch } from './cdp.mjs';

const BASE = process.env.BASE ?? 'http://localhost:8766';
const sql = (query) => execFileSync('docker', ['exec', 'supabase_db_gcc-academy-app', 'psql', '-U', 'postgres', '-tA', '-c', query]).toString().trim();
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 400) }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const lastLeaf = (label) => b.evaluate(`[...document.querySelectorAll('body *')].filter((el) => (el.innerText || '').trim() === ${JSON.stringify(label)} && ![...el.children].some((c) => (c.innerText || '').trim() === ${JSON.stringify(label)})).length`);
const signIn = async (identifier, secret) => {
  await b.clearStorage(); await b.goto(BASE, 3500);
  await b.type('sign-in-identifier', identifier);
  if (secret.length === 6 && /^\d+$/.test(secret)) { await b.tap('sign-in-submit'); await b.waitForText('Sign-in code', 8000); await b.type('sign-in-code', secret); }
  else await b.type('sign-in-password', secret);
  await b.tap('sign-in-submit');
};
try {
  await b.goto(BASE, 3000);
  await signIn('admin@gccacademy.in', 'gcc-admin-2026');
  check('owner signs in', await b.waitForText('ACADEMY CONTROL', 12000));

  // Overview reads the backend.
  const overview = await b.evaluate(`[...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).filter((l) => /^(Members|Coaches|Squads): /.test(l))`);
  check('overview counts come from the backend (60 members, 6 coaches, 3 squads)', overview.includes('Members: 60') && overview.includes('Coaches: 6') && overview.includes('Squads: 3'), JSON.stringify(overview));
  const period = sql(`select to_char(current_date, 'FMMonth YYYY')`);
  check('the billing period is the real current month', (await b.text()).toUpperCase().includes(period.toUpperCase()), period);

  // Every Admin tab renders.
  for (const tab of ['Admin Members tab', 'Admin Coaches tab', 'Admin Finance tab', 'Admin Settings tab']) {
    await b.tab(tab);
    const text = await b.visibleText();
    check(`${tab} renders live data`, !/could not be loaded|not found/i.test(text) && !/\bundefined\b|\bNaN\b/.test(text), text.slice(0, 200));
  }

  // Record Ayaan's fee payment.
  await b.tab('Admin Finance tab');
  await b.type('admin-fee-search', 'Ayaan');
  await wait(700);
  await b.clickSelector(`[aria-label^="Ayaan Mohammed, ${period}"]`);
  check('fee record opens', await b.waitForText('Record Payment', 6000));
  await b.type('admin-payment-reference', 'UPI-LIVE-1');
  await b.tap('admin-payment-save');
  await wait(2500);
  check('payment is saved in the database with a receipt', sql(`select count(*) from payments p join fees f on f.id = p.fee_id where f.player_id = md5('player-ayaan')::uuid and f.period = date_trunc('month', current_date) and p.reference = 'UPI-LIVE-1' and p.receipt_number like 'GCC-R-%'`) === '1');
  check('the audit log names the owner as the recorder', sql(`select count(*) from audit_log where table_name = 'payments' and actor_id = md5('user-owner')::uuid`) === '1');

  // Enrol a member with a date of birth.
  await b.goto(BASE, 3500);
  await b.click('Enrol Member');
  await b.waitForText('Add a player to an academy squad', 6000);
  await b.click('U10 Foundation Squad', { exact: false });
  await b.click('U13 Development Squad', { exact: false });
  await b.type('admin-member-name', 'Live Test Kid');
  await b.type('admin-member-dob', '04/02/2014');
  await b.type('admin-member-guardian', 'Live Guardian');
  await b.type('admin-member-phone', '+91 9876501234');
  await b.tap('admin-member-save');
  await wait(2500);
  check('enrolment creates the player, guardian and first fee', sql(`select count(*) from players p join player_guardians pg on pg.player_id = p.id join fees f on f.player_id = p.id where p.full_name = 'Live Test Kid' and p.date_of_birth = '2014-02-04'`) === '1');

  // Approve Mazin's concession.
  await b.goto(BASE, 3500);
  await b.clickSelector('[aria-label^="Open approval queue"]');
  await wait(1000);
  await b.clickSelector('[aria-label="Approve: Sibling fee concession"]');
  await wait(500);
  await b.click('Approve', { nth: (await lastLeaf('Approve')) - 1 });
  await wait(2500);
  check('approving the concession applies it in the database', sql(`select base_amount - concession_amount from fees where player_id = md5('player-u13-20')::uuid and period = date_trunc('month', current_date)`) === '960');

  // Post an announcement to coaches.
  await b.goto(BASE, 3500);
  await b.click('Post Announcement');
  await b.waitForText('Publish Announcement', 6000);
  await b.click('All Players');
  await b.click('Coaches Only');
  await b.type('admin-announcement-title', 'Live staff meeting');
  await b.type('admin-announcement-message', 'Coaches meet at the office on Friday at 4 PM.');
  await b.tap('admin-announcement-save');
  await wait(2500);
  check('the announcement is saved for coaches', sql(`select count(*) from announcements where title = 'Live staff meeting' and audience = 'coaches' and author_id = md5('user-owner')::uuid`) === '1');

  // Record an expense and pay a salary.
  await b.goto(BASE, 3500);
  await b.tab('Admin Finance tab');
  await b.tap('admin-finance-add-expense');
  await b.waitForText('Add Expense', 6000);
  const expenseInputs = await b.evaluate(`[...document.querySelectorAll('input, textarea')].map((e) => e.getAttribute('data-testid')).filter(Boolean)`);
  const amountId = expenseInputs.find((id) => /amount/.test(id)); const paidToId = expenseInputs.find((id) => /paid|payee|to/.test(id));
  if (amountId && paidToId) {
    await b.type(amountId, '750'); await b.type(paidToId, 'Live Vendor');
    const saveId = await b.evaluate(`[...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')).find((id) => /expense.*save|save.*expense/.test(id))`);
    if (saveId) await b.tap(saveId);
    await wait(2500);
  }
  check('the expense is saved in the database', sql(`select count(*) from expenses where paid_to = 'Live Vendor' and amount = 750 and period = date_trunc('month', current_date)`) === '1', JSON.stringify(expenseInputs));

  await b.goto(BASE, 3500);
  await b.tab('Admin Finance tab');
  await b.tap('admin-finance-salaries');
  await b.waitForText('Sandeep', 6000);
  const payButtons = await b.evaluate(`[...document.querySelectorAll('[aria-label^="Pay"]')].map((e) => e.getAttribute('aria-label'))`);
  const payLabel = payButtons.find((label) => /Sandeep/.test(label));
  if (payLabel) {
    await b.clickSelector(`[aria-label=${JSON.stringify(payLabel)}]`);
    await wait(800);
    for (const label of ['Bank Transfer', 'Pay Salary', 'Confirm', 'Pay']) {
      const n = await lastLeaf(label); if (n > 0 && !(sql(`select count(*) from expenses where coach_id = md5('coach-sandeep')::uuid and period = date_trunc('month', current_date)`) === '1')) { await b.click(label, { nth: n - 1 }).catch(() => {}); await wait(900); }
    }
  }
  check('paying a salary writes one Coach Salary expense', sql(`select count(*) from expenses where coach_id = md5('coach-sandeep')::uuid and category = 'Coach Salary' and period = date_trunc('month', current_date)`) === '1', JSON.stringify(payButtons));

  // Record other income.
  await b.goto(BASE, 3500);
  await b.tab('Admin Finance tab');
  await b.tap('admin-finance-add-income');
  await b.waitForText('Add Income', 6000);
  await b.type('admin-income-amount', '2500');
  await b.type('admin-income-received-from', 'Live Sponsor');
  await b.tap('admin-income-save');
  await wait(2500);
  check('other income is saved in the database', sql(`select count(*) from income where received_from = 'Live Sponsor' and amount = 2500`) === '1');

  // Edit a member's date of birth and guardian.
  await b.goto(BASE, 3500);
  await b.tab('Admin Members tab');
  await b.type('admin-member-search', 'Farhan');
  await wait(700);
  await b.click('Farhan Ali', { exact: false });
  await b.clickSelector('[aria-label="Edit Farhan Ali"]');
  await b.waitForText('Date of birth', 6000);
  await b.evaluate(`(() => { const el = document.querySelector('[data-testid="admin-edit-dob"]'); el.focus(); el.select(); })()`);
  await b.type('admin-edit-dob', '15/03/2013');
  await b.evaluate(`(() => { const el = document.querySelector('[data-testid="admin-edit-guardian"]'); el.focus(); el.select(); })()`);
  await b.type('admin-edit-guardian', 'Updated Guardian');
  await b.tap('admin-edit-save');
  await wait(2500);
  check('editing a member updates the player and guardian', sql(`select count(*) from players p join player_guardians pg on pg.player_id = p.id join guardians g on g.id = pg.guardian_id where p.id = md5('player-u13-02')::uuid and p.date_of_birth = '2013-03-15' and g.name = 'Updated Guardian'`) === '1');

  // Add a coach assigned to a squad.
  await b.goto(BASE, 3500);
  await b.click('Add Coach');
  await b.waitForText('Assign squads', 6000).catch(() => {});
  await b.type('admin-coach-name', 'Live Coach');
  await b.type('admin-coach-phone', '+91 9876509876');
  await b.type('admin-coach-email', 'livecoach@gccacademy.in');
  await b.click('Select at least one squad', { exact: false });
  await wait(500);
  await b.click('U15 Performance Squad', { exact: false, nth: 0 });
  await wait(300);
  await b.clickSelector('[aria-label="Close Assign squads"]');
  await wait(500);
  await b.tap('admin-coach-save');
  await wait(2500);
  check('adding a coach saves the coach and the squad assignment', sql(`select count(*) from coaches c join squad_coaches sc on sc.coach_id = c.id join squads s on s.id = sc.squad_id where c.name = 'Live Coach' and s.code = 'u15'`) === '1');

  // The parent sees the payment the office recorded.
  await signIn('98460 31712', '123456');
  check('parent signs in', await b.waitForText('Ayaan', 12000));
  await b.tab('Profile tab');
  check('the parent sees payments up to date', await b.waitForText('Payments up to date', 6000), (await b.visibleText()).slice(0, 400));

  const errors = b.errors.filter((e) => !/AuthApiError|status of 4\d\d|Failed to load resource/.test(e));
  check('no unexpected runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, error.stack ?? error);
} finally {
  results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? ''));
  await b.close();
}
