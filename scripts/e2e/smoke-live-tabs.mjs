// Live build: every tab of every role renders against the local backend without runtime errors,
// including the moment before records arrive. Run against a live-mode web build.
import { launch } from './cdp.mjs';

const BASE = process.env.BASE ?? 'http://localhost:8766';
const accounts = {
  admin: { id: 'admin@gccacademy.in', secret: 'gcc-admin-2026', expect: 'ACADEMY CONTROL', tabs: ['Admin Overview tab', 'Admin Members tab', 'Admin Coaches tab', 'Admin Finance tab', 'Admin Settings tab'] },
  coach: { id: 'sandeep@gccacademy.in', secret: 'gcc-coach-2026', expect: 'Sandeep', tabs: ['Coach Dashboard tab', 'Coach Players tab', 'Coach Attendance tab', 'Coach Schedule tab', 'Coach Profile tab'] },
  parent: { id: '98460 31712', secret: '123456', expect: 'Ayaan', tabs: ['Home tab', 'Progress tab', 'Sessions tab', '^Updates tab', 'Profile tab'] },
};
const b = await launch();
const results = [];
try {
  await b.goto(BASE, 3000);
  for (const [role, account] of Object.entries(accounts)) {
    await b.clearStorage(); await b.goto(BASE, 3500);
    await b.type('sign-in-identifier', account.id);
    if (role === 'parent') { await b.tap('sign-in-submit'); await b.waitForText('Sign-in code', 8000); await b.type('sign-in-code', account.secret); }
    else await b.type('sign-in-password', account.secret);
    const before = b.errors.length;
    await b.tap('sign-in-submit');
    const signedIn = await b.waitForText(account.expect, 12000);
    results.push({ role, label: 'sign in', ok: signedIn && b.errors.length === before, detail: b.errors.slice(before).join(' | ') || (await b.visibleText()).slice(0, 200) });
    if (!signedIn) continue;
    for (const label of account.tabs) {
      const start = b.errors.length;
      try { await (label.startsWith('^') ? b.clickSelector(`[aria-label^="${label.slice(1)}"]`) : b.tab(label)); } catch (error) { results.push({ role, label, ok: false, detail: String(error) }); continue; }
      await new Promise((r) => setTimeout(r, 700));
      const text = await b.visibleText();
      const bad = /something went wrong|could not be loaded/i.test(text) || /\bundefined\b|\bNaN\b/.test(text);
      const newErrors = b.errors.slice(start);
      results.push({ role, label, ok: !bad && newErrors.length === 0, detail: newErrors.join(' | ') || (bad ? text.slice(0, 300) : '') });
    }
  }
} finally {
  const failed = results.filter((r) => !r.ok);
  console.log(`${results.length - failed.length}/${results.length} live checks OK`);
  failed.forEach((r) => console.log('FAIL', r.role, r.label, String(r.detail).slice(0, 300)));
  await b.close();
}
