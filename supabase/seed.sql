-- GCC Football Academy: local development seed. The same demo academy the app shows: three
-- squads of twenty, six coaches, fees, money, approvals, sessions, attendance and feedback.
--
-- Dates are relative to the day the database is reset, so the demo stories stay true: the
-- current month is "July" in the app (Ayaan's fee pending, Farhan's paid this morning).
-- IDs are md5-derived from readable keys (md5('player-ayaan')::uuid) so tests can name them.
--
-- Demo sign-in (local only; real accounts are created by the office in production):
--   Owner  admin@gccacademy.in    / gcc-admin-2026
--   Coach  sandeep@gccacademy.in  / gcc-coach-2026   (U13 head coach)
--   Coach  ramshad@gccacademy.in  / gcc-coach-2026   (U15 head coach)
--   Parent +91 98460 31712, code 123456 (supabase/config.jsonc test_otp)  Ayaan's father

begin;

-- ---------------------------------------------------------------------------
-- Sign-in accounts
-- ---------------------------------------------------------------------------
create function pg_temp.add_user(p_key text, p_email text, p_phone text, p_password text) returns uuid
language plpgsql as $$
declare v_id uuid := md5(p_key)::uuid;
begin
  insert into auth.users (instance_id, id, aud, role, email, phone, encrypted_password, email_confirmed_at, phone_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change, phone_change, phone_change_token, email_change_token_current, reauthentication_token)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', p_email, p_phone,
          case when p_password is null then '' else extensions.crypt(p_password, extensions.gen_salt('bf')) end,
          case when p_email is null then null else now() end, case when p_phone is null then null else now() end,
          jsonb_build_object('provider', case when p_email is null then 'phone' else 'email' end, 'providers', jsonb_build_array(case when p_email is null then 'phone' else 'email' end)),
          '{}', now(), now(), '', '', '', '', '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, case when p_email is null then 'phone' else 'email' end,
          jsonb_build_object('sub', v_id::text, 'email', p_email, 'phone', p_phone, 'email_verified', true, 'phone_verified', true),
          now(), now(), now());
  return v_id;
end;
$$;

select pg_temp.add_user('user-owner', 'admin@gccacademy.in', null, 'gcc-admin-2026');
select pg_temp.add_user('user-sandeep', 'sandeep@gccacademy.in', null, 'gcc-coach-2026');
select pg_temp.add_user('user-ramshad', 'ramshad@gccacademy.in', null, 'gcc-coach-2026');
select pg_temp.add_user('user-ayaan-parent', null, '919846031712', null);

-- ---------------------------------------------------------------------------
-- Academy, profiles, grounds, coaches, squads
-- ---------------------------------------------------------------------------
insert into public.academies (id, name, short_name, registration_id, established_year, address, phone, whatsapp, email, office_hours)
values (md5('academy-gcc')::uuid, 'GCC Chalissery Football Academy', 'GCC Chalissery', 'GCC/KL/2021/0184', 2021,
        'Chalissery, Palakkad, Kerala 679536', '+91 95392 67730', '+91 95392 67730', 'info@gccacademy.in', 'By appointment — contact the academy first');

insert into public.profiles (id, academy_id, role, display_name, phone, email, staff_code) values
  (md5('user-owner')::uuid, md5('academy-gcc')::uuid, 'owner', 'Sreerag Ambadi', null, 'admin@gccacademy.in', 'GCC-ADMIN-001'),
  (md5('user-sandeep')::uuid, md5('academy-gcc')::uuid, 'coach', 'Coach Sandeep', null, 'sandeep@gccacademy.in', 'GCC-COACH-001'),
  (md5('user-ramshad')::uuid, md5('academy-gcc')::uuid, 'coach', 'Coach Ramshad', null, 'ramshad@gccacademy.in', 'GCC-COACH-003'),
  (md5('user-ayaan-parent')::uuid, md5('academy-gcc')::uuid, 'parent', 'Mohammed Shafi', '+91 98460 31712', null, null);

insert into public.notification_preferences (profile_id) select id from public.profiles;

insert into public.grounds (id, academy_id, name) values
  (md5('ground-main')::uuid, md5('academy-gcc')::uuid, 'GCC Football Ground'),
  (md5('ground-turf')::uuid, md5('academy-gcc')::uuid, 'Chalissery Turf Arena');

insert into public.coaches (id, academy_id, profile_id, name, role_title, engagement, availability, phone, email, certification, joined_on, monthly_salary) values
  (md5('coach-sandeep')::uuid, md5('academy-gcc')::uuid, md5('user-sandeep')::uuid, 'Sandeep', 'Technical Coach', 'Full-time', 'available', '+91 98450 11210', 'sandeep@gccacademy.in', 'AIFF D Licence', '2022-01-12', 16000),
  (md5('coach-junaid')::uuid, md5('academy-gcc')::uuid, null, 'Junaid', 'Foundation Coach', 'Full-time', 'available', '+91 97450 22344', 'junaid@gccacademy.in', 'AIFF D Licence', '2022-06-03', 14000),
  (md5('coach-ramshad')::uuid, md5('academy-gcc')::uuid, md5('user-ramshad')::uuid, 'Ramshad', 'Performance Coach', 'Full-time', 'available', '+91 95450 33421', 'ramshad@gccacademy.in', 'AIFF C Licence', '2021-08-20', 15000),
  (md5('coach-ashil')::uuid, md5('academy-gcc')::uuid, null, 'Ashil', 'Assistant Coach', 'Part-time', 'available', '+91 99450 44107', 'ashil@gccacademy.in', 'Grassroots Leader', '2024-02-14', 7000),
  (md5('coach-niyas')::uuid, md5('academy-gcc')::uuid, null, 'Niyas', 'Fitness Coach', 'Part-time', 'available', '+91 94450 55638', 'niyas@gccacademy.in', 'Strength & Conditioning Level 1', '2025-03-03', 7000),
  (md5('coach-nithin')::uuid, md5('academy-gcc')::uuid, null, 'Nithin', 'Goalkeeping Coach', 'Guest', 'available', '+91 90450 66963', 'nithin@gccacademy.in', 'Goalkeeping Level 1', '2025-09-09', 4000);

insert into public.squads (id, academy_id, code, name, age_category, batch, training_days, ground_id, head_coach_id, capacity, monthly_fee) values
  (md5('squad-u10')::uuid, md5('academy-gcc')::uuid, 'u10', 'U10 Foundation Squad', 'U10', 'Morning Batch', '{Wednesday,Friday,Sunday}', md5('ground-main')::uuid, md5('coach-junaid')::uuid, 24, 1000),
  (md5('squad-u13')::uuid, md5('academy-gcc')::uuid, 'u13', 'U13 Development Squad', 'U13', 'Evening Batch', '{Tuesday,Thursday,Saturday}', md5('ground-main')::uuid, md5('coach-sandeep')::uuid, 24, 1200),
  (md5('squad-u15')::uuid, md5('academy-gcc')::uuid, 'u15', 'U15 Performance Squad', 'U15', 'Evening Batch', '{Monday,Wednesday,Saturday}', md5('ground-main')::uuid, md5('coach-ramshad')::uuid, 24, 1400);

insert into public.squad_coaches (squad_id, coach_id) values
  (md5('squad-u10')::uuid, md5('coach-niyas')::uuid),
  (md5('squad-u13')::uuid, md5('coach-junaid')::uuid), (md5('squad-u13')::uuid, md5('coach-ashil')::uuid), (md5('squad-u13')::uuid, md5('coach-nithin')::uuid),
  (md5('squad-u15')::uuid, md5('coach-niyas')::uuid), (md5('squad-u15')::uuid, md5('coach-nithin')::uuid);

-- ---------------------------------------------------------------------------
-- Players and guardians (the same names as the app)
-- ---------------------------------------------------------------------------
with roster(category, names) as (values
  ('U10', array['Nihal K.', 'Mohammed Rishan', 'Vishnu Prasad', 'Favas P.', 'Dev Anand', 'Rohan Joseph', 'Adwaith Krishna', 'Hisham N.', 'Joel Mathew', 'Sidharth Menon', 'Aravind R.', 'Akhil Dev', 'Jishnu P.', 'Amal Raj', 'Neeraj Vinod', 'Shawn Thomas', 'Mishal Kareem', 'Hari Govind', 'Noel James', 'Aarav B.']),
  ('U13', array['Ayaan Mohammed', 'Farhan Ali', 'Rizwan P.', 'Adil Rahman', 'Zayan Ashraf', 'Arjun Raj', 'Salman Faris', 'Nived Krishnan', 'Rayyan Latheef', 'Ajmal Shafi', 'Abhinav S.', 'Irfan Niyas', 'Shamil Basheer', 'Yaseen Mohammed', 'Hanan Shafi', 'Aaron Mathew', 'Gokul Das', 'Fahad N.', 'Sameer P.', 'Mazin A.']),
  ('U15', array['Riyas K.', 'Vivek Prasad', 'Ashwin Raj', 'Mohammed Zidan', 'Jeron Paul', 'Adarsh Menon', 'Fasil Rahman', 'Kiran Dev', 'Shane Joseph', 'Suhail P.', 'Anand Krishna', 'Navas Ali', 'Akhil Raj', 'Christy Thomas', 'Nabeel Shafi', 'Rohit Vinod', 'Junaid K.', 'Amaljith S.', 'Ishan Mohammed', 'Kevin Mathew'])
), expanded as (
  select category, name, (i - 1)::int as idx,
         case when category = 'U13' and i = 1 then 'player-ayaan' else 'player-' || lower(category) || '-' || lpad(i::text, 2, '0') end as key
  from roster, unnest(names) with ordinality as n(name, i)
)
insert into public.players (id, academy_id, player_code, full_name, date_of_birth, position, dominant_foot, jersey_number, squad_id, enrolment_status, enrolled_on, plan)
select md5(key)::uuid, md5('academy-gcc')::uuid,
       case when key = 'player-ayaan' then 'GCC-U13-024' else 'GCC-' || category || '-' || lpad((idx + 1)::text, 3, '0') end,
       name,
       make_date(case category when 'U10' then 2016 when 'U13' then 2013 else 2011 end, (array[1, 3, 5, 8, 11])[idx % 5 + 1], 4 + idx % 23),
       case when key = 'player-ayaan' then 'Midfielder' else (array['Goalkeeper', 'Defender', 'Midfielder', 'Winger', 'Forward'])[idx % 5 + 1] end::public.player_position,
       (array['Right', 'Right', 'Left', 'Right', 'Both'])[idx % 5 + 1]::public.dominant_foot,
       -- Ayaan wears 10; the rest of U13 skips it, as in the app.
       case when key = 'player-ayaan' then 10 when category = 'U13' and idx + 1 >= 10 then idx + 2 else idx + 1 end,
       md5('squad-' || lower(category))::uuid,
       case when key = 'player-u10-19' then 'trial' when key = 'player-u15-12' then 'paused' else 'active' end::public.enrolment_status,
       case when key = 'player-ayaan' then date '2024-06-10' else make_date(2022 + idx % 4, (array[1, 6, 9])[idx % 3 + 1], 5 + idx % 20) end,
       (array['Annual Development', 'Quarterly Development', 'Monthly Foundation'])[idx % 3 + 1]
from expanded;

insert into public.guardians (id, academy_id, profile_id, name, relationship, phone, email, emergency_phone)
select md5('guardian-' || p.id)::uuid, p.academy_id,
       case when p.id = md5('player-ayaan')::uuid then md5('user-ayaan-parent')::uuid end,
       case when p.id = md5('player-ayaan')::uuid then 'Mohammed Shafi'
            else (array['Suresh', 'Ranjith', 'Fathima', 'Anil', 'Shiny', 'Basheer', 'Latha', 'Noushad', 'Geetha', 'Mohammed'])[row_number() over (order by p.player_code) % 10 + 1] || ' ' || split_part(p.full_name, ' ', -1) end,
       case when p.id = md5('player-ayaan')::uuid then 'Father' else (array['Father', 'Mother', 'Father', 'Guardian', 'Mother'])[row_number() over (order by p.player_code) % 5 + 1] end,
       case when p.id = md5('player-ayaan')::uuid then '+91 98460 31712' else '+91 9' || lpad((400000000 + row_number() over (order by p.player_code) * 137791)::text, 9, '0') end,
       lower(p.player_code) || '@guardian.gccacademy.in',
       case when p.id = md5('player-ayaan')::uuid then '+91 97460 31745' end
from public.players p;

insert into public.player_guardians (player_id, guardian_id, is_primary)
select id, md5('guardian-' || id)::uuid, true from public.players;

-- ---------------------------------------------------------------------------
-- Fees: the current month and the two before it. Earlier months are paid.
-- This month (the app's "July"): Farhan paid this morning, Ayaan, Mazin and five others pending,
-- five overdue, everyone else paid. The current due date is set around the reset day, not the
-- 15th, so these stories hold whenever the database is rebuilt.
-- ---------------------------------------------------------------------------
create temp table demo_fee_story (player_key text primary key, story text not null);
insert into demo_fee_story values
  ('player-ayaan', 'pending'), ('player-u13-20', 'pending'), ('player-u10-04', 'pending'), ('player-u10-15', 'pending'),
  ('player-u13-06', 'pending'), ('player-u15-08', 'pending'), ('player-u15-17', 'pending'),
  ('player-u10-03', 'overdue'), ('player-u10-11', 'overdue'), ('player-u13-07', 'overdue'), ('player-u15-05', 'overdue'), ('player-u15-14', 'overdue');

insert into public.fees (id, player_id, squad_id, period, base_amount, due_date)
select md5('fee-' || p.id || '-' || m)::uuid, p.id, p.squad_id, (date_trunc('month', current_date) - make_interval(months => m))::date,
       s.monthly_fee,
       case when m > 0 then (date_trunc('month', current_date) - make_interval(months => m))::date + 14
            when st.story = 'overdue' then current_date - 5
            else current_date + 2 end
from public.players p
join public.squads s on s.id = p.squad_id
left join demo_fee_story st on md5(st.player_key)::uuid = p.id,
generate_series(0, 2) m
where p.enrolment_status <> 'left';

with ranked as (
  select f.id, f.player_id, f.period, f.base_amount, row_number() over (order by f.player_id) as n,
         f.period = date_trunc('month', current_date)::date as is_current,
         exists (select 1 from demo_fee_story st where md5(st.player_key)::uuid = f.player_id) as unpaid_story
  from public.fees f
)
insert into public.payments (fee_id, amount, method, reference, received_on)
select id, base_amount,
       (array['Cash', 'UPI', 'Bank Transfer'])[n % 3 + 1]::public.payment_method,
       case when player_id = md5('player-u13-02')::uuid and is_current then 'GCCP-7102' else 'GCCP-' || (5000 + n) end,
       case when player_id = md5('player-u13-02')::uuid and is_current then current_date else period + (n % 6)::int + 4 end
from ranked
where not is_current or not unpaid_story;

-- ---------------------------------------------------------------------------
-- Money in and out. Salaries are paid for earlier months; this month's are pending.
-- ---------------------------------------------------------------------------
insert into public.expenses (academy_id, category, amount, paid_on, period, paid_to, method, note, coach_id)
select md5('academy-gcc')::uuid, 'Coach Salary', c.monthly_salary,
       (date_trunc('month', current_date) - make_interval(months => m - 1))::date - 1,
       (date_trunc('month', current_date) - make_interval(months => m))::date,
       'Coach ' || c.name, 'Bank Transfer', to_char(date_trunc('month', current_date) - make_interval(months => m), 'FMMonth YYYY') || ' salary', c.id
from public.coaches c, generate_series(1, 2) m;

insert into public.expenses (academy_id, category, amount, paid_on, period, paid_to, method, note)
select md5('academy-gcc')::uuid, e.category::public.expense_category, e.amount,
       (date_trunc('month', current_date) - make_interval(months => e.m))::date + e.day - 1,
       (date_trunc('month', current_date) - make_interval(months => e.m))::date, e.paid_to, e.method::public.payment_method, e.note
from (values
  (0, 2, 'Ground Rent', 18000, 'GCC Football Ground', 'Bank Transfer', 'Ground rent'),
  (0, 4, 'Equipment', 6400, 'Kerala Sports Depot', 'UPI', 'Match balls and training bibs'),
  (0, 3, 'Office', 1800, 'Chalissery Stationers', 'Cash', 'Registration forms and printing'),
  (0, 6, 'Maintenance', 3200, 'Turf Care Services', 'Cash', 'Pitch line marking and net repair'),
  (0, 8, 'Transportation', 2600, 'Safar Travels', 'Cash', 'U15 away friendly travel'),
  (1, 2, 'Ground Rent', 18000, 'GCC Football Ground', 'Bank Transfer', 'Ground rent'),
  (1, 9, 'Equipment', 4200, 'Kerala Sports Depot', 'UPI', 'Goalkeeper gloves and cones'),
  (1, 14, 'Tournament', 7500, 'District Football Association', 'Bank Transfer', 'U15 district league entry'),
  (1, 18, 'Marketing', 2400, 'Palakkad Print House', 'UPI', 'Trial camp posters'),
  (2, 2, 'Ground Rent', 18000, 'GCC Football Ground', 'Bank Transfer', 'Ground rent'),
  (2, 17, 'Events', 5600, 'Chalissery Community Hall', 'Cash', 'Parents open day')
) as e(m, day, category, amount, paid_to, method, note);

insert into public.income (academy_id, category, amount, received_on, period, received_from, method, note)
select md5('academy-gcc')::uuid, i.category::public.income_category, i.amount,
       (date_trunc('month', current_date) - make_interval(months => i.m))::date + i.day - 1,
       (date_trunc('month', current_date) - make_interval(months => i.m))::date, i.received_from, i.method::public.payment_method, i.note
from (values
  (0, 1, 'Sponsorship', 18000, 'Chalissery Sports Hub', 'Bank Transfer', 'Quarterly kit sponsorship'),
  (0, 5, 'Camp Fees', 12000, 'Summer camp batch 2', 'UPI', '8 camp participants'),
  (0, 7, 'Tournament Fees', 6000, 'Monsoon Cup entries', 'Cash', 'U13 and U15 squad entries'),
  (0, 9, 'Merchandise', 4500, 'Academy jersey sales', 'Cash', '15 training jerseys'),
  (1, 6, 'Camp Fees', 18000, 'Summer camp batch 1', 'UPI', '12 camp participants'),
  (1, 1, 'Sponsorship', 15000, 'Chalissery Sports Hub', 'Bank Transfer', 'Ground board sponsorship'),
  (2, 2, 'Sponsorship', 15000, 'Chalissery Sports Hub', 'Bank Transfer', 'Ground board sponsorship')
) as i(m, day, category, amount, received_from, method, note);

-- ---------------------------------------------------------------------------
-- Approvals awaiting the office
-- ---------------------------------------------------------------------------
insert into public.approvals (id, academy_id, kind, title, summary, player_id, coach_id, target_squad_id, amount, requested_by, requested_by_label, requested_on) values
  (md5('approval-enrolment-noel')::uuid, md5('academy-gcc')::uuid, 'enrolment', 'Confirm U10 enrolment', 'Noel James has completed the two-week trial and requests a full Foundation membership.', md5('player-u10-19')::uuid, null, null, 1000, null, 'Coach Junaid', current_date - 1),
  (md5('approval-transfer-gokul')::uuid, md5('academy-gcc')::uuid, 'squad-transfer', 'Squad transfer to U15', 'Gokul Das is above the U13 age band next month and should move to the Performance Squad.', md5('player-u13-17')::uuid, null, md5('squad-u15')::uuid, null, md5('user-sandeep')::uuid, 'Coach Sandeep', current_date - 2),
  (md5('approval-concession-mazin')::uuid, md5('academy-gcc')::uuid, 'fee-concession', 'Sibling fee concession', 'A 20% sibling concession has been requested for this billing cycle.', md5('player-u13-20')::uuid, null, null, 240, null, 'Front desk', current_date - 3),
  (md5('approval-leave-nithin')::uuid, md5('academy-gcc')::uuid, 'coach-leave', 'Coach leave request', 'Nithin has requested a week of leave; goalkeeping cover is required for U13 and U15.', null, md5('coach-nithin')::uuid, null, null, null, 'Coach Nithin', current_date - 4);

-- ---------------------------------------------------------------------------
-- Academy Session library
-- ---------------------------------------------------------------------------
insert into public.videos (id, academy_id, slug, title, description, category, presenter_coach_id, duration_seconds, suitable_categories, learning_objective, is_recommended, published_at)
select md5('video-' || v.slug)::uuid, md5('academy-gcc')::uuid, v.slug, v.title, v.title || ' for academy players.', v.category::public.video_category,
       md5('coach-' || v.coach)::uuid, v.minutes * 60, v.categories::public.age_category[], 'Practise ' || lower(v.title) || ' with good technique.',
       v.slug in ('weak-foot-passing-drill', 'ball-control-basics'), now() - interval '30 days'
from (values
  ('ball-control-basics', 'Ball Control Basics', 'Technical', 'ramshad', 8, '{U10,U13}'),
  ('weak-foot-passing-drill', 'Weak-foot Passing Drill', 'Technical', 'sandeep', 6, '{U13,U15}'),
  ('passing-under-pressure', 'Passing Under Pressure', 'Tactical', 'sandeep', 9, '{U13,U15}'),
  ('dynamic-warm-up-routine', 'Dynamic Warm-up Routine', 'Fitness', 'niyas', 7, '{U10,U13,U15}'),
  ('recovery-after-training', 'Recovery After Training', 'Recovery', 'niyas', 5, '{U13,U15}'),
  ('understanding-player-positioning', 'Understanding Player Positioning', 'Tactical', 'sandeep', 11, '{U13,U15}'),
  ('nutrition-before-training', 'Nutrition Before Training', 'Nutrition', 'niyas', 6, '{U10,U13,U15}'),
  ('discipline-and-teamwork', 'Coach Talk: Discipline and Teamwork', 'Coach Talks', 'sandeep', 8, '{U10,U13,U15}')
) as v(slug, title, category, coach, minutes, categories);

-- ---------------------------------------------------------------------------
-- Training sessions, attendance, plans
-- ---------------------------------------------------------------------------
insert into public.training_sessions (id, squad_id, coach_id, session_date, start_time, end_time, ground_id, focus_note, status, published_at, attendance_submitted_at)
select md5(s.key)::uuid, md5('squad-' || s.squad)::uuid, md5('coach-' || s.coach)::uuid, current_date + s.day_offset, s.start_time::time, s.end_time::time,
       md5('ground-main')::uuid, s.focus, s.status::public.session_status, now() - interval '1 day',
       case when s.day_offset < 0 then now() + make_interval(days => s.day_offset) end
from (values
  ('session-u13-today', 'u13', 'sandeep', 0, '16:30', '18:00', 'First touch and passing focus.', 'upcoming'),
  ('session-u13-recent', 'u13', 'sandeep', -4, '17:00', '18:30', 'Receiving under pressure.', 'completed'),
  ('session-u10-recent', 'u10', 'junaid', -3, '08:00', '09:15', 'First touch and movement.', 'completed'),
  ('session-u15-recent', 'u15', 'ramshad', -3, '18:30', '20:00', 'Compact defending.', 'completed'),
  ('session-u10-next', 'u10', 'junaid', 1, '08:00', '09:15', 'Ball mastery and coordination.', 'upcoming'),
  ('session-u15-next', 'u15', 'ramshad', 2, '18:30', '20:00', 'Pressing and transition.', 'upcoming')
) as s(key, squad, coach, day_offset, start_time, end_time, focus, status);

-- Seventeen present, two absent and one late in each recent session.
insert into public.attendance (session_id, player_id, status, marked_at)
select s.id, p.id,
       (array['present', 'present', 'present', 'present', 'present', 'present', 'present', 'present', 'present', 'present',
              'present', 'present', 'present', 'present', 'present', 'present', 'present', 'absent', 'absent', 'late'])[(row_number() over (partition by s.id order by p.jersey_number) - 1) % 20 + 1]::public.attendance_mark,
       s.attendance_submitted_at
from public.training_sessions s join public.players p on p.squad_id = s.squad_id
where s.attendance_submitted_at is not null and p.enrolment_status <> 'left';

insert into public.training_plans (session_id, focus_area_ids, drills, objectives, video_ids, status)
values (md5('session-u13-today')::uuid, '{passing,first-touch,weak-foot}',
        '[{"id":"warm-up","name":"Warm-up","minutes":10,"description":"Dynamic mobility and ball activation","completed":false},
          {"id":"first-touch","name":"First Touch","minutes":15,"description":"Receiving and controlling under pressure","completed":false},
          {"id":"passing","name":"Passing","minutes":20,"description":"Short passing and weak-foot combinations","completed":false},
          {"id":"small-sided-game","name":"Small-sided Game","minutes":30,"description":"Decision making and communication","completed":false},
          {"id":"cool-down","name":"Cool Down","minutes":10,"description":"Light recovery and stretching","completed":false}]',
        '[{"id":"passing-accuracy","label":"Improve passing accuracy","completed":false},{"id":"weak-foot","label":"Improve weak foot","completed":false}]',
        array[md5('video-weak-foot-passing-drill')::uuid, md5('video-passing-under-pressure')::uuid], 'upcoming');

-- ---------------------------------------------------------------------------
-- Feedback, assignments, announcements
-- ---------------------------------------------------------------------------
insert into public.assessments (id, player_id, coach_id, squad_id, session_id, mode, period_label, strength, improvement_area, comment, goal_title, goal_target, goal_progress, goal_due_label, published_at) values
  (md5('assessment-ayaan-latest')::uuid, md5('player-ayaan')::uuid, md5('coach-sandeep')::uuid, md5('squad-u13')::uuid, md5('session-u13-recent')::uuid,
   'full-assessment', 'Monthly Review', 'First touch', 'Weak-foot passing',
   'Good improvement in first touch and passing. Continue practising with your weaker foot.', 'Weak-foot Passing', '100 weak-foot passes', 64, 'Before the next review', now() - interval '4 days'),
  (md5('assessment-farhan-quick')::uuid, md5('player-u13-02')::uuid, md5('coach-sandeep')::uuid, md5('squad-u13')::uuid, md5('session-u13-recent')::uuid,
   'quick-feedback', 'Today’s Session', 'Work rate', 'Scanning before receiving', 'Good energy today. Look over your shoulder before the ball arrives.', null, null, null, null, now() - interval '4 days');

insert into public.assessment_ratings (assessment_id, skill, rating) values
  (md5('assessment-ayaan-latest')::uuid, 'first-touch', 4), (md5('assessment-ayaan-latest')::uuid, 'passing', 4),
  (md5('assessment-ayaan-latest')::uuid, 'dribbling', 4), (md5('assessment-ayaan-latest')::uuid, 'shooting', 3),
  (md5('assessment-ayaan-latest')::uuid, 'fitness', 4), (md5('assessment-ayaan-latest')::uuid, 'teamwork', 5),
  (md5('assessment-ayaan-latest')::uuid, 'discipline', 5);
insert into public.assessment_videos (assessment_id, video_id) values (md5('assessment-ayaan-latest')::uuid, md5('video-weak-foot-passing-drill')::uuid);

insert into public.video_assignments (id, video_id, assigned_by, message, due_date, created_at)
values (md5('assignment-u13-weak-foot')::uuid, md5('video-weak-foot-passing-drill')::uuid, md5('coach-sandeep')::uuid,
        'Complete this Academy Session before the next technical review.', current_date + 7, now() - interval '1 day');
insert into public.video_assignment_targets (assignment_id, squad_id) values (md5('assignment-u13-weak-foot')::uuid, md5('squad-u13')::uuid);

insert into public.announcements (id, academy_id, author_id, type, priority, title, message, audience, published_at) values
  (md5('announcement-maintenance')::uuid, md5('academy-gcc')::uuid, md5('user-owner')::uuid, 'General Notice', 'normal',
   'Ground maintenance this weekend', 'The GCC Football Ground is closed on Sunday morning for maintenance. U10 training moves to Chalissery Turf Arena.', 'all-players', now() - interval '1 day');

commit;
