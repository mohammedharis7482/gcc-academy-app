-- Push notification rules (decision D11): who is queued for which event, settings respected.
-- Run with: npx supabase test db (right after db reset)

begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

create function pg_temp.sign_in(p_key text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', md5(p_key)::uuid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;
create function pg_temp.sign_out() returns void language plpgsql as $$
begin execute 'reset role'; perform set_config('request.jwt.claims', '', true); end;
$$;
create function pg_temp.queued(p_key text, p_kind text) returns bigint language sql as $$
  select count(*) from public.notification_queue where profile_id = md5(p_key)::uuid and kind = p_kind
$$;

delete from public.notification_queue;

-- Feedback reaches the player's parent, and respects their setting.
select pg_temp.sign_in('user-sandeep');
select public.publish_assessment(md5('player-ayaan')::uuid, 'quick-feedback', 'Today’s Session', 'Finishing', 'Weak foot', 'Sharp finishing today.');
select pg_temp.sign_out();
select is(pg_temp.queued('user-ayaan-parent', 'progress_feedback'), 1::bigint, 'Feedback queues a notification for the parent');
update public.notification_preferences set progress_feedback = false where profile_id = md5('user-ayaan-parent')::uuid;
select pg_temp.sign_in('user-sandeep');
select public.publish_assessment(md5('player-ayaan')::uuid, 'quick-feedback', 'Today’s Session', 'Passing', 'Weak foot', 'Second note.');
select pg_temp.sign_out();
select is(pg_temp.queued('user-ayaan-parent', 'progress_feedback'), 1::bigint, 'A parent who turned feedback notifications off gets none');

-- Notifying or cancelling a session reaches the squad's parents.
select pg_temp.sign_in('user-sandeep');
update public.training_sessions set notified_at = now() where id = md5('session-u13-today')::uuid;
select pg_temp.sign_out();
select is(pg_temp.queued('user-ayaan-parent', 'training_updates'), 1::bigint, 'Notifying players about a session queues a message for U13 parents');
select pg_temp.sign_in('user-sandeep');
update public.training_sessions set status = 'cancelled' where id = md5('session-u13-today')::uuid;
select pg_temp.sign_out();
select is((select count(*) from public.notification_queue where profile_id = md5('user-ayaan-parent')::uuid and title = 'Training cancelled'), 1::bigint, 'Cancelling a session tells the parents');

-- Announcements reach exactly their audience.
select pg_temp.sign_in('user-owner');
insert into public.announcements (academy_id, title, message, audience) values (md5('academy-gcc')::uuid, 'Staff meeting', 'Office, Friday 4 PM.', 'coaches');
select pg_temp.sign_out();
select is(pg_temp.queued('user-sandeep', 'academy_announcements'), 1::bigint, 'A Coaches Only announcement reaches coaches');
select is(pg_temp.queued('user-ayaan-parent', 'academy_announcements'), 0::bigint, 'A Coaches Only announcement does not reach parents');
select pg_temp.sign_in('user-owner');
insert into public.announcements (academy_id, title, message, audience) values (md5('academy-gcc')::uuid, 'U15 friendly', 'Saturday away game.', 'squads');
insert into public.announcement_squads (announcement_id, squad_id) select id, md5('squad-u15')::uuid from public.announcements where title = 'U15 friendly';
select pg_temp.sign_out();
select is(pg_temp.queued('user-ayaan-parent', 'academy_announcements'), 0::bigint, 'A U15 announcement does not reach a U13 parent');

-- An assigned Session reaches the squad's parents.
select pg_temp.sign_in('user-sandeep');
select public.assign_video(md5('video-passing-under-pressure')::uuid, '{}', array[md5('squad-u13')::uuid], 'Watch before Thursday.');
select pg_temp.sign_out();
select is(pg_temp.queued('user-ayaan-parent', 'learning_recommendations'), 1::bigint, 'An assigned Session reaches the U13 parent');

-- Fee reminders: once per fee and stage, however often the daily job runs.
select private.queue_fee_reminders();
select private.queue_fee_reminders();
select is(pg_temp.queued('user-ayaan-parent', 'fee_reminders'), 1::bigint, 'A fee due soon is reminded once, even when the job runs twice');
select ok((select body from public.notification_queue where profile_id = md5('user-ayaan-parent')::uuid and kind = 'fee_reminders') like '₹1200 for Ayaan Mohammed is due by%', 'The reminder names the child and amount');

-- Nobody can read the queue through the API.
select pg_temp.sign_in('user-ayaan-parent');
select is((select count(*) from public.notification_queue), 0::bigint, 'The notification queue is not readable by app users');
select pg_temp.sign_out();

select * from finish();
rollback;
