# End-to-end checks

Browser checks that drive the exported web build the way a person would: sign in through
the real form, tap tabs and buttons, and read what is on screen. They exist to prove the
cross-role chains in CLAUDE.md §8 still work after a change.

No dependencies: they use Node's built-in WebSocket to drive headless Google Chrome through
the DevTools Protocol. Set `CHROME_PATH` if Chrome is not in the default macOS location.

## Run

```sh
npx expo export --platform web
npx expo serve --port 8766          # leave running in another terminal
scripts/e2e/run-all.sh
```

`smoke-reset.mjs` needs a development build, because Reset Demo Data only exists when
`__DEV__` is true:

```sh
npx expo start --web --port 8767    # leave running
node scripts/e2e/smoke-reset.mjs
```

## What each check covers

| Check | Chain |
| --- | --- |
| `smoke-tabs` | every tab of every role renders without errors |
| `smoke-roster` | Admin enrols a member → Coach roster, player detail, attendance sheet |
| `smoke-identity` | screens follow the signed-in coach and player; a squad transfer changes what the player sees |
| `smoke-fees` | Admin records a payment → Player Payments, Home, and Updates |
| `smoke-staff-notice` | Admin Coaches Only announcement → Coach dashboard, not the player |
| `smoke-training` | Coach schedules a session → attendance → plan → Player attendance history |
| `smoke-seed` | named demo stories agree with the derived records; concessions never touch collected money |
| `smoke-clock` | new records carry the demo date |
| `smoke-reset` | Reset Demo Data restores every module in storage and memory |
| `smoke-live-auth` | Live build: staff email sign-in, parent phone code, reload, logout, unregistered numbers refused |
| `smoke-live-tabs` | Live build: every tab of every role renders against the backend, including before records arrive |
| `smoke-live-admin` | Live build: each Admin action through the screens, confirmed in the database (run after `db reset`) |
| `smoke-session-links` | Player opens Sessions from the Sessions tab and Home; coach opens one from Player Detail (guards against route clashes) |
| `smoke-live-player` | Live build: live-only Updates, read state, Session progress, notification settings and the child switcher, confirmed in the database (run after `db reset`) |
| `smoke-live-media` | Live build: Admin uploads a video, it is stored privately, plays from a signed link, progress is recorded, a parent cannot upload (`VIDEO_FIXTURE=<mp4>`; run after `db reset`) |
| `smoke-live-coach` | Live build: schedule, attendance, session plan, feedback, update and Session assignment, confirmed in the database; the parent sees the results (run after `db reset`) |

## Live mode

`smoke-live-auth.mjs` signs in for real against the local Supabase backend
(`supabase/README.md`). Build in live mode with the cache cleared, then run it:

```sh
EXPO_PUBLIC_DATA_MODE=live EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
EXPO_PUBLIC_SUPABASE_KEY=<publishable key from npx supabase@3.8.0 status> \
npx expo export --platform web --clear
node scripts/e2e/smoke-live-auth.mjs
```

Rebuild with `npx expo export --platform web --clear` before running the demo checks again.

Unit tests for the data logic run with `npm test` (`__tests__/`). These browser checks remain until and Maestro device tests in
Phase 8 (see docs/ROADMAP.md).
