// Phase 3 check: real sign-in against the local Supabase backend (a live-mode web build).
// Build with EXPO_PUBLIC_DATA_MODE=live and the local URL/key, serve on 8766, then run this.
import { launch } from './cdp.mjs';

const BASE = process.env.BASE ?? 'http://localhost:8766';
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 400) }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fresh = async () => { await b.clearStorage(); await b.goto(BASE, 3500); };
try {
  await b.goto(BASE, 3500);
  await fresh();
  const signInText = await b.visibleText();
  check('live sign-in form is shown', signInText.includes('Phone number or email') && !signInText.includes('DEMO LOGIN'), signInText.slice(0, 300));

  // Staff: wrong password is refused, right password opens the coach module.
  await b.type('sign-in-identifier', 'sandeep@gccacademy.in');
  await b.type('sign-in-password', 'not-the-password');
  await b.tap('sign-in-submit');
  check('wrong password is refused with a clear message', await b.waitForText('The details or code are incorrect', 8000));
  await b.evaluate(`(() => { const el = document.querySelector('[data-testid="sign-in-password"]'); el.focus(); el.select(); })()`);
  await b.type('sign-in-password', 'gcc-coach-2026');
  await b.tap('sign-in-submit');
  check('coach signs in with email and password', await b.waitForText('Coach Sandeep', 10000), (await b.visibleText()).slice(0, 300));
  const stored = await b.evaluate(`Object.keys(localStorage).filter((k) => k.startsWith('sb-')).length`);
  check('the Supabase session is saved on the device', stored > 0, stored);
  await b.goto(BASE, 4000);
  check('the coach session survives a reload', await b.waitForText('Coach Sandeep', 8000) && (await b.visibleText()).includes('Technical Coach'));

  // Owner opens the Admin module.
  await fresh();
  await b.type('sign-in-identifier', 'admin@gccacademy.in');
  await b.type('sign-in-password', 'gcc-admin-2026');
  await b.tap('sign-in-submit');
  check('owner signs in to the Admin module', await b.waitForText('ACADEMY CONTROL', 10000));

  // Parent: phone number, code, then the Player module for their child.
  await fresh();
  await b.type('sign-in-identifier', '98460 31712');
  check('a phone number offers a code instead of a password', (await b.visibleText()).includes('Send code'));
  await b.tap('sign-in-submit');
  check('the code step appears', await b.waitForText('Sign-in code', 8000), (await b.visibleText()).slice(0, 400));
  await b.type('sign-in-code', '123456');
  await b.tap('sign-in-submit');
  check('parent signs in with the code and sees their child', await b.waitForText('Ayaan', 10000), (await b.visibleText()).slice(0, 300));

  // Logout ends the backend session too.
  await b.tab('Profile tab');
  await b.click('Logout', { exact: false });
  await wait(600);
  const confirm = await b.evaluate(`[...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')).find((id) => /logout.*confirm|confirm.*logout/i.test(id))`);
  if (confirm) await b.tap(confirm); else await b.click('Log Out', { exact: false });
  check('logout returns to sign-in', await b.waitForText('Phone number or email', 8000));
  await b.goto(BASE, 4000);
  check('after logout a reload stays signed out', (await b.visibleText()).includes('Phone number or email'));
  check('no Supabase session is left on the device', (await b.evaluate(`Object.keys(localStorage).filter((k) => k.startsWith('sb-') && localStorage.getItem(k) && localStorage.getItem(k) !== 'null').length`)) === 0);

  // An unregistered number cannot get a code (self sign-up is off).
  await b.type('sign-in-identifier', '99999 99999');
  await b.tap('sign-in-submit');
  check('an unregistered phone number is refused', await b.waitForText('incorrect', 8000), (await b.visibleText()).slice(0, 400));
  const errors = b.errors.filter((e) => !/AuthApiError|status of 4\d\d|Failed to load resource/.test(e));
  check('no unexpected runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, error.stack ?? error);
} finally {
  results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? ''));
  await b.close();
}
