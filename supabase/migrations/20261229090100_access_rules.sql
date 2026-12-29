-- GCC Football Academy: access rules. Source of truth: docs/PERMISSIONS.md.
-- Every table has row level security. Helpers live in the `private` schema, which the API does
-- not expose, and run as the definer so policies can look up the caller's role and links.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

-- Signed-out callers get nothing from the public schema.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon;

-- ---------------------------------------------------------------------------
-- Who is calling
-- ---------------------------------------------------------------------------
create function private.my_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid()
$$;

create function private.my_academy() returns uuid
language sql stable security definer set search_path = '' as $$
  select academy_id from public.profiles where id = auth.uid()
$$;

create function private.is_office() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role in ('owner', 'admin') from public.profiles where id = auth.uid()), false)
$$;

create function private.my_coach_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select c.id from public.coaches c
  join public.profiles p on p.id = c.profile_id
  where c.profile_id = auth.uid() and p.role = 'coach' and c.archived_at is null
$$;

-- Squads the signed-in coach leads or assists. Recomputed on every query, so an Admin
-- reassignment changes access immediately.
create function private.my_squad_ids() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct s.id), '{}')
  from public.squads s
  left join public.squad_coaches sc on sc.squad_id = s.id
  where private.my_coach_id() is not null
    and (s.head_coach_id = private.my_coach_id() or sc.coach_id = private.my_coach_id())
$$;

-- Players linked to the signed-in parent (siblings included).
create function private.my_player_ids() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(pg.player_id), '{}')
  from public.player_guardians pg
  join public.guardians g on g.id = pg.guardian_id
  where g.profile_id = auth.uid()
$$;

-- Current squads of the parent's children.
create function private.my_child_squad_ids() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct squad_id), '{}') from public.players where id = any (private.my_player_ids())
$$;

-- Players currently in the signed-in coach's squads.
create function private.coach_player_ids() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(id), '{}') from public.players where squad_id = any (private.my_squad_ids())
$$;


-- ---------------------------------------------------------------------------
-- Row level security on every table
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    -- Not forced: the private helpers run as the table owner and must see every row to work out
    -- the caller's links. Every API role (anon, authenticated) is still bound by these policies.
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- Academy and structure: readable by everyone signed in to the academy; changed by the office.
create policy academies_read on public.academies for select to authenticated using (id = private.my_academy());
create policy academies_office on public.academies for update to authenticated using (private.is_office() and id = private.my_academy());

create policy grounds_read on public.grounds for select to authenticated using (academy_id = private.my_academy());
create policy grounds_office on public.grounds for all to authenticated using (private.is_office() and academy_id = private.my_academy()) with check (private.is_office() and academy_id = private.my_academy());

create policy squads_read on public.squads for select to authenticated using (academy_id = private.my_academy());
create policy squads_office on public.squads for all to authenticated using (private.is_office() and academy_id = private.my_academy()) with check (private.is_office() and academy_id = private.my_academy());

create policy squad_coaches_read on public.squad_coaches for select to authenticated using (exists (select 1 from public.squads s where s.id = squad_id and s.academy_id = private.my_academy()));
create policy squad_coaches_office on public.squad_coaches for all to authenticated using (private.is_office()) with check (private.is_office());

-- Profiles: yourself, the office, and staff names (needed to show who sent an announcement).
create policy profiles_read on public.profiles for select to authenticated using (
  id = auth.uid()
  or (academy_id = private.my_academy() and (private.is_office() or role in ('owner', 'admin', 'coach')))
);
create policy profiles_office on public.profiles for all to authenticated using (private.is_office() and academy_id = private.my_academy()) with check (private.is_office() and academy_id = private.my_academy());
create policy profiles_self_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Only the owner changes owner/admin accounts; nobody but the office changes role, academy or staff code.
create function private.guard_profile_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.role in ('owner', 'admin') or old.role in ('owner', 'admin')) and private.my_role() is distinct from 'owner' and auth.uid() is not null then
    raise exception 'Only the academy owner can change owner or admin accounts';
  end if;
  if not private.is_office() and auth.uid() is not null
     and (new.role is distinct from old.role or new.academy_id is distinct from old.academy_id or new.staff_code is distinct from old.staff_code) then
    raise exception 'Only the academy office can change account roles';
  end if;
  return new;
end;
$$;
create trigger guard_profile_change before update on public.profiles for each row execute function private.guard_profile_change();

-- Coaches: the full record (salary, phone) is office-only, plus a coach's own row.
-- Everyone else reads names and roles through coach_directory_v.
create policy coaches_read on public.coaches for select to authenticated using (
  academy_id = private.my_academy() and (private.is_office() or profile_id = auth.uid())
);
create policy coaches_office on public.coaches for all to authenticated using (private.is_office() and academy_id = private.my_academy()) with check (private.is_office() and academy_id = private.my_academy());

create view public.coach_directory_v with (security_barrier = true) as
  select c.id, c.name, c.role_title, c.availability, c.profile_id
  from public.coaches c
  where c.academy_id = private.my_academy() and c.archived_at is null;
grant select on public.coach_directory_v to authenticated;

-- Players: office all; coach own squads; parent own children.
create policy players_read on public.players for select to authenticated using (
  academy_id = private.my_academy() and (private.is_office() or id = any (private.coach_player_ids()) or id = any (private.my_player_ids()))
);
create policy players_office on public.players for all to authenticated using (private.is_office() and academy_id = private.my_academy()) with check (private.is_office() and academy_id = private.my_academy());

-- Guardians: family data. Office, and the guardian themselves. Coaches see none of it here.
create policy guardians_read on public.guardians for select to authenticated using (
  academy_id = private.my_academy() and (private.is_office() or profile_id = auth.uid())
);
create policy guardians_office on public.guardians for all to authenticated using (private.is_office() and academy_id = private.my_academy()) with check (private.is_office() and academy_id = private.my_academy());
create policy guardians_self_update on public.guardians for update to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy player_guardians_read on public.player_guardians for select to authenticated using (private.is_office() or player_id = any (private.my_player_ids()));
create policy player_guardians_office on public.player_guardians for all to authenticated using (private.is_office()) with check (private.is_office());

-- Decision D7: a coach sees an emergency number for players in their own squads, nothing else.
create view public.squad_emergency_contacts_v with (security_barrier = true) as
  select p.id as player_id, p.squad_id, g.name as guardian_name, coalesce(g.emergency_phone, g.phone) as emergency_phone
  from public.players p
  join public.player_guardians pg on pg.player_id = p.id and pg.is_primary
  join public.guardians g on g.id = pg.guardian_id
  where p.squad_id = any (private.my_squad_ids()) or private.is_office();
grant select on public.squad_emergency_contacts_v to authenticated;

-- Training sessions: office all; coach own squads (read and write); parent own children's squads.
create policy sessions_read on public.training_sessions for select to authenticated using (
  private.is_office() or squad_id = any (private.my_squad_ids()) or squad_id = any (private.my_child_squad_ids())
);
create policy sessions_write on public.training_sessions for insert to authenticated with check (private.is_office() or squad_id = any (private.my_squad_ids()));
create policy sessions_update on public.training_sessions for update to authenticated
  using (private.is_office() or squad_id = any (private.my_squad_ids()))
  with check (private.is_office() or squad_id = any (private.my_squad_ids()));

-- Attendance: written by the coach of the session's squad; read by the office, that coach, and the player's parent.
create policy attendance_read on public.attendance for select to authenticated using (
  private.is_office() or player_id = any (private.my_player_ids())
  or exists (select 1 from public.training_sessions s where s.id = session_id and s.squad_id = any (private.my_squad_ids()))
);
create policy attendance_write on public.attendance for insert to authenticated with check (
  exists (select 1 from public.training_sessions s where s.id = session_id and s.squad_id = any (private.my_squad_ids()))
);
create policy attendance_update on public.attendance for update to authenticated
  using (exists (select 1 from public.training_sessions s where s.id = session_id and s.squad_id = any (private.my_squad_ids())))
  with check (exists (select 1 from public.training_sessions s where s.id = session_id and s.squad_id = any (private.my_squad_ids())));

-- Training plans: coach notes stay with staff. Parents read only the assigned videos via squad_plan_videos_v.
create policy plans_read on public.training_plans for select to authenticated using (
  private.is_office() or exists (select 1 from public.training_sessions s where s.id = session_id and s.squad_id = any (private.my_squad_ids()))
);
create policy plans_write on public.training_plans for insert to authenticated with check (
  exists (select 1 from public.training_sessions s where s.id = session_id and s.squad_id = any (private.my_squad_ids()))
);
create policy plans_update on public.training_plans for update to authenticated
  using (exists (select 1 from public.training_sessions s where s.id = session_id and s.squad_id = any (private.my_squad_ids())))
  with check (exists (select 1 from public.training_sessions s where s.id = session_id and s.squad_id = any (private.my_squad_ids())));

create view public.squad_plan_videos_v with (security_barrier = true) as
  select tp.session_id, s.squad_id, tp.video_ids, tp.status
  from public.training_plans tp
  join public.training_sessions s on s.id = tp.session_id
  where s.squad_id = any (private.my_child_squad_ids()) or s.squad_id = any (private.my_squad_ids()) or private.is_office();
grant select on public.squad_plan_videos_v to authenticated;

-- Videos: published videos for everyone in the academy; drafts and changes for the office (decision D9).
create policy videos_read on public.videos for select to authenticated using (
  academy_id = private.my_academy() and (published_at is not null or private.is_office())
);
create policy videos_office on public.videos for all to authenticated using (private.is_office() and academy_id = private.my_academy()) with check (private.is_office() and academy_id = private.my_academy());

-- Video assignments: created by coaches for their own squads and players.
create policy assignments_read on public.video_assignments for select to authenticated using (
  private.is_office() or assigned_by = private.my_coach_id()
  or exists (
    select 1 from public.video_assignment_targets t where t.assignment_id = video_assignments.id
      and (t.player_id = any (private.my_player_ids()) or t.squad_id = any (private.my_child_squad_ids())
           or t.squad_id = any (private.my_squad_ids()) or t.player_id = any (private.coach_player_ids()))
  )
);
create policy assignments_write on public.video_assignments for insert to authenticated with check (assigned_by = private.my_coach_id());

create policy assignment_targets_read on public.video_assignment_targets for select to authenticated using (
  private.is_office()
  or player_id = any (private.my_player_ids()) or squad_id = any (private.my_child_squad_ids())
  or squad_id = any (private.my_squad_ids()) or player_id = any (private.coach_player_ids())
);
create policy assignment_targets_write on public.video_assignment_targets for insert to authenticated with check (
  exists (select 1 from public.video_assignments a where a.id = assignment_id and a.assigned_by = private.my_coach_id())
  and (squad_id = any (private.my_squad_ids()) or player_id = any (private.coach_player_ids()))
);

-- Video progress: kept by the parent's app for their own children.
create policy progress_read on public.video_progress for select to authenticated using (
  private.is_office() or player_id = any (private.my_player_ids()) or player_id = any (private.coach_player_ids())
);
create policy progress_write on public.video_progress for insert to authenticated with check (player_id = any (private.my_player_ids()));
create policy progress_update on public.video_progress for update to authenticated using (player_id = any (private.my_player_ids())) with check (player_id = any (private.my_player_ids()));

-- Assessments: written by the coach of the player's squad; corrections by the author within 24 hours.
create policy assessments_read on public.assessments for select to authenticated using (
  private.is_office() or player_id = any (private.my_player_ids()) or player_id = any (private.coach_player_ids())
);
create policy assessments_write on public.assessments for insert to authenticated with check (
  coach_id = private.my_coach_id() and player_id = any (private.coach_player_ids())
);
create policy assessments_correct on public.assessments for update to authenticated
  using (coach_id = private.my_coach_id() and published_at > now() - interval '24 hours')
  with check (coach_id = private.my_coach_id());

create policy ratings_read on public.assessment_ratings for select to authenticated using (exists (select 1 from public.assessments a where a.id = assessment_id));
create policy ratings_write on public.assessment_ratings for all to authenticated
  using (exists (select 1 from public.assessments a where a.id = assessment_id and a.coach_id = private.my_coach_id() and a.published_at > now() - interval '24 hours'))
  with check (exists (select 1 from public.assessments a where a.id = assessment_id and a.coach_id = private.my_coach_id() and a.published_at > now() - interval '24 hours'));

create policy assessment_videos_read on public.assessment_videos for select to authenticated using (exists (select 1 from public.assessments a where a.id = assessment_id));
create policy assessment_videos_write on public.assessment_videos for all to authenticated
  using (exists (select 1 from public.assessments a where a.id = assessment_id and a.coach_id = private.my_coach_id() and a.published_at > now() - interval '24 hours'))
  with check (exists (select 1 from public.assessments a where a.id = assessment_id and a.coach_id = private.my_coach_id() and a.published_at > now() - interval '24 hours'));

-- Money: the office only, plus a parent's own children's fees and payments.
create policy fees_read on public.fees for select to authenticated using (private.is_office() or player_id = any (private.my_player_ids()));
create policy fees_office on public.fees for all to authenticated using (private.is_office()) with check (private.is_office());

create policy payments_read on public.payments for select to authenticated using (
  private.is_office() or exists (select 1 from public.fees f where f.id = fee_id and f.player_id = any (private.my_player_ids()))
);
create policy payments_office on public.payments for all to authenticated using (private.is_office()) with check (private.is_office());

create policy income_office on public.income for all to authenticated using (private.is_office() and academy_id = private.my_academy()) with check (private.is_office() and academy_id = private.my_academy());
create policy expenses_office on public.expenses for all to authenticated using (private.is_office() and academy_id = private.my_academy()) with check (private.is_office() and academy_id = private.my_academy());

-- Announcements. Parents: all-players, or their children's squads. Coaches: staff notices,
-- all-players, their own squads, or their own posts. Coaches cannot address coaching staff.
create function private.can_read_announcement(a_id uuid, a_academy uuid, a_author uuid, a_audience public.announcement_audience) returns boolean
language sql stable security definer set search_path = '' as $$
  select a_academy = private.my_academy() and (
    private.is_office()
    or a_author = auth.uid()
    or a_audience = 'all-players'
    or (a_audience = 'coaches' and private.my_coach_id() is not null)
    or (a_audience = 'squads' and exists (
      select 1 from public.announcement_squads s where s.announcement_id = a_id
        and (s.squad_id = any (private.my_child_squad_ids()) or s.squad_id = any (private.my_squad_ids()))
    ))
  )
$$;
create policy announcements_read on public.announcements for select to authenticated using (private.can_read_announcement(id, academy_id, author_id, audience));
create policy announcements_write on public.announcements for insert to authenticated with check (
  author_id = auth.uid() and academy_id = private.my_academy()
  and (private.is_office() or (private.my_coach_id() is not null and audience <> 'coaches'))
);
create policy announcement_squads_read on public.announcement_squads for select to authenticated using (
  exists (select 1 from public.announcements a where a.id = announcement_id)
);
create policy announcement_squads_write on public.announcement_squads for insert to authenticated with check (
  exists (select 1 from public.announcements a where a.id = announcement_id and a.author_id = auth.uid())
  and (private.is_office() or squad_id = any (private.my_squad_ids()))
);

-- Approvals: coaches raise requests for their own squads; only the office decides (decide_approval).
create policy approvals_read on public.approvals for select to authenticated using (
  academy_id = private.my_academy() and (private.is_office() or requested_by = auth.uid())
);
-- The office decides requests (through decide_approval, which locks and updates the row).
create policy approvals_decide on public.approvals for update to authenticated
  using (private.is_office() and academy_id = private.my_academy())
  with check (private.is_office() and academy_id = private.my_academy());
create policy approvals_request on public.approvals for insert to authenticated with check (
  academy_id = private.my_academy() and state = 'pending' and requested_by = auth.uid()
  and (private.is_office() or player_id = any (private.coach_player_ids()) or coach_id = private.my_coach_id())
);

-- Personal settings: your own rows only.
create policy feed_reads_own on public.feed_reads for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy preferences_own on public.notification_preferences for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy device_tokens_own on public.device_tokens for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

grant execute on all functions in schema private to authenticated;
