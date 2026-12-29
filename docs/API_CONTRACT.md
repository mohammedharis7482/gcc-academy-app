# API Contract

Phase 1 deliverable 1.3. Every read and write the app performs today, and the backend operation
that will serve it. Status: **draft for client approval**.

## How the app will talk to the backend

The screens already read and write only through the context providers (Phase 0). In Phase 3 each
provider's data source changes from device storage to Supabase; **the provider APIs below stay the
same, so screens do not change.**

| Kind | Supabase mechanism |
| --- | --- |
| Read a table or view | `supabase.from(...).select()`, filtered by RLS (`docs/PERMISSIONS.md`) |
| Simple write | `insert` / `update` on a table; RLS checks the role and squad |
| Write that changes several records together | Postgres function called with `supabase.rpc(...)`, one transaction |
| Server-only logic | Edge Function (payment webhook, push notifications, report export) |
| Files | Supabase Storage buckets `player-photos` (private), `videos` (signed URLs) |

All writes return the saved row; the provider replaces its local copy with it. A failed write
leaves the screen's draft in place and shows the existing error state.

Functions marked **rpc** are new Postgres functions; their names are part of this contract.

---

## ProfileProvider: session and preferences

| App call | Backend |
| --- | --- |
| `signIn(credentials)` | `auth.signInWithOtp` / `verifyOtp` (parents) or `auth.signInWithPassword` (staff), then read own `profiles` row (see decision D1) |
| session restore | `auth.getSession()`; token refresh is automatic |
| `logout()` | `auth.signOut()` |
| `togglePreference`, `resetSettings` | upsert own `notification_preferences` |
| `setLanguage` | update own `profiles.language` |

## AdminDataProvider: academy records (Admin writes; all roles read through RLS)

| App call | Backend |
| --- | --- |
| members, coaches, squads, approvals, announcements | `players` + `guardians` / `coaches` / `squads` + `squad_coaches` / `approvals` / `announcements` |
| feeRecords, `getMemberFees`, `getFeeRecord` | `fee_status_v` |
| expenses, incomes, `getExpense` | `expenses`, `income` |
| `getCollectionSummary`, `getMoneySummary`, `getExpenseBreakdown`, `getCoachSalaries`, `getSquadReports`, overview | the matching views in `DATA_MODEL.md` §4 |
| activity | `audit_log` summarised by a view (`admin_activity_v`) |
| `getPlayerProfile` | `players` + squad + coaches + guardians + `fee_status_v` (parent reads own children only) |
| `enrolMember(input)` | **rpc** `enrol_member`: player, guardian, link, jersey number, first fee, in one transaction |
| `updateMember(input)` | **rpc** `update_member`: player and guardian fields; squad change re-bills the next period |
| `addCoach(input)` | insert `coaches` (+ `squad_coaches`); optional invite to create a login |
| `updateSquad(override)` | update `squads` |
| `recordPayment(input)` | **rpc** `record_payment`: inserts `payments`, issues the next `receipt_number` |
| `decideApproval(id, state)` | **rpc** `decide_approval`: applies the change and the decision together |
| `postAnnouncement(input)` | insert `announcements` (+ `announcement_squads`); trigger queues push (Phase 5) |
| `recordExpense`, `recordIncome` | insert `expenses` / `income` |
| `payCoachSalary(input)` | insert `expenses` (Coach Salary); unique per coach and period |
| `resetAdminData` | demo mode only; not available against the backend |

## AcademyDataProvider: roster (derived)

| App call | Backend |
| --- | --- |
| players, squads, `getPlayer`, `getSquadPlayers`, `getCategoryPlayers` | `players` + `squads`, read through RLS (coach: own squads; parent: own children) |

## AcademyOperationsProvider: sessions, coach announcements, assignments

| App call | Backend |
| --- | --- |
| schedules, `getSchedule`, `getSchedulesForCategory` | `training_sessions` |
| `publishSchedule(input)` | insert / update `training_sessions` (coach: own squads) |
| `cancelSchedule(id)` | update `status = cancelled`, set `notified_at` |
| `notifySchedule(id)` | update `notified_at`; trigger queues push |
| `postAnnouncement(input)` | insert `announcements` with the coach as author |
| assignments, `getAssignmentsForPlayer` | `video_assignments` + targets |
| `assignSession(input)` | **rpc** `assign_video`: assignment and its targets together |

## AttendanceProvider

| App call | Backend |
| --- | --- |
| sessions, `getSession`, `getDefaultSessionForSquad` | `training_sessions` (not cancelled) |
| records, `getSessionRecord`, `getSessionEntries`, `getSessionSummary` | `attendance` for the session |
| `getPlayerSummary`, `getPlayerHistory` | `player_attendance_v`, `attendance` |
| draft actions (`setStatus`, `setNote`, `markAllPresent`, …) | local only until saved |
| `saveDraft()` | **rpc** `save_attendance(session_id, entries)`: upserts every row and stamps `attendance_submitted_at` |

## AssessmentProvider

| App call | Backend |
| --- | --- |
| records, `getAssessmentById`, `getPlayerAssessments`, `getLatestAssessment`, `getLatestFullAssessment`, `getRecommendedLessonIds` | `assessments` + `assessment_ratings` + `assessment_videos` |
| `publish(draft)` | **rpc** `publish_assessment`: assessment, ratings, and videos together |

## TrainingPlanProvider

| App call | Backend |
| --- | --- |
| plans, `getPlan`, `getAssignedLessonIds` | `training_plans` (template when no row) |
| `savePlan(plan)` | upsert `training_plans` |

## LearningProvider

| App call | Backend |
| --- | --- |
| lessons | `videos` (published) with signed URLs |
| `getProgress` | `video_progress` |
| `markComplete`, `advanceLesson` | upsert `video_progress` (parent: own child) |

## UpdatesProvider: Player feed

| App call | Backend |
| --- | --- |
| updates | `player_feed_v` for the signed-in parent's children; the four `sync*` channels are replaced by this one view |
| `isRead`, `unreadCount` | `feed_reads` |
| `markRead`, `markAllRead` | insert `feed_reads` |

## Edge Functions (no screen calls them directly)

| Function | Phase | Purpose |
| --- | --- | --- |
| `send-push` | 5 | Sends Expo push notifications queued by triggers, respecting `notification_preferences` |
| `razorpay-webhook` | 6 | Verifies the signature and records an `Online` payment |
| `export-report` | 7 | Builds PDF / CSV reports for the Admin |

## Offline behaviour

The last successful read of each provider is cached on the device so screens open offline, read
only. Writes need a connection; the existing offline banner and error states explain this. Queued
offline writes are not in scope.
