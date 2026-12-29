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

These are a stopgap until the test runner planned for Phase 3, and Maestro device tests in
Phase 8 (see docs/ROADMAP.md).
