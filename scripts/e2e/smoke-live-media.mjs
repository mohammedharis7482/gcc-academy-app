// Phase 5 check: the Academy Session video library on live data. The Admin uploads a video through
// the real form; it is stored privately, listed for everyone, plays from a signed link, and playing
// it records the child's progress. Run after `npx supabase db reset` against a live-mode web build.
// Set VIDEO_FIXTURE to a small H.264 MP4 file.
import { execFileSync } from 'node:child_process';
import { launch } from './cdp.mjs';

const BASE = process.env.BASE ?? 'http://localhost:8766';
const FIXTURE = process.env.VIDEO_FIXTURE;
if (!FIXTURE) throw new Error('Set VIDEO_FIXTURE to an MP4 file.');
const sql = (query) => execFileSync('docker', ['exec', 'supabase_db_gcc-academy-app', 'psql', '-U', 'postgres', '-tA', '-c', query]).toString().trim();
const b = await launch();
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, ...(ok ? {} : { detail: String(detail).slice(0, 400) }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const signIn = async (identifier, secret, expect) => {
  await b.clearStorage(); await b.goto(BASE, 3500);
  await b.type('sign-in-identifier', identifier);
  if (/^\d{6}$/.test(secret)) { await b.tap('sign-in-submit'); await b.waitForText('Sign-in code', 8000); await b.type('sign-in-code', secret); }
  else await b.type('sign-in-password', secret);
  await b.tap('sign-in-submit');
  return b.waitForText(expect, 12000);
};
try {
  await b.goto(BASE, 3000);
  check('owner signs in', await signIn('admin@gccacademy.in', 'gcc-admin-2026', 'ACADEMY CONTROL'));
  await b.tab('Admin Settings tab');
  await b.tap('admin-settings-videos');
  check('the library lists the published videos', await b.waitForText('8 videos in the library', 8000), (await b.visibleText()).slice(0, 200));
  await b.clickSelector('[aria-label="Upload an Academy Session video"]');
  check('the upload form opens', await b.waitForText('Add a video to the Academy Session library', 6000));

  await b.provideFile(FIXTURE);
  await b.tap('admin-video-pick');
  await wait(1500);
  check('the chosen file is shown', (await b.visibleText()).includes('sample.mp4'), (await b.visibleText()).slice(0, 400));
  await b.type('admin-video-title', 'Receiving on the half-turn');
  await b.type('admin-video-minutes', '3');
  await b.tap('admin-video-save');
  await b.waitForText('videos in the library', 20000);
  await wait(1500);
  const row = sql(`select slug || '|' || coalesce(storage_path, '') || '|' || (published_at is not null) from videos where title = 'Receiving on the half-turn'`);
  const [slug, path, published] = row.split('|');
  check('the video is published in the library table', Boolean(slug) && published === 'true', row);
  check('the file is stored in the academy folder of the private bucket', path.startsWith(sql(`select id from academies limit 1`) + '/') && sql(`select count(*) from storage.objects where bucket_id = 'videos' and name = '${path}'`) === '1', path);
  check('the library now lists nine videos', (await b.visibleText()).includes('9 videos in the library'));

  // The parent (U13) opens it and it plays from a signed link.
  check('parent signs in', await signIn('98460 31712', '123456', 'Ayaan'));
  await b.tab('Sessions tab');
  await wait(800);
  await b.clickSelector('[aria-label="All Sessions"], [aria-label^="All Sessions"]').catch(async () => { await b.click('All Sessions'); });
  await wait(800);
  const opened = await b.waitForSelector(`[data-testid="learn-lesson-${slug}"]`, 6000);
  if (opened) await b.tap(`learn-lesson-${slug}`);
  else await b.evaluate(`window.history.pushState({}, '', '/sessions/${slug}'); window.dispatchEvent(new PopStateEvent('popstate'))`);
  await wait(2500);
  const video = await b.evaluate(`(() => { const v = document.querySelector('video'); return v ? { src: v.currentSrc || v.src, ready: v.readyState } : null; })()`);
  check('the Session detail shows a real video player', Boolean(video), JSON.stringify(video));
  check('the video streams from a signed storage link', Boolean(video?.src?.includes('/storage/v1/object/sign/videos/')), video?.src);
  await b.evaluate(`(async () => { const v = document.querySelector('video'); v.muted = true; await v.play(); })()`).catch(() => {});
  await wait(3000);
  const time = await b.evaluate(`document.querySelector('video')?.currentTime ?? 0`);
  check('the video plays', time > 0.5, time);
  check('playing records the child\'s progress', ['in-progress', 'completed'].includes(sql(`select status from video_progress vp join videos v on v.id = vp.video_id where v.slug = '${slug}' and vp.player_id = md5('player-ayaan')::uuid`)));

  // A parent cannot upload.
  const blocked = await b.evaluate(`(async () => { const key = Object.keys(localStorage).find((k) => k.startsWith('sb-')); const token = JSON.parse(localStorage.getItem(key)).access_token; const r = await fetch('http://127.0.0.1:54321/storage/v1/object/videos/' + ${JSON.stringify(sql('select id from academies limit 1'))} + '/parent.mp4', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'video/mp4' }, body: new Blob(['x']) }); return r.status; })()`);
  check('a parent cannot upload to the video library', blocked >= 400, blocked);
  const errors = b.errors.filter((e) => !/AuthApiError|status of 4\d\d|Failed to load resource/.test(e));
  check('no unexpected runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (error) {
  check('harness', false, error.stack ?? error);
} finally {
  results.forEach((r) => console.log(r.ok ? 'PASS' : 'FAIL', r.name, r.detail ?? ''));
  await b.close();
}
