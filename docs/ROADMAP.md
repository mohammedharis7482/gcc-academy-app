# GCC Football Academy — Completion Roadmap

From the frontend demo (v1.2.0) to a live app on the Play Store and App Store, built and
shipped with Expo and EAS. Written 29 December 2026 after the full project audit.

Each phase ends with an installable EAS build that the client can test on a real phone.
No phase starts until the previous one passes its gate.

---

## 1. Delivery model

### Every phase follows the same loop

| Step | What happens |
| --- | --- |
| 1. Branch | `phase-N-name` from `main` |
| 2. Build | Small commits, one task at a time |
| 3. Validate | `npx tsc --noEmit` · `npm run lint` · `npx expo export --platform web` · `npx expo-doctor` · tests (from Phase 2) |
| 4. Device build | `eas build --profile preview --platform android` → APK installed on a real Android phone |
| 5. Exercise | Walk the phase checklist on the phone with all three roles |
| 6. Release | Merge to `main`, tag the version, share the build link with the client |
| 7. Sign-off | Client feedback recorded; fixes go in before the next phase starts |

### Expo / EAS setup used throughout

| Item | Setup |
| --- | --- |
| Build profiles | `development` (dev client), `preview` (APK for client testing), `production` (AAB / IPA for stores) — already in `eas.json` |
| Environments | EAS environment variables per profile: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_APP_ENV` |
| Backend per environment | Supabase **dev** project for `development`/`preview`, Supabase **prod** project for `production` |
| Over-the-air fixes | `expo-updates` with channels `preview` and `production` (added in Phase 3, needs approval) — JS-only fixes ship without a new store build |
| Testing in development | Dev client build (`expo-dev-client` already installed). Expo Go is not used: push notifications and native modules need a dev build |
| SDK | Stays on Expo SDK 54. Re-check Play Store target-API rules before Phase 8 |
| Never change | Package `com.mhd_haris.gccacademyapp`, bundle ID `com.mhdharis.gccacademyapp`, slug, scheme, EAS project ID |

### Version plan

| Phase | Tag | Build shared with client |
| --- | --- | --- |
| 0 | `v1.3.0-foundation` | Preview APK (demo data, all links working) |
| 1 | — | Documents only |
| 2 | `v1.3.x` (backend only) | — |
| 3 | `v1.4.0-live-auth` | Preview APK with real sign-in |
| 4a | `v1.5.0-admin-live` | Preview APK |
| 4b | `v1.6.0-coach-live` | Preview APK |
| 4c | `v1.7.0-player-live` | Preview APK — full academy on live data |
| 5 | `v1.8.0-media-notifications` | Preview APK |
| 6 | `v1.9.0-payments` | Preview APK |
| 7 | `v1.10.0-content-complete` | Preview APK — release candidate |
| 8 | `v2.0.0` | Play Store + App Store |

---

## 2. Phases

### Phase 0 — Stabilise the frontend foundation (1–1.5 weeks)

Goal: one coherent demo where all six cross-role chains work on local data, so the backend
replaces a correct model instead of a broken one.

| # | Task | Detail |
| --- | --- | --- |
| 0.1 | Merge pending branch | 3 Admin clean-up commits from `claude/epic-ride-l38d3x` |
| 0.2 | Correct the docs | FEATURES.md (add Admin), CLAUDE.md §4 Coach tabs, §7 root providers, §14 known gaps |
| 0.3 | One academy dataset | Members, fees, coaches, squads come from one merged source (seed + Admin changes); Coach and Player read it |
| 0.4 | Remove duplicate facts | July fee (4 copies), Ayaan's guardian / joining date / plan, coach roles, contact details, latest update text |
| 0.5 | Fix contradictory seeds | Farhan paid vs overdue, Noel trial, Aarav join date, Mazin concession on a paid fee |
| 0.6 | Unify IDs | One fee ID, one ID per training session across attendance / schedule / training |
| 0.7 | Signed-in identity | Replace hardcoded `player-ayaan` / `u13` / `coach-sandeep` with the session's player, squad and coach |
| 0.8 | Coach-scheduled sessions | Usable for attendance and training plans, not only `training-1` |
| 0.9 | Connect the chains | Admin fee → Player fees + Home; Admin enrolment → Coach roster; "Coaches only" announcements → Coach |
| 0.10 | Demo clock | All new timestamps from `config/demo.ts`, not the device clock |
| 0.11 | Storage safety | Block saves until hydration finishes; don't delete stored data on a transient read error |
| 0.12 | Demo reset | Resets every provider in memory; available from Admin Settings too |

Gate: all six chains exercised end-to-end on an Android phone with Player, Coach and Admin.

### Phase 1 — Specification and approval (1 week)

Goal: the client approves what will be stored, who can see it, and how people sign in.

| # | Deliverable | Content |
| --- | --- | --- |
| 1.1 | `docs/DATA_MODEL.md` | Tables, fields, relations, IDs (see §3) |
| 1.2 | `docs/PERMISSIONS.md` | Role × table × action matrix (read / create / update / delete) |
| 1.3 | `docs/API_CONTRACT.md` | Every read and write the app performs, mapped to a table, view or function |
| 1.4 | Sign-in decision | Parents: phone OTP or academy ID + password. Coaches / Admin: email + password |
| 1.5 | Fee rules | Billing cycle, due dates, overdue rule, concessions, receipts, refunds |
| 1.6 | Media decision | Who uploads, size limits, hosting (Supabase Storage → streaming service later if needed) |
| 1.7 | Notification rules | Which events notify whom |
| 1.8 | Privacy and safeguarding | Consent wording, data retention, who owns child data, deletion requests |
| 1.9 | Accounts | Supabase org, Apple Developer ($99/yr), Google Play Console ($25 once), SMS provider (India DLT registration if OTP) |

Gate: written client approval of 1.1–1.8.

### Phase 2 — Backend foundation on Supabase (1.5–2 weeks)

Goal: a secured database that mirrors the approved model, with tests proving the permissions.

| # | Task | Detail |
| --- | --- | --- |
| 2.1 | Projects | Supabase dev + prod; Supabase CLI; `supabase/` folder in this repo |
| 2.2 | Schema | SQL migrations for every table in §3; constraints, indexes, enums |
| 2.3 | Row Level Security | Policies on every table per `PERMISSIONS.md`; no table without RLS |
| 2.4 | Derived data | SQL views / functions for fee status, money summary, attendance %, salary status |
| 2.5 | Audit log | Trigger records who changed money, fees, members and attendance |
| 2.6 | Seed | Current demo academy (3 squads × 20 players, coaches, fees) loaded into dev |
| 2.7 | Test accounts | One per role in dev |
| 2.8 | Tests | pgTAP RLS tests: a player can't read another player, a coach only sees assigned squads, only Admin touches money |
| 2.9 | Generated types | `supabase gen types` → `types/database.ts` |

Gate: all RLS tests pass; seed loads cleanly from scratch.

### Phase 3 — Connect the app (1 week)

Goal: real sign-in and a data layer that can run on Supabase or on demo data.

| # | Task | Detail |
| --- | --- | --- |
| 3.1 | Dependencies (approval needed) | `@supabase/supabase-js`, `expo-updates`, test runner (`jest-expo`) |
| 3.2 | Supabase client | `services/supabase.ts`, session stored in AsyncStorage, token auto-refresh tied to app state |
| 3.3 | Real auth | `ProfileProvider` keeps its API; mock-auth-service replaced; role read from `profiles` |
| 3.4 | Data mode switch | `EXPO_PUBLIC_DATA_MODE=demo|live` so the demo build keeps working |
| 3.5 | Network states | Loading, error, retry, offline banner, read-only offline cache |
| 3.6 | Password / OTP flows | Forgot password or OTP resend, sign-out everywhere |
| 3.7 | EAS environments | Env vars per profile; `preview` points at Supabase dev |

Gate: all three roles sign in on a phone against Supabase dev; demo mode still works.

### Phase 4 — Live modules (4 weeks, in three releases)

| Release | Scope | Done when |
| --- | --- | --- |
| **4a Admin** (1.5 wk) | Members, guardians, enrolment, squads, coaches, fees, record payment, income, expenses, salaries, approvals, announcements, reports | Every Admin save lands in Supabase and survives reinstall |
| **4b Coach** (1.5 wk) | Roster, schedule, attendance, quick feedback, assessments, training plans, Session assignment, announcements | A player enrolled by Admin appears on the Coach roster; attendance visible to Admin |
| **4c Player** (1 wk) | Home, Progress, Sessions, Updates, Profile, Fees for the signed-in child | All six chains work across three phones signed in as three roles |

Gate per release: phase checklist walked on a real phone; no demo data left on that role's screens.

### Phase 5 — Media and notifications (1.5–2 weeks)

| # | Task | Detail |
| --- | --- | --- |
| 5.1 | Video library | Admin upload (`expo-image-picker` / `expo-document-picker`, approval needed) → Storage → library table |
| 5.2 | Playback | `expo-video` (approval needed) replaces the simulated player; progress saved per player |
| 5.3 | Push setup | `expo-notifications` (approval needed); FCM + APNs credentials in EAS; device tokens table |
| 5.4 | Push triggers | Edge Function sends via Expo Push API on fee due / overdue, schedule change, feedback, announcement |
| 5.5 | In-app inbox | Updates feed backed by the database with read state |

Gate: video plays on a phone; a push arrives on Android and iOS for each trigger.

### Phase 6 — Online fee payment (1–2 weeks, optional at launch)

| # | Task | Detail |
| --- | --- | --- |
| 6.1 | Razorpay account | KYC, test and live keys |
| 6.2 | Checkout | Razorpay hosted payment link opened with `expo-web-browser` (already installed, no native SDK) |
| 6.3 | Confirmation | Webhook → Edge Function → verifies signature → marks fee paid → receipt |
| 6.4 | Admin view | Online payments appear in Money In next to cash / UPI records |

Gate: a test-mode payment marks the fee paid for both Admin and Player.

### Phase 7 — Content complete (1–1.5 weeks)

| # | Task |
| --- | --- |
| 7.1 | Reports export (PDF / CSV) via Edge Function or `expo-print` / `expo-sharing` |
| 7.2 | Malayalam localization (if approved in Phase 1) |
| 7.3 | Approved privacy policy, terms, consent screens |
| 7.4 | Account deletion request flow (required by both stores) |
| 7.5 | Accessibility pass: font scaling, contrast, screen reader labels |
| 7.6 | Performance pass on a low-end Android phone (release build) |

Gate: client signs off content; release-candidate APK approved.

### Phase 8 — QA and store release (2 weeks)

| # | Task |
| --- | --- |
| 8.1 | Device matrix: low-end Android, mid Android, recent iPhone, small-screen iPhone |
| 8.2 | End-to-end tests with Maestro on EAS for sign-in and the six chains |
| 8.3 | Crash reporting (Sentry, approval needed) and Supabase backups enabled |
| 8.4 | Production Supabase: migrations applied, real academy data imported, test accounts removed |
| 8.5 | Store listings: screenshots, description, privacy labels / data safety form, content rating |
| 8.6 | Google Play: internal → closed testing → production |
| 8.7 | App Store: TestFlight → review → release |
| 8.8 | Handover: admin guide, support contacts, update process (`eas update` for fixes) |

Gate: approved on both stores; academy staff trained.

---

## 3. Data model (to approve in Phase 1)

| Group | Tables |
| --- | --- |
| People and access | `profiles` (auth user + role), `players`, `guardians`, `player_guardians`, `coaches` |
| Academy structure | `squads`, `squad_coaches`, `enrolments`, `fee_plans` |
| Training | `training_sessions`, `attendance`, `assessments`, `feedback`, `training_plans` |
| Learning | `videos`, `video_assignments`, `video_progress` |
| Money | `fees`, `payments`, `income`, `expenses`, `salary_payments` |
| Communication | `announcements`, `announcement_audiences`, `notifications`, `device_tokens`, `approvals` |
| Safety | `audit_log` |

---

## 4. Timeline

| Weeks | Phase |
| --- | --- |
| 1–2 | Phase 0 — Stabilise |
| 2–3 | Phase 1 — Specification (client time overlaps Phase 0) |
| 3–5 | Phase 2 — Backend foundation |
| 5–6 | Phase 3 — Connect the app |
| 6–10 | Phase 4 — Admin, Coach, Player live |
| 10–12 | Phase 5 — Media and notifications |
| 12–13 | Phase 6 — Payments (optional) |
| 13–14 | Phase 7 — Content complete |
| 14–16 | Phase 8 — QA and release |

About **14–18 weeks** in total, depending on client response times and whether Phase 6 ships at launch.

---

## 5. Risks

| Risk | Mitigation |
| --- | --- |
| Slow client approvals block Phase 2 | Phase 1 runs in parallel with Phase 0 |
| SMS OTP in India needs DLT registration | Start registration in Phase 1, or launch with ID + password |
| Child data and safeguarding | RLS tests, audit log, approved consent, account deletion |
| Store rejection | Privacy labels, deletion flow and demo reviewer account prepared in Phase 7 |
| Scope growth | New features go to a post-launch list unless the client trades them for existing scope |
| SDK 54 ages out of store rules | Check target-API requirements before Phase 8; upgrade only as a planned task |

---

## 6. Progress

| Phase | Status |
| --- | --- |
| Frontend demo (Player, Coach, Admin) | Done — `v1.2.0-frontend-complete` |
| 0 Stabilise | Code complete and verified on the web build (`scripts/e2e/`). Android device check and `v1.3.0-foundation` tag pending |
| 1 Specification | Drafted: `DATA_MODEL.md`, `PERMISSIONS.md`, `API_CONTRACT.md`, `PHASE_1_DECISIONS.md`. Awaiting client sign-off |
| 2 Backend foundation | Built and tested locally (`supabase/`): schema, access rules, views, write functions, audit log, seed, 36 passing database tests, generated types. Hosted project not created yet |
| 3 Connect the app | Done locally: demo/live build switch, real sign-in (staff email + password, parent phone code), session restore and logout through Supabase, `expo-updates` and EAS channels, `jest-expo` unit tests. Verified on web against the local backend; device check pending with Phase 0's |
| 4 Live modules | 4a Admin done locally: academy records load from Supabase and every Admin write calls the backend (21 live checks, confirmed in the database). 4b Coach done locally: schedules, attendance, feedback, training plans, coach updates and Session assignments read and write the backend (17 live checks). 4c Player done locally: Session progress, read state, notification settings and the child switcher are live; the Updates feed comes only from live records; Home and Progress start empty instead of showing scripted history (13 live checks). Phase 4 complete locally |
| 5 Media and notifications | Built and tested locally: Admin video library with upload, real playback, push registration, notification queue with event triggers and fee reminders, send-push Edge Function. Phone delivery needs a device build, the hosted project and store accounts |
| 6 Payments | Not started |
| 7 Content complete | Not started |
| 8 QA and release | Not started |
