-- GCC Football Academy: push notifications (Phase 5, decision D11).
--
-- Events queue a notification for each person who should hear about it, respecting their
-- notification settings. The send-push Edge Function delivers the queue through the Expo push
-- service. It is called when rows are queued (when this environment's function URL and key are in
-- Vault) and every minute by pg_cron as a safety net.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create table public.notification_queue (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  -- The notification setting that governs this message (notification_preferences column).
  kind text not null check (kind in ('training_updates', 'progress_feedback', 'fee_reminders', 'learning_recommendations', 'academy_announcements')),
  title text not null,
  body text not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  error text
);
create index notification_queue_pending on public.notification_queue (created_at) where sent_at is null;
-- A fee reminder is queued once per fee and stage.
create unique index notification_queue_fee_once on public.notification_queue (profile_id, (data->>'fee_key')) where data ? 'fee_key';

-- Only the send-push function (service role) reads or changes the queue.
alter table public.notification_queue enable row level security;

-- ---------------------------------------------------------------------------
-- Recipients
-- ---------------------------------------------------------------------------
create function private.parents_of_players(p_players uuid[]) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct g.profile_id), '{}')
  from public.player_guardians pg join public.guardians g on g.id = pg.guardian_id
  where pg.player_id = any (p_players) and g.profile_id is not null
$$;

create function private.parents_of_squads(p_squads uuid[]) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select private.parents_of_players(coalesce(array_agg(id), '{}'))
  from public.players where squad_id = any (p_squads) and enrolment_status <> 'left'
$$;

-- Asks the send-push function to deliver now, if this environment has configured it in Vault.
create function private.dispatch_push() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_function_url');
  v_key text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_function_key');
begin
  if v_url is null or v_key is null then return; end if;
  if not exists (select 1 from public.notification_queue where sent_at is null) then return; end if;
  perform net.http_post(url := v_url, body := '{}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key));
end;
$$;

-- Queues one message for each profile whose setting for this kind is on (default on).
create function private.queue_notification(p_profiles uuid[], p_kind text, p_title text, p_body text, p_data jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notification_queue (profile_id, kind, title, body, data)
  select p.id, p_kind, left(p_title, 80), left(p_body, 180), p_data
  from public.profiles p
  left join public.notification_preferences np on np.profile_id = p.id
  where p.id = any (p_profiles)
    and coalesce(case p_kind
      when 'training_updates' then np.training_updates
      when 'progress_feedback' then np.progress_feedback
      when 'fee_reminders' then np.fee_reminders
      when 'learning_recommendations' then np.learning_recommendations
      when 'academy_announcements' then np.academy_announcements
    end, true)
  on conflict do nothing;
  perform private.dispatch_push();
end;
$$;

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------

-- Training: the coach notifies players about a session, or cancels it.
create function private.notify_session_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_squad text := (select name from public.squads where id = new.squad_id);
  v_when text := to_char(new.session_date, 'FMDay, FMDD FMMonth') || ' · ' || to_char(new.start_time, 'FMHH12:MI AM');
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    perform private.queue_notification(private.parents_of_squads(array[new.squad_id]), 'training_updates', 'Training cancelled', v_squad || ' training on ' || v_when || ' is cancelled.', jsonb_build_object('route', '/training/schedule'));
  elsif new.notified_at is not null and new.notified_at is distinct from old.notified_at then
    perform private.queue_notification(private.parents_of_squads(array[new.squad_id]), 'training_updates', 'Training schedule', v_squad || ' trains ' || v_when || '.', jsonb_build_object('route', '/training/schedule'));
  end if;
  return new;
end;
$$;
create trigger notify_session_change after update of notified_at, status on public.training_sessions
  for each row execute function private.notify_session_change();

-- Feedback and assessments reach the player's parents.
create function private.notify_assessment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text := (select full_name from public.players where id = new.player_id);
begin
  perform private.queue_notification(private.parents_of_players(array[new.player_id]), 'progress_feedback',
    case when new.mode = 'full-assessment' then 'New assessment for ' || v_name else 'New coach feedback for ' || v_name end,
    new.comment,
    jsonb_build_object('route', case when new.mode = 'full-assessment' then '/progress/assessment/' else '/progress/feedback/' end || new.id));
  return new;
end;
$$;
create trigger notify_assessment after insert on public.assessments for each row execute function private.notify_assessment();

-- An assigned Academy Session reaches the targeted player's or squad's parents.
create function private.notify_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_video record;
begin
  select v.title, v.slug into v_video from public.video_assignments a join public.videos v on v.id = a.video_id where a.id = new.assignment_id;
  perform private.queue_notification(
    case when new.player_id is not null then private.parents_of_players(array[new.player_id]) else private.parents_of_squads(array[new.squad_id]) end,
    'learning_recommendations', 'New Academy Session to watch', v_video.title, jsonb_build_object('route', '/sessions/' || v_video.slug));
  return new;
end;
$$;
create trigger notify_assignment after insert on public.video_assignment_targets for each row execute function private.notify_assignment();

-- Announcements: all players, coaching staff, or (through announcement_squads) chosen squads.
create function private.notify_announcement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.audience = 'all-players' then
    perform private.queue_notification((select coalesce(array_agg(id), '{}') from public.profiles where role = 'parent' and academy_id = new.academy_id), 'academy_announcements', new.title, new.message, jsonb_build_object('route', '/updates'));
  elsif new.audience = 'coaches' then
    perform private.queue_notification((select coalesce(array_agg(profile_id), '{}') from public.coaches where profile_id is not null and academy_id = new.academy_id and archived_at is null), 'academy_announcements', new.title, new.message, jsonb_build_object('route', '/'));
  end if;
  return new;
end;
$$;
create trigger notify_announcement after insert on public.announcements for each row execute function private.notify_announcement();

create function private.notify_announcement_squad() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_announcement record;
begin
  select title, message into v_announcement from public.announcements where id = new.announcement_id;
  perform private.queue_notification(private.parents_of_squads(array[new.squad_id]), 'academy_announcements', v_announcement.title, v_announcement.message, jsonb_build_object('route', '/updates'));
  return new;
end;
$$;
create trigger notify_announcement_squad after insert on public.announcement_squads for each row execute function private.notify_announcement_squad();

-- Fee reminders (daily): three days before the due date, and once when overdue.
create function private.queue_fee_reminders() returns void
language plpgsql security definer set search_path = '' as $$
declare v_fee record;
begin
  for v_fee in
    select f.fee_id, f.player_id, f.full_name, f.period, f.amount_due, f.due_date,
           case when current_date > f.due_date then 'overdue' else 'due' end as stage
    from public.fee_status_v f
    where f.status <> 'paid' and (f.due_date between current_date and current_date + 3 or current_date > f.due_date)
  loop
    perform private.queue_notification(private.parents_of_players(array[v_fee.player_id]), 'fee_reminders',
      to_char(v_fee.period, 'FMMonth') || case when v_fee.stage = 'overdue' then ' fee overdue' else ' fee due soon' end,
      '₹' || v_fee.amount_due || ' for ' || v_fee.full_name || case when v_fee.stage = 'overdue' then ' was due on ' else ' is due by ' end || to_char(v_fee.due_date, 'FMDD FMMonth') || '.',
      jsonb_build_object('route', '/profile/fees', 'fee_key', v_fee.fee_id || ':' || v_fee.stage));
  end loop;
end;
$$;

-- Schedules (UTC): fee reminders at 09:00 India time; delivery safety net every minute.
select cron.schedule('gcc-fee-reminders', '30 3 * * *', 'select private.queue_fee_reminders()');
select cron.schedule('gcc-push-dispatch', '* * * * *', 'select private.dispatch_push()');
