-- GCC Football Academy: derived values. Totals and statuses are computed here, never stored twice.
-- Views run with the caller's permissions (security_invoker), so access rules still apply:
-- a parent's fee_status_v holds only their children's fees; money views are office-only.

-- Fee status: paid once a payment exists; otherwise overdue after the due date, else pending.
create view public.fee_status_v with (security_invoker = true) as
  select
    f.id as fee_id, f.player_id, p.player_code, p.full_name, f.squad_id, s.name as squad_name,
    f.period, f.base_amount, f.concession_amount, f.base_amount - f.concession_amount as amount_due,
    f.due_date,
    case when pay.id is not null then 'paid' when current_date > f.due_date then 'overdue' else 'pending' end as status,
    pay.received_on as paid_on, pay.method, pay.reference, pay.receipt_number
  from public.fees f
  join public.players p on p.id = f.player_id
  join public.squads s on s.id = f.squad_id
  left join public.payments pay on pay.fee_id = f.id;

create view public.collection_summary_v with (security_invoker = true) as
  select
    period,
    sum(amount_due) as billed,
    sum(amount_due) filter (where status = 'paid') as collected,
    coalesce(sum(amount_due) filter (where status = 'pending'), 0) as pending,
    coalesce(sum(amount_due) filter (where status = 'overdue'), 0) as overdue,
    case when sum(amount_due) > 0 then round(100.0 * coalesce(sum(amount_due) filter (where status = 'paid'), 0) / sum(amount_due)) else 0 end as collection_rate,
    count(*) filter (where status = 'paid') as paid_count,
    count(*) filter (where status = 'pending') as pending_count,
    count(*) filter (where status = 'overdue') as overdue_count
  from public.fee_status_v
  group by period;

-- Money In counts fees actually collected in their billing period, plus other income.
create view public.money_summary_v with (security_invoker = true) as
  with periods as (
    select period from public.fees union select period from public.income union select period from public.expenses
  ),
  fee_in as (select f.period, sum(pay.amount) as amount, count(*) as n from public.payments pay join public.fees f on f.id = pay.fee_id group by f.period),
  other_in as (select period, sum(amount) as amount, count(*) as n from public.income group by period),
  money_out as (select period, sum(amount) as amount, count(*) as n from public.expenses group by period)
  select
    pr.period,
    coalesce(fi.amount, 0) + coalesce(oi.amount, 0) as money_in,
    coalesce(fi.amount, 0) as fee_income,
    coalesce(oi.amount, 0) as other_income,
    coalesce(mo.amount, 0) as money_out,
    coalesce(fi.amount, 0) + coalesce(oi.amount, 0) - coalesce(mo.amount, 0) as net,
    coalesce(fi.n, 0) + coalesce(oi.n, 0) as income_count,
    coalesce(mo.n, 0) as expense_count
  from periods pr
  left join fee_in fi on fi.period = pr.period
  left join other_in oi on oi.period = pr.period
  left join money_out mo on mo.period = pr.period;

create view public.expense_breakdown_v with (security_invoker = true) as
  select
    period, category, sum(amount) as amount, count(*) as entries,
    round(100.0 * sum(amount) / sum(sum(amount)) over (partition by period)) as share
  from public.expenses
  group by period, category;

-- Attendance per player: present and late count as attended; unmarked rows are ignored.
create view public.player_attendance_v with (security_invoker = true) as
  select
    a.player_id,
    count(*) filter (where a.status = 'present') as present,
    count(*) filter (where a.status = 'absent') as absent,
    count(*) filter (where a.status = 'late') as late,
    count(*) filter (where a.status <> 'not-marked') as marked,
    case when count(*) filter (where a.status <> 'not-marked') > 0
      then round(100.0 * count(*) filter (where a.status in ('present', 'late')) / count(*) filter (where a.status <> 'not-marked'))
      else null end as percentage,
    max(s.session_date) filter (where a.status <> 'not-marked') as last_attended_on
  from public.attendance a
  join public.training_sessions s on s.id = a.session_id
  group by a.player_id;

-- Coach salaries for a period. A salary is paid when a Coach Salary expense exists for it.
-- The office sees every coach; a coach sees only their own row.
create function public.coach_salaries(p_period date)
returns table (coach_id uuid, coach_name text, role_title text, engagement public.coach_engagement, period date, amount int, status text, paid_on date, method public.payment_method, expense_id uuid)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, c.role_title, c.engagement, p_period,
         coalesce(e.amount, c.monthly_salary), case when e.id is null then 'pending' else 'paid' end,
         e.paid_on, e.method, e.id
  from public.coaches c
  left join public.expenses e on e.coach_id = c.id and e.period = p_period and e.category = 'Coach Salary'
  where c.academy_id = private.my_academy() and c.archived_at is null
    and (private.is_office() or c.id = private.my_coach_id())
$$;

-- Squad report for a period: members, capacity, real attendance, and collection.
create function public.squad_reports(p_period date)
returns table (squad_id uuid, squad_name text, member_count bigint, capacity int, average_attendance numeric, collection_rate numeric, outstanding_amount bigint)
language sql stable security definer set search_path = '' as $$
  select s.id, s.name,
         (select count(*) from public.players p where p.squad_id = s.id and p.enrolment_status <> 'left'),
         s.capacity,
         (select round(avg(v.percentage)) from public.player_attendance_v v join public.players p on p.id = v.player_id where p.squad_id = s.id and p.enrolment_status <> 'left'),
         (select case when sum(f.amount_due) > 0 then round(100.0 * coalesce(sum(f.amount_due) filter (where f.status = 'paid'), 0) / sum(f.amount_due)) else 0 end
            from public.fee_status_v f where f.squad_id = s.id and f.period = p_period),
         (select coalesce(sum(f.amount_due) filter (where f.status <> 'paid'), 0) from public.fee_status_v f where f.squad_id = s.id and f.period = p_period)
  from public.squads s
  where s.academy_id = private.my_academy() and private.is_office()
$$;

-- The Player Updates feed for the signed-in parent's children, built from the records.
-- item_key is stable, so read state in feed_reads survives every rebuild.
create view public.player_feed_v with (security_invoker = true) as
  -- Announcements to all players or to a child's squad
  select 'announcement:' || a.id as item_key, null::uuid as player_id, a.type::text as category, a.priority::text as priority,
         a.title, a.message as body, a.published_at, 'none' as action_type, null::uuid as target_id
  from public.announcements a
  where a.audience in ('all-players', 'squads')
  union all
  -- Published or cancelled sessions for a child's squad
  select 'session:' || s.id || ':' || coalesce(s.notified_at, s.published_at), p.id, 'Schedule Change',
         case when s.status = 'cancelled' then 'important' else 'normal' end,
         case when s.status = 'cancelled' then 'Training Schedule Cancelled' else 'Training Schedule Published' end,
         to_char(s.session_date, 'FMDay, FMDD FMMonth YYYY') || ' · ' || to_char(s.start_time, 'FMHH12:MI AM') || '–' || to_char(s.end_time, 'FMHH12:MI AM'),
         coalesce(s.notified_at, s.published_at), 'schedule', s.id
  from public.training_sessions s
  join public.players p on p.squad_id = s.squad_id
  where p.id = any (private.my_player_ids()) and (s.notified_at is not null or s.status = 'cancelled')
  union all
  -- Coach feedback and assessments about a child
  select 'assessment:' || x.id, x.player_id, 'General Notice', 'important',
         case when x.mode = 'full-assessment' then 'New Assessment Available' else 'New Coach Feedback' end,
         x.comment, x.published_at, case when x.mode = 'full-assessment' then 'progress' else 'feedback' end, x.id
  from public.assessments x
  where x.player_id = any (private.my_player_ids())
  union all
  -- Academy Sessions assigned to a child or their squad
  select 'assignment:' || va.id || ':' || coalesce(t.player_id, t.squad_id), p.id, 'General Notice', 'normal',
         'Academy Session Assigned', coalesce(va.message, v.title), va.created_at, 'session', v.id
  from public.video_assignments va
  join public.videos v on v.id = va.video_id
  join public.video_assignment_targets t on t.assignment_id = va.id
  join public.players p on p.id = t.player_id or p.squad_id = t.squad_id
  where p.id = any (private.my_player_ids())
  union all
  -- Fee due, overdue, or recorded
  select 'fee:' || f.fee_id || ':' || f.status, f.player_id,
         case when f.status = 'paid' then 'General Notice' else 'Payment Reminder' end,
         case when f.status = 'paid' then 'normal' else 'important' end,
         to_char(f.period, 'FMMonth') || case f.status when 'paid' then ' Payment Recorded' when 'overdue' then ' Academy Payment Overdue' else ' Academy Payment Pending' end,
         '₹' || f.amount_due || case when f.status = 'paid' then ' received' || coalesce(' (receipt ' || f.receipt_number || ')', '') else ' due by ' || to_char(f.due_date, 'FMDD FMMonth') end,
         case when f.status = 'paid' then f.paid_on::timestamptz else (f.period)::timestamptz end,
         'fee-details', f.fee_id
  from public.fee_status_v f
  where f.player_id = any (private.my_player_ids()) and f.period >= date_trunc('month', current_date - interval '1 month');

grant select on public.fee_status_v, public.collection_summary_v, public.money_summary_v, public.expense_breakdown_v,
  public.player_attendance_v, public.player_feed_v to authenticated;
grant execute on function public.coach_salaries(date), public.squad_reports(date) to authenticated;
