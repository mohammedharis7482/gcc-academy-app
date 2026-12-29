-- Access tests from docs/PERMISSIONS.md §4. Run with: npx supabase test db
-- Each test signs in as a seed account (supabase/seed.sql) inside one transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- Act as a signed-in user, or as nobody.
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

-- 1. A parent never sees another child's records.
select pg_temp.sign_in('user-ayaan-parent');
select is((select count(*) from public.attendance where player_id = md5('player-u13-02')::uuid), 0::bigint,
  '1. Parent of Ayaan cannot read Farhan''s attendance');
select is((select count(*) from public.players), 1::bigint, '1b. Parent sees exactly one player: their own child');

-- 2. A parent sees their own child's fees only.
select is((select array_agg(distinct player_id) from public.fees), array[md5('player-ayaan')::uuid],
  '2. Parent of Ayaan reads Ayaan''s fees only');
select ok(exists (select 1 from public.player_feed_v where item_key like 'fee:%:pending'),
  '2b. Parent feed carries the pending fee reminder');

-- 3. A parent cannot record money.
select throws_ok($$ select public.record_payment(md5('fee-' || md5('player-ayaan')::uuid || '-0')::uuid, 'Cash', null) $$,
  'Only the academy office can record payments', '3. Parent cannot record a payment');
select pg_temp.sign_out();

-- 4–7. A coach sees training data for their own squads only, and no family or money data.
select pg_temp.sign_in('user-sandeep');
select is((select count(*) from public.attendance a join public.training_sessions s on s.id = a.session_id where s.squad_id = md5('squad-u15')::uuid), 0::bigint,
  '4. Coach Sandeep (U13) cannot read U15 attendance');
select is((select count(*) from public.attendance a join public.training_sessions s on s.id = a.session_id where s.squad_id = md5('squad-u13')::uuid), 20::bigint,
  '4b. Coach Sandeep reads his own U13 attendance');
select is((select count(*) from public.guardians), 0::bigint, '5. Coach cannot read guardian records');
select is((select count(*) from public.squad_emergency_contacts_v where squad_id <> md5('squad-u13')::uuid), 0::bigint,
  '5b. Coach emergency contacts cover only his own squad (decision D7)');
select throws_ok($$ select public.save_attendance(md5('session-u10-next')::uuid, '[]'::jsonb) $$,
  'This session is not available to you', '6. Coach cannot save attendance for a U10 session');
select is((select count(*) from public.expenses), 0::bigint, '7. Coach cannot read expenses');
select is((select count(*) from public.coaches), 1::bigint, '7b. Coach reads only his own full coach record (salary stays private)');
select pg_temp.sign_out();

-- 8–9. Staff notices reach coaches, never parents.
select pg_temp.sign_in('user-owner');
insert into public.announcements (academy_id, type, title, message, audience)
values (md5('academy-gcc')::uuid, 'General Notice', 'Staff meeting Friday', 'All coaches meet at the office at 4 PM.', 'coaches');
select pg_temp.sign_out();
select pg_temp.sign_in('user-sandeep');
select is((select count(*) from public.announcements where audience = 'coaches'), 1::bigint, '8. Coach reads a Coaches Only announcement');
select throws_ok($$ insert into public.announcements (academy_id, title, message, audience) values (md5('academy-gcc')::uuid, 'x', 'y', 'coaches') $$,
  '42501', null, '8b. Coach cannot address coaching staff');
select pg_temp.sign_out();
select pg_temp.sign_in('user-ayaan-parent');
select is((select count(*) from public.announcements where audience = 'coaches'), 0::bigint, '9. Parent cannot read a Coaches Only announcement');
select pg_temp.sign_out();

-- 10–11. Only the office decides approvals, and the change is applied with the decision.
select pg_temp.sign_in('user-sandeep');
select throws_ok($$ select public.decide_approval(md5('approval-concession-mazin')::uuid, 'approved') $$,
  'Only the academy office can decide requests', '11. Coach cannot decide an approval');
select pg_temp.sign_out();
select pg_temp.sign_in('user-owner');
select public.decide_approval(md5('approval-concession-mazin')::uuid, 'approved');
select is((select amount_due from public.fee_status_v where player_id = md5('player-u13-20')::uuid and period = date_trunc('month', current_date)), 960,
  '10. Approving the concession reduces Mazin''s due fee to 960 in the same transaction');

-- 13. A squad transfer moves access with the player.
select public.update_member(p.id, p.full_name, p.position, p.plan, p.enrolment_status, md5('squad-u15')::uuid, g.name, g.relationship, g.phone, g.email)
from public.players p join public.player_guardians pg on pg.player_id = p.id join public.guardians g on g.id = pg.guardian_id
where p.id = md5('player-ayaan')::uuid;
select pg_temp.sign_out();
select pg_temp.sign_in('user-sandeep');
select is((select count(*) from public.players where id = md5('player-ayaan')::uuid), 0::bigint, '13. After the transfer, Coach Sandeep no longer reads Ayaan');
select pg_temp.sign_out();
select pg_temp.sign_in('user-ramshad');
select is((select count(*) from public.players where id = md5('player-ayaan')::uuid), 1::bigint, '13b. After the transfer, Coach Ramshad reads Ayaan');

-- 14. A coach cannot change another coach's assessment.
update public.assessments set comment = 'Changed' where id = md5('assessment-ayaan-latest')::uuid;
select isnt((select comment from public.assessments where id = md5('assessment-ayaan-latest')::uuid), 'Changed',
  '14. Coach Ramshad cannot update Coach Sandeep''s assessment (he can read it, the update changes nothing)');
select pg_temp.sign_out();

-- 15. created_by is set by the database, whatever the app sends.
select pg_temp.sign_in('user-owner');
insert into public.expenses (academy_id, category, amount, period, paid_to, method, created_by)
values (md5('academy-gcc')::uuid, 'Office', 500, date_trunc('month', current_date), 'Test vendor', 'Cash', gen_random_uuid());
select is((select created_by from public.expenses where paid_to = 'Test vendor'), md5('user-owner')::uuid, '15. created_by is the signed-in user');
select pg_temp.sign_out();

-- 12. Signed-out callers read nothing.
set local role anon;
select throws_ok($$ select count(*) from public.players $$, '42501', null, '12. Signed-out callers cannot read players');
reset role;

select * from finish();
rollback;
