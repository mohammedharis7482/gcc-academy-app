// Regression check: every tab for every role renders without runtime errors or error states.
import { launch, sessions } from './cdp.mjs';

const BASE = 'http://localhost:8766';
const tabs = {
  admin: ['Admin Overview tab', 'Admin Members tab', 'Admin Coaches tab', 'Admin Finance tab', 'Admin Settings tab'],
  coach: ['Coach Dashboard tab', 'Coach Players tab', 'Coach Attendance tab', 'Coach Schedule tab', 'Coach Profile tab'],
  player: ['Home tab', 'Progress tab', 'Sessions tab', '^Updates tab', 'Profile tab'],
};
const badText = [/could not be loaded/i, /something went wrong/i, /not found/i, /must be used inside/i, /undefined|NaN/];

const b = await launch();
const results = [];
try {
  await b.goto(BASE); await b.clearStorage();
  for (const [role, labels] of Object.entries(tabs)) {
    await b.setStorage({ 'samp.auth.session': sessions[role] });
    await b.goto(BASE, 3500);
    for (const label of labels) {
      const before = b.errors.length;
      try { await (label.startsWith('^') ? b.clickSelector(`[aria-label^="${label.slice(1)}"]`) : b.tab(label)); } catch (error) { results.push({ role, label, ok: false, detail: String(error) }); continue; }
      await new Promise((r) => setTimeout(r, 600));
      const text = await b.text();
      const bad = badText.find((pattern) => pattern.test(text));
      const newErrors = b.errors.slice(before);
      const ok = !bad && newErrors.length === 0;
      results.push({ role, label, ok, ...(ok ? {} : { detail: bad ? `text matched ${bad}: …${text.slice(Math.max(0, text.search(bad) - 80), text.search(bad) + 80).replace(/\n/g, ' | ')}…` : newErrors.join(' | ').slice(0, 300) }) });
    }
  }
} finally {
  const failed = results.filter((r) => !r.ok);
  console.log(`${results.length - failed.length}/${results.length} tabs OK`);
  failed.forEach((r) => console.log('FAIL', r.role, r.label, r.detail));
  await b.close();
}
