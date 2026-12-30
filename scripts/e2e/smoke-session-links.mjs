// Regression check: Academy Session detail opens for the player (Sessions tab and Home) and the coach.
// Guards against route clashes: the player and coach must never share a URL for different screens.
import { launch, sessions } from './cdp.mjs';

const BASE = process.env.BASE ?? 'http://localhost:8766';
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 300) }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const path = () => b.evaluate('location.pathname');
try {
  await b.goto(BASE, 3000); await b.clearStorage();
  await b.setStorage({ 'samp.auth.session': sessions.player }); await b.goto(BASE, 3500);
  await b.tab('Sessions tab'); await wait(1000);
  await b.tap('learn-lesson-weak-foot-passing-drill'); await wait(2000);
  check('player opens a Session from the Sessions tab', (await path()) === '/sessions/weak-foot-passing-drill', await path());
  await b.goto(BASE, 3500);
  await b.clickSelector('[aria-label^="Watch "]'); await wait(2000);
  check('player opens the assigned Session from Home', (await path()).startsWith('/sessions/'), await path());

  await b.clearStorage(); await b.setStorage({ 'samp.auth.session': { ...sessions.coach, profileId: 'coach-sandeep' } }); await b.goto(BASE, 3500);
  await b.tab('Coach Players tab'); await wait(800);
  await b.click('Ayaan Mohammed', { exact: false }); await wait(1500);
  const before = await path();
  const opened = await b.evaluate(`(() => { const el = [...document.querySelectorAll('[aria-label]')].find((e) => /Weak-foot Passing Drill/.test(e.getAttribute('aria-label'))); if (!el) return false; el.click(); return true; })()`);
  await wait(2000);
  check('coach opens an assigned Session from Player Detail', opened && (await path()).startsWith('/academy-session/'), `${before} -> ${await path()}`);
  check('no runtime errors', b.errors.length === 0, b.errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, error.stack ?? error);
} finally {
  results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? ''));
  await b.close();
}
