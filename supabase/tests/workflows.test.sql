-- The cross-role chains (CLAUDE.md §8) through the write functions, as the right person.
-- Run with: npx supabase test db

begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

create function pg_temp.sign_in(p_key text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', md5(p_key)::uuid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;
create function pg_temp.sign_out() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Player onboarding: the office enrols a member with a guardian, jersey and first fee.
select pg_temp.sign_in('user-owner');
create temp table enrolled on commit drop as
  select * from public.enrol_member('Test Kid Rahman', md5('squad-u13')::uuid, '2013-04-02', 'Forward', 'Monthly Foundation', 'active', 'Rahman K', 'Father', '+91 98765 43210');
select matches((select player_code from enrolled), '^GCC-U13-[0-9]{3}$', 'Onboarding: the new member gets a U13 player code');
select is((select count(*) from public.fee_status_v where player_id = (select id from enrolled) and status = 'pending'), 1::bigint, 'Onboarding: the first fee is billed and pending');
select is((select count(*) from public.player_guardians where player_id = (select id from enrolled)), 1::bigint, 'Onboarding: the guardian is linked');
select pg_temp.sign_out();
select pg_temp.sign_in('user-sandeep');
select is((select count(*) from public.players where full_name = 'Test Kid Rahman'), 1::bigint, 'Onboarding: the U13 coach sees the new member on his roster');
select pg_temp.sign_out();

-- Fee payment: the office records it; the parent sees it paid with a receipt.
select pg_temp.sign_in('user-owner');
select ok((select receipt_number from public.record_payment((select fee_id from public.fee_status_v where player_id = md5('player-ayaan')::uuid and status = 'pending'), 'UPI', 'UPI-77881')) like 'GCC-R-%',
  'Fee payment: a receipt number is issued');
select throws_ok($$ select public.record_payment((select fee_id from public.fee_status_v where player_id = md5('player-ayaan')::uuid and period = date_trunc('month', current_date)), 'Cash', null) $$,
  'This fee has already been collected', 'Fee payment: a fee cannot be collected twice');
select pg_temp.sign_out();
select pg_temp.sign_in('user-ayaan-parent');
select is((select status from public.fee_status_v where period = date_trunc('month', current_date)), 'paid', 'Fee payment: the parent sees this month paid');
select ok(exists (select 1 from public.player_feed_v where item_key like 'fee:%:paid'), 'Fee payment: the parent feed shows the payment recorded');
select pg_temp.sign_out();

-- Training: the coach schedules, takes attendance and publishes feedback; the parent sees it.
select pg_temp.sign_in('user-sandeep');
insert into public.training_sessions (id, squad_id, coach_id, session_date, start_time, end_time, focus_note, notified_at)
values (md5('session-test')::uuid, md5('squad-u13')::uuid, md5('coach-sandeep')::uuid, current_date + 3, '17:00', '18:30', 'Finishing.', now());
select lives_ok($$ select public.save_attendance(md5('session-test')::uuid,
  (select jsonb_agg(jsonb_build_object('player_id', id, 'status', 'present')) from public.players where squad_id = md5('squad-u13')::uuid)) $$,
  'Training: the coach saves attendance for his scheduled session');
select lives_ok($$ select public.publish_assessment(md5('player-ayaan')::uuid, 'quick-feedback', 'Today’s Session', 'Finishing', 'Weak foot', 'Sharp finishing today.') $$,
  'Training: the coach publishes quick feedback');
select lives_ok($$ select public.assign_video(md5('video-passing-under-pressure')::uuid, array[md5('player-ayaan')::uuid], '{}', 'Watch before Thursday.') $$,
  'Session video: the coach assigns a video to a player');
select pg_temp.sign_out();
select pg_temp.sign_in('user-ayaan-parent');
select is((select status::text from public.attendance where session_id = md5('session-test')::uuid), 'present', 'Training: the parent sees the attendance mark');
select is((select count(*) from public.player_feed_v where item_key like 'assessment:%' or item_key like 'assignment:%' or item_key like 'session:%'), 5::bigint,
  'Training: the parent feed has the notified session, both feedback items, and both assigned videos');
select pg_temp.sign_out();

-- Coach salary: paying it twice for the same month is refused.
select pg_temp.sign_in('user-owner');
insert into public.expenses (academy_id, category, amount, period, paid_to, method, coach_id)
values (md5('academy-gcc')::uuid, 'Coach Salary', 16000, date_trunc('month', current_date), 'Coach Sandeep', 'Bank Transfer', md5('coach-sandeep')::uuid);
select throws_ok($$ insert into public.expenses (academy_id, category, amount, period, paid_to, method, coach_id)
  values (md5('academy-gcc')::uuid, 'Coach Salary', 16000, date_trunc('month', current_date), 'Coach Sandeep', 'Bank Transfer', md5('coach-sandeep')::uuid) $$,
  '23505', null, 'Coach salary: a salary cannot be paid twice for the same month');

select * from finish();
rollback;
