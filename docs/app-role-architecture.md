# Application role architecture

The app serves three roles from one codebase: Player/Parent, Coach, and Admin.

## Shared authentication source

`ProfileProvider` (`contexts/profile-context.tsx`) is the single authentication and session source
for the application. A session has role `player`, `coach`, or `admin`; separate role-specific auth
contexts are intentionally not used.

All three roles sign in on the same Sign In screen. `services/mock-auth-service.ts` holds the demo
accounts, and the account ID determines the role — there is no role picker.

Session restoration completes before route rendering. Stored sessions with the original
`{ playerId, signedInAt }` shape migrate safely to a schema-2 Player session. `isStoredSession`
validates the role, so a new role must be added there as well as to `UserRole`, or restored sessions
are silently discarded on relaunch. Unknown or malformed roles fail validation and are removed by the
typed storage layer.

## Protected routing

The root Expo Router stack uses mutually exclusive protected branches:

| Condition | Available route family |
| --- | --- |
| No session | `/(auth)` |
| `role === 'player'` | `/(tabs)` and Player detail routes |
| `role === 'coach'` | `/(coach)` |
| `role === 'admin'` | `/(admin)` |

Role groups are not navigated as manually named React Navigation navigators. Direct access to the
wrong protected family resolves to the available anchor route.

A route group contributes no URL segment, so `(tabs)/index.tsx`, `(coach)/(tabs)/index.tsx`, and
`(admin)/(tabs)/index.tsx` all claim `/`, and `(coach)/support.tsx` and `(admin)/support.tsx` both
claim `/support`. This is safe only because the root layout mounts exactly one branch at a time.
Mounting a role group outside a `Stack.Protected` guard would let its routes hijack URLs from the
other modules.

## Role navigation

- Player keeps the original Home, Progress, Sessions, Updates, and Profile tabs.
- Coach uses Dashboard, Players, Attendance, Training, and Profile.
- Admin uses Overview, Members, Coaches, Finance, and Settings.
- All three wrappers use the shared typed `AdaptiveTabBar` implementation.
- Player unread badges remain Player-only; Coach and Admin tabs do not show a fake badge.
- Detail routes stay inside their own role stack and never appear in a tab bar.

## Providers

All shared providers mount once in the root layout, in dependency order:

```
ProfileProvider          session (all roles), preferences
UpdatesProvider          Player Updates feed, merged from the channels below
LearningProvider         Academy Session catalogue and watch progress
AdminDataProvider        academy records: members, guardians, squads, coaches, fees, money, approvals, announcements
AcademyDataProvider      the live roster and squads, derived from the academy records
AcademyOperationsProvider schedules (= training sessions), coach announcements, Session assignments
AttendanceProvider       attendance sessions (derived from schedules) and saved attendance
AssessmentProvider       coach feedback and assessments
TrainingPlanProvider     a training plan for every scheduled session
```

They sit at the root, not inside a role group, because the records are shared: the Admin writes a
member and the Coach roster reads it; the Coach saves attendance and the Player reads it. Only one
role group is mounted at a time, so a role's screens can only call the write actions that belong to
that role.

## Who is signed in

A session carries `profileId`, the academy record behind the account (`player-…` or `coach-…`).
Older stored sessions are migrated on restore. Screens never use a fixed player, squad, or coach ID:

| Hook | Returns |
| --- | --- |
| `useCurrentPlayer()` | the signed-in player on the live roster, their squad, and its head coach |
| `useCurrentPlayerProfile()` | identity, squad, guardian, membership, and fees, built from the member's academy record |
| `useCurrentCoach()` | the signed-in coach and the squads they lead or assist |

A squad transfer recorded by the Admin therefore changes what the player sees immediately.

## One source for each fact

| Fact | Source | Read by |
| --- | --- | --- |
| Who is in which squad | `AdminDataProvider.members` | Coach roster, attendance, feedback, Player profile |
| Fees and payments | `AdminDataProvider.feeRecords` (`fee-<member>-current`) | Admin finance, Player Payments, Home card, payment updates |
| Guardian, plan, joining date | the member record | Admin member record, Player profile |
| Coaches and squad assignments | `AdminDataProvider.coaches` / `squads` | Coach identity and squads, Player profile, session cards |
| Training sessions | published schedules (`AcademyOperationsProvider`) | Player schedule, Coach attendance, training plans, assessments |
| Seed starting data | `data/academy.ts` (players and squads), `data/admin.ts` (records) | seed builders only, via `getSeed*` helpers |

The named demo stories in `data/admin.ts` (`seedStories`) pin the records that the seed activity
and approvals describe, so the activity log and the derived records agree.

## Cross-role writes

| Write | Reaches |
| --- | --- |
| Admin enrols, edits, or transfers a member | Admin records, Coach roster and attendance, Player profile and squad-based content |
| Admin records a fee payment | Finance, Money In, member record, Player Payments and Home, a Payment Recorded update |
| Admin pays a coach salary | Coach salary status and Money Out |
| Admin posts an announcement | Players in the targeted squads (Updates), or coaches (dashboard Recent Activity) for Coaches Only |
| Coach publishes a schedule | Player schedule and Updates; the session can take attendance and has a training plan |
| Coach saves attendance | Player attendance summary and history |
| Coach publishes feedback or an assessment | the Player it is about: Home, Progress, Updates |
| Coach assigns a Session | the targeted player or squad: Home, Sessions, Updates |

`contexts/updates-context.tsx` merges four channels into the Player feed, each keyed by an ID
prefix (`coach-assessment-update-`, `coach-training-update-`, `coach-operation-update-`,
`academy-record-update-`) so a sync in one channel never overwrites another.

## Persistence and the demo

Every provider refuses or skips saves until its stored data has loaded, so an early tap cannot
overwrite saved records. A failed storage read keeps the stored value; only readable but invalid
data is cleared. New records are stamped on the demo date by `utils/demo-clock.ts`.
`useResetDemoData()` restores every module, in storage and in memory; development builds offer it
from Player Settings and Admin Settings.

## Logout and role switching

Logout removes the complete stored session. Protected route availability changes immediately to
auth-only. Android Back cannot return to a protected route because that route family is no longer
mounted. Switching roles requires logout and a new sign-in during this MVP.
