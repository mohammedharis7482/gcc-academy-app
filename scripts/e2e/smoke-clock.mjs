// Step 8 check: new records are stamped on the demo date, not the device date.
import { launch, sessions } from './cdp.mjs';
const BASE = 'http://localhost:8766';
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 300) }) });
try {
  await b.goto(BASE); await b.clearStorage(); await b.setStorage({ 'samp.auth.session': { ...sessions.coach, profileId: 'coach-sandeep' } });
  await b.goto(BASE, 3500);
  await b.tab('Coach Schedule tab'); await b.click('Add schedule'); await b.waitForText('Publish Schedule', 5000); await b.click('Publish Schedule');
  await new Promise((r) => setTimeout(r, 1500));
  const ops = JSON.parse(await b.evaluate(`localStorage.getItem('samp.academy.operations')`)).value;
  const created = ops.schedules.find((s) => s.source === 'coach-created');
  check('schedule publishedAt is on the demo date', created?.publishedAt?.startsWith('2026-07-1'), created?.publishedAt);
  check('no runtime errors', b.errors.length === 0, b.errors.slice(0, 3).join(' | '));
} catch (error) { check('harness', false, error.stack ?? error); }
finally { results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? '')); await b.close(); }
