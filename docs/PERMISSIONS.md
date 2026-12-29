# Permissions

Phase 1 deliverable 1.2. Who can read and change what. Status: **draft for client approval**.

These rules are enforced **in the database** with Supabase Row Level Security (RLS), not by hiding
buttons. A request the rules do not allow returns nothing or fails, whatever the app sends.
Every table has RLS switched on; a table without a policy is unreadable.

---

## 1. Roles

| Role | Who | Scope |
| --- | --- | --- |
| `owner` | Academy owner (Sreerag Ambadi) | Everything in the academy, including staff and money |
| `admin` | Office staff | Everything except changing owner/admin accounts |
| `coach` | Coaching staff with a login | The squads they lead or assist (`squads.head_coach_id` or `squad_coaches`) |
| `parent` | Player/Parent app account | Only their own children (`player_guardians`) |

"My squads" for a coach and "my children" for a parent are computed in the database from those
link tables, so an Admin transfer or reassignment changes access immediately.

---

## 2. Matrix

R = read, C = create, U = update, — = no access. "Own" = my children (parent) or my squads (coach).

| Table / view | Owner & Admin | Coach | Parent |
| --- | --- | --- | --- |
| `academies` | R U | R | R |
| `profiles` | R C U (owner manages admins) | R self, U own name/language | R self, U own name/language |
| `coaches` | R C U | R all names & roles; U own phone/availability | R names & roles of own children's coaches |
| `players` | R C U | R own squads (no guardian data) | R own children |
| `guardians`, `player_guardians` | R C U | — (see decision D7) | R self; U own phone/email |
| `squads`, `squad_coaches`, `grounds` | R C U | R | R own children's squads |
| `training_sessions` | R C U | R own squads; C U own squads | R own children's squads |
| `attendance` | R | R C U own squads | R own children |
| `training_plans` | R | R C U own squads | R `video_ids` and status only |
| `assessments` (+ ratings, videos) | R | R own squads; C own squads; U own within 24 h | R own children |
| `videos` | R C U | R published | R published |
| `video_assignments` (+ targets) | R | R own; C to own squads/players | R where targeting own child or their squad |
| `video_progress` | R | R own squads | R own children; C U own children |
| `fees`, `payments`, `fee_status_v` | R C U | — | R own children |
| `income`, `expenses`, money views | R C U | — | — |
| `coach_salary_v` | R | R own row | — |
| `approvals` | R C U (decide) | R own requests; C requests for own squads | — |
| `announcements` (+ squads) | R C U all | R audience `coaches`, `all-players`, own squads; C to own squads or all players | R audience `all-players` or own children's squads |
| `feed_reads`, `notification_preferences`, `device_tokens` | own only | own only | own only |
| `audit_log` | R | — | — |

---

## 3. Rules in plain language

1. **A parent sees only their own children.** Another player's name, attendance, rating, fee,
   or guardian is never returned. With siblings, they see each child they are linked to.
2. **Coaches see training data, not family or money data.** Coach Player Detail already leaves out
   guardian contact and fees; the database enforces the same.
3. **A coach acts only on their own squads**: scheduling, attendance, plans, feedback, assignments,
   and squad announcements.
4. **Only the office touches money**: fees, payments, income, expenses, salaries, concessions.
5. **Approvals change records only through a database function**, which checks the decider's
   role and applies the change and the decision together.
6. **Published feedback is not silently rewritten.** A coach may correct an assessment for 24
   hours; after that a correction is a new assessment, so the parent's history stays honest.
7. **Every write is attributed.** `created_by` / `updated_by` are set by the database from the
   signed-in user, never sent by the app.
8. **Money, fees, members, guardians, attendance, assessments, and approvals are audited.**
9. **Storage follows the same rules.** Player photos are readable by the academy, the player's
   coaches, and their own parent; videos by any signed-in academy account.

---

## 4. Tests that must pass before Phase 2 is done

Written as pgTAP tests in `supabase/tests/` (Phase 2, task 2.8):

| # | As | Tries to | Expected |
| --- | --- | --- | --- |
| 1 | Parent of Ayaan | read Farhan's attendance | 0 rows |
| 2 | Parent of Ayaan | read Ayaan's fees | Ayaan's rows only |
| 3 | Parent | insert a payment | denied |
| 4 | Coach Sandeep (U13) | read U15 attendance | 0 rows |
| 5 | Coach Sandeep | read any guardian phone | 0 rows |
| 6 | Coach Sandeep | save attendance for a U10 session | denied |
| 7 | Coach Sandeep | read expenses | 0 rows |
| 8 | Coach | read an announcement with audience `coaches` | allowed |
| 9 | Parent | read an announcement with audience `coaches` | 0 rows |
| 10 | Admin | decide an approval | allowed, change applied with the decision |
| 11 | Coach | decide an approval | denied |
| 12 | Anyone signed out | read any table | denied |
| 13 | Admin transfers Ayaan to U15 | Coach Sandeep reads Ayaan | 0 rows; Coach Ramshad reads Ayaan |
| 14 | Coach | update another coach's assessment | denied |
| 15 | Any write | `created_by` | equals the signed-in user, whatever the app sent |
