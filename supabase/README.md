# GCC Academy backend (Supabase)

Phase 2 of `docs/ROADMAP.md`. The database behind the app: tables, access rules, derived views,
write functions, audit log, demo seed, and tests. Designed in `docs/DATA_MODEL.md`,
`docs/PERMISSIONS.md`, and `docs/API_CONTRACT.md`.

The app does not talk to this yet. Connecting it is Phase 3.

## Run it locally

Needs Docker Desktop running. The CLI runs through `npx`, so nothing is installed globally and
the app's `package.json` is unchanged.

```sh
# Database, auth and API only: fits in 4 GB of Docker memory
npx supabase@3.8.0 start -x studio,imgproxy,logflare,vector,edge-runtime,realtime,supavisor,mailpit,postgres-meta,storage-api

npx supabase@3.8.0 db reset     # rebuild from migrations + seed.sql
npx supabase@3.8.0 test db      # access and workflow tests (pgTAP); run right after db reset, they count seed rows
npx supabase@3.8.0 gen types typescript --local --schema public > types/database.ts
npx supabase@3.8.0 stop
```

## Demo accounts (local only)

| Role | Sign in | Secret |
| --- | --- | --- |
| Owner | `admin@gccacademy.in` | `gcc-admin-2026` |
| Coach (U13 head) | `sandeep@gccacademy.in` | `gcc-coach-2026` |
| Coach (U15 head) | `ramshad@gccacademy.in` | `gcc-coach-2026` |
| Parent of Ayaan | phone `+91 98460 31712` | code `123456` |

Real accounts are created by the academy office. Self sign-up is switched off.

## Layout

| Path | Contents |
| --- | --- |
| `migrations/…_core_schema.sql` | Enums, tables, constraints, `created_by`/`updated_by` stamping |
| `migrations/…_access_rules.sql` | Row level security on every table; `private` helper functions; narrow views for coach names, emergency contacts, and plan videos |
| `migrations/…_derived_views.sql` | Fee status, collection, money, expenses, attendance, coach salaries, squad reports, the player feed |
| `migrations/…_write_functions.sql` | `enrol_member`, `update_member`, `record_payment`, `decide_approval`, `save_attendance`, `publish_assessment`, `assign_video` |
| `migrations/…_audit_log.sql` | Audit trigger on money, members, family data, attendance, assessments, approvals; Admin activity view |
| `seed.sql` | The demo academy, with dates relative to the reset day so the demo stories hold |
| `tests/permissions.test.sql` | The access tests from `PERMISSIONS.md` §4 |
| `tests/workflows.test.sql` | The cross-role chains through the write functions |

## Rules for changing the schema

- Add a new migration; never edit one that has reached the hosted project.
- Every new table gets row level security and policies in the same migration.
- Run `db reset` and `test db`, then regenerate `types/database.ts`.

## Hosted project (not created yet)

1. Create the project in the Supabase dashboard (region: Mumbai, `ap-south-1`).
2. `npx supabase@3.8.0 login`, then `npx supabase@3.8.0 link --project-ref <ref>`.
3. `npx supabase@3.8.0 db push` applies the migrations. Do not run `seed.sql` against production.
4. Configure the SMS provider (decision D1) and turn off the local placeholder.
