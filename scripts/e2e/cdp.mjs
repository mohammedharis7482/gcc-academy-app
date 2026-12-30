// Minimal Chrome DevTools Protocol driver for smoke-testing the Expo web build.
// No dependencies: uses Node's built-in WebSocket and fetch.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch(port = 9333) {
  const profile = mkdtempSync(join(tmpdir(), 'gcc-cdp-'));
  const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=412,915', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 50 && !target; i += 1) {
    await sleep(200);
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { /* not ready */ }
  }
  if (!target) throw new Error('Chrome did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0; const pending = new Map(); const errors = []; let pendingFile = null;
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Page.fileChooserOpened' && pendingFile) send('DOM.setFileInputFiles', { files: [pendingFile], backendNodeId: msg.params.backendNodeId });
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails?.exception?.description ?? msg.params.exceptionDetails?.text);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
  };
  const send = (method, params = {}) => new Promise((resolve) => { id += 1; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 1, mobile: true });

  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.result?.exceptionDetails) throw new Error(res.result.exceptionDetails.exception?.description ?? 'evaluate failed');
    return res.result?.result?.value;
  };
  const api = {
    errors,
    evaluate,
    async goto(url, wait = 2500) { await send('Page.navigate', { url }); await sleep(wait); },
    async text() { return evaluate('document.body.innerText'); },
    /** Text of elements actually painted in the viewport (inactive tabs stay mounted but are hidden). */
    async visibleText() {
      return evaluate(`(() => {
        const out = []; const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode; const text = node.textContent.trim(); if (!text) continue;
          const el = node.parentElement; const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0 || r.bottom < 0 || r.top > innerHeight * 4) continue;
          const hit = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + 1)), Math.min(innerHeight - 1, Math.max(0, r.top + 1)));
          let hidden = false; for (let a = el; a; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0' || cs.pointerEvents === 'none' && a.getAttribute('aria-hidden') === 'true') { hidden = true; break; } if (a.getAttribute('aria-hidden') === 'true') { hidden = true; break; } }
          if (!hidden) out.push(text);
        }
        return out.join('\\n');
      })()`);
    },
    async waitForText(needle, timeout = 8000) {
      const end = Date.now() + timeout;
      while (Date.now() < end) { if ((await api.text()).includes(needle)) return true; await sleep(250); }
      return false;
    },
    /** Clicks the innermost visible element whose text is exactly `label` (or contains it when exact=false). nth = -1 picks the last match. */
    async click(label, { exact = true, nth = 0 } = {}) {
      const box = await evaluate(`(() => {
        const all = [...document.querySelectorAll('body *')].filter((el) => {
          const t = (el.innerText || el.getAttribute('aria-label') || '').trim();
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (${exact} ? t === ${JSON.stringify(label)} : t.includes(${JSON.stringify(label)}));
        });
        const leaves = all.filter((el) => !all.some((other) => other !== el && el.contains(other)));
        const el = ${nth} < 0 ? leaves[leaves.length + ${nth}] : leaves[${nth}]; if (!el) return null;
        el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (!box) throw new Error(`No element for "${label}"`);
      for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
      await sleep(700);
    },
    /** Clicks the element matched by a CSS selector, e.g. [aria-label="Admin Members tab"] or [data-testid="x"]. */
    async clickSelector(selector, { nth = 0 } = {}) {
      const box = await evaluate(`(() => {
        const els = [...document.querySelectorAll(${JSON.stringify(selector)})].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
        const el = els[${nth}]; if (!el) return null;
        el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (!box) throw new Error(`No element for ${selector}`);
      for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
      await sleep(900);
    },
    /** Waits until an element matching the selector is on screen. */
    async waitForSelector(selector, timeout = 8000) {
      const end = Date.now() + timeout;
      while (Date.now() < end) {
        if (await evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].some((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; })`)) return true;
        await sleep(250);
      }
      return false;
    },
    tab(label) { return api.clickSelector(`[aria-label=${JSON.stringify(label)}]`); },
    tap(testId) { return api.clickSelector(`[data-testid=${JSON.stringify(testId)}]`); },
    /** Types into the input with the given testID (data-testid on web). */
    async type(testId, value) {
      const ok = await evaluate(`(() => { const el = document.querySelector('[data-testid=${JSON.stringify(testId)}]'); if (!el) return false; el.focus(); return true; })()`);
      if (!ok) throw new Error(`No input ${testId}`);
      await send('Input.insertText', { text: value });
      await sleep(200);
    },
    /** Types into the input with the given accessibility label. */
    async typeLabel(label, value) {
      const ok = await evaluate(`(() => { const el = document.querySelector('[aria-label=${JSON.stringify(label)}]'); if (!el) return false; el.focus(); return true; })()`);
      if (!ok) throw new Error(`No input labelled ${label}`);
      await send('Input.insertText', { text: value });
      await sleep(200);
    },
    /** The next file chooser the page opens receives this file (web document picker). */
    async provideFile(path) { pendingFile = path; await send('Page.setInterceptFileChooserDialog', { enabled: true }); },
    async setStorage(entries) { await evaluate(`(() => { ${Object.entries(entries).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(JSON.stringify({ version: 1, value: v }))});`).join('')} })()`); },
    async clearStorage() { await evaluate('localStorage.clear()'); },
    async close() { ws.close(); proc.kill(); },
  };
  return api;
}

export const sessions = {
  player: { schemaVersion: 2, userId: 'GCC-U13-024', role: 'player', displayName: 'Ayaan Mohammed', academyId: 'gcc-chalissery', categoryIds: ['u13'], signedInAt: '2026-07-11T08:00:00.000Z' },
  coach: { schemaVersion: 2, userId: 'GCC-COACH-001', role: 'coach', displayName: 'Coach Sandeep', academyId: 'gcc-chalissery', assignedSquadIds: ['u13'], signedInAt: '2026-07-11T08:00:00.000Z' },
  admin: { schemaVersion: 2, userId: 'GCC-ADMIN-001', role: 'admin', displayName: 'Sreerag Ambadi', academyId: 'gcc-chalissery', signedInAt: '2026-07-11T08:00:00.000Z' },
};
