-- GCC Football Academy: writes that change several records together (docs/API_CONTRACT.md).
-- Each runs in one transaction with the caller's permissions (security invoker), so the access
-- rules decide who may call it; the explicit role checks give clear error messages.

-- Enrol a member: player, guardian, link, jersey number, and the first fee together.
create function public.enrol_member(
  p_full_name text, p_squad_id uuid, p_date_of_birth date, p_position public.player_position, p_plan text,
  p_enrolment_status public.enrolment_status, p_guardian_name text, p_relationship text, p_phone text, p_email text default null
) returns public.players
language plpgsql security invoker set search_path = '' as $$
declare
  v_squad public.squads;
  v_player public.players;
  v_guardian_id uuid;
  v_jersey int;
  v_seq int;
  v_period date := date_trunc('month', current_date)::date;
begin
  if not private.is_office() then raise exception 'Only the academy office can enrol members'; end if;
  if p_enrolment_status not in ('trial', 'active') then raise exception 'A new member starts as trial or active'; end if;
  select * into v_squad from public.squads where id = p_squad_id;
  if not found then raise exception 'Select a squad for this member'; end if;
  if (select count(*) from public.players where squad_id = v_squad.id and enrolment_status <> 'left') >= v_squad.capacity then
    raise exception '% has reached its capacity of % players', v_squad.name, v_squad.capacity;
  end if;
  select min(n) into v_jersey from generate_series(1, 99) n
   where not exists (select 1 from public.players where squad_id = v_squad.id and jersey_number = n and enrolment_status <> 'left');
  select coalesce(max(nullif(regexp_replace(player_code, '^GCC-[A-Z0-9]+-', ''), '')::int), 0) + 1 into v_seq
    from public.players where player_code ~ ('^GCC-' || v_squad.age_category || '-[0-9]+$');

  insert into public.players (academy_id, player_code, full_name, date_of_birth, position, jersey_number, squad_id, enrolment_status, plan)
  values (v_squad.academy_id, 'GCC-' || v_squad.age_category || '-' || lpad(v_seq::text, 3, '0'), trim(p_full_name), p_date_of_birth,
          p_position, v_jersey, v_squad.id, p_enrolment_status, p_plan)
  returning * into v_player;

  insert into public.guardians (academy_id, name, relationship, phone, email)
  values (v_squad.academy_id, trim(p_guardian_name), p_relationship, p_phone, p_email) returning id into v_guardian_id;
  insert into public.player_guardians (player_id, guardian_id, is_primary) values (v_player.id, v_guardian_id, true);

  -- Decision D4: billed on the 1st, due on the 15th. A member who joins after that gets seven
  -- days, so a first fee is never overdue on the day they enrol.
  insert into public.fees (player_id, squad_id, period, base_amount, due_date)
  values (v_player.id, v_squad.id, v_period, v_squad.monthly_fee, greatest(v_period + 14, current_date + 7));
  return v_player;
end;
$$;

-- Correct a member's details. Moving squad checks capacity and frees a jersey number.
create function public.update_member(
  p_player_id uuid, p_full_name text, p_position public.player_position, p_plan text, p_enrolment_status public.enrolment_status,
  p_squad_id uuid, p_guardian_name text, p_relationship text, p_phone text, p_email text default null
) returns public.players
language plpgsql security invoker set search_path = '' as $$
declare
  v_player public.players;
  v_squad public.squads;
  v_jersey int;
begin
  if not private.is_office() then raise exception 'Only the academy office can edit members'; end if;
  select * into v_player from public.players where id = p_player_id for update;
  if not found then raise exception 'This member is no longer available'; end if;
  select * into v_squad from public.squads where id = p_squad_id;
  if not found then raise exception 'Select a squad for this member'; end if;
  v_jersey := v_player.jersey_number;
  if v_squad.id <> v_player.squad_id then
    if (select count(*) from public.players where squad_id = v_squad.id and enrolment_status <> 'left') >= v_squad.capacity then
      raise exception '% has reached its capacity of % players', v_squad.name, v_squad.capacity;
    end if;
    if exists (select 1 from public.players where squad_id = v_squad.id and jersey_number = v_jersey and enrolment_status <> 'left') then
      select min(n) into v_jersey from generate_series(1, 99) n
       where not exists (select 1 from public.players where squad_id = v_squad.id and jersey_number = n and enrolment_status <> 'left');
    end if;
  end if;
  update public.players
     set full_name = trim(p_full_name), position = p_position, plan = p_plan, enrolment_status = p_enrolment_status,
         squad_id = v_squad.id, jersey_number = v_jersey
   where id = p_player_id
  returning * into v_player;
  update public.guardians g
     set name = trim(p_guardian_name), relationship = p_relationship, phone = p_phone, email = p_email
    from public.player_guardians pg
   where pg.guardian_id = g.id and pg.player_id = p_player_id and pg.is_primary;
  return v_player;
end;
$$;

-- Record a fee payment in full (decision D6) and issue the next receipt number.
create function public.record_payment(p_fee_id uuid, p_method public.payment_method, p_reference text default null)
returns public.payments
language plpgsql security invoker set search_path = '' as $$
declare
  v_fee public.fees;
  v_payment public.payments;
begin
  if not private.is_office() then raise exception 'Only the academy office can record payments'; end if;
  select * into v_fee from public.fees where id = p_fee_id for update;
  if not found then raise exception 'This fee record is no longer available'; end if;
  if exists (select 1 from public.payments where fee_id = p_fee_id) then raise exception 'This fee has already been collected'; end if;
  insert into public.payments (fee_id, amount, method, reference)
  values (p_fee_id, v_fee.base_amount - v_fee.concession_amount, p_method, nullif(trim(p_reference), ''))
  returning * into v_payment;
  return v_payment;
end;
$$;

-- Decide an approval and apply its change in the same transaction.
create function public.decide_approval(p_approval_id uuid, p_state public.approval_state)
returns public.approvals
language plpgsql security invoker set search_path = '' as $$
declare
  v_approval public.approvals;
  v_period date := date_trunc('month', current_date)::date;
begin
  if not private.is_office() then raise exception 'Only the academy office can decide requests'; end if;
  if p_state = 'pending' then raise exception 'Choose approve or decline'; end if;
  select * into v_approval from public.approvals where id = p_approval_id for update;
  if not found then raise exception 'This request is no longer available'; end if;
  if v_approval.state <> 'pending' then raise exception 'This request has already been reviewed'; end if;

  if p_state = 'approved' then
    case v_approval.kind
      when 'enrolment' then
        update public.players set enrolment_status = 'active' where id = v_approval.player_id;
      when 'squad-transfer' then
        perform public.update_member(p.id, p.full_name, p.position, p.plan, p.enrolment_status, v_approval.target_squad_id,
                                     g.name, g.relationship, g.phone, g.email)
          from public.players p
          join public.player_guardians pg on pg.player_id = p.id and pg.is_primary
          join public.guardians g on g.id = pg.guardian_id
         where p.id = v_approval.player_id;
      when 'fee-concession' then
        -- A concession reduces the current fee while it is still due; a collected fee is never changed.
        update public.fees f set concession_amount = least(coalesce(v_approval.amount, 0), f.base_amount)
         where f.player_id = v_approval.player_id and f.period = v_period
           and not exists (select 1 from public.payments pay where pay.fee_id = f.id);
      when 'coach-leave' then
        update public.coaches set availability = 'on-leave' where id = v_approval.coach_id;
    end case;
  end if;

  update public.approvals set state = p_state, decided_by = auth.uid(), decided_on = now()
   where id = p_approval_id returning * into v_approval;
  return v_approval;
end;
$$;

-- Save a session's attendance sheet: every entry and the submitted stamp together.
-- p_entries: [{"player_id": "...", "status": "present", "note": "..."}]
create function public.save_attendance(p_session_id uuid, p_entries jsonb)
returns public.training_sessions
language plpgsql security invoker set search_path = '' as $$
declare
  v_session public.training_sessions;
begin
  select * into v_session from public.training_sessions where id = p_session_id;
  if not found then raise exception 'This session is not available to you'; end if;
  if v_session.status = 'cancelled' then raise exception 'Attendance cannot be saved for a cancelled session'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_entries) e
    where not exists (select 1 from public.players p where p.id = (e->>'player_id')::uuid and p.squad_id = v_session.squad_id)
  ) then raise exception 'Every player must belong to this session''s squad'; end if;

  insert into public.attendance (session_id, player_id, status, note)
  select p_session_id, (e->>'player_id')::uuid, (e->>'status')::public.attendance_mark, nullif(left(e->>'note', 80), '')
  from jsonb_array_elements(p_entries) e
  on conflict (session_id, player_id) do update
    set status = excluded.status, note = excluded.note, marked_at = now(), marked_by = auth.uid();

  update public.training_sessions set attendance_submitted_at = now(), attendance_submitted_by = auth.uid()
   where id = p_session_id returning * into v_session;
  return v_session;
end;
$$;

-- Publish coach feedback or a full assessment with its ratings and recommended videos.
-- p_ratings: {"first-touch": 4, "passing": 5, ...}
create function public.publish_assessment(
  p_player_id uuid, p_mode public.assessment_mode, p_period_label text, p_strength text, p_improvement_area text, p_comment text,
  p_ratings jsonb default '{}', p_video_ids uuid[] default '{}', p_session_id uuid default null,
  p_goal_title text default null, p_goal_target text default null, p_goal_progress int default null, p_goal_due_label text default null
) returns public.assessments
language plpgsql security invoker set search_path = '' as $$
declare
  v_coach uuid := private.my_coach_id();
  v_player public.players;
  v_assessment public.assessments;
begin
  if v_coach is null then raise exception 'Only coaches can publish feedback'; end if;
  select * into v_player from public.players where id = p_player_id;
  if not found then raise exception 'Select a valid player'; end if;
  if p_mode = 'full-assessment' and (select count(*) from jsonb_object_keys(p_ratings)) <> 7 then
    raise exception 'Rate all seven skills before publishing';
  end if;
  if cardinality(p_video_ids) > 2 then raise exception 'Recommend no more than two Academy Sessions'; end if;

  insert into public.assessments (player_id, coach_id, squad_id, session_id, mode, period_label, strength, improvement_area, comment,
                                  goal_title, goal_target, goal_progress, goal_due_label)
  values (p_player_id, v_coach, v_player.squad_id, p_session_id, p_mode, p_period_label, trim(p_strength), trim(p_improvement_area), trim(p_comment),
          p_goal_title, p_goal_target, p_goal_progress, p_goal_due_label)
  returning * into v_assessment;

  if p_mode = 'full-assessment' then
    insert into public.assessment_ratings (assessment_id, skill, rating)
    select v_assessment.id, key::public.skill_key, value::int from jsonb_each_text(p_ratings);
  end if;
  insert into public.assessment_videos (assessment_id, video_id) select v_assessment.id, unnest(p_video_ids);
  return v_assessment;
end;
$$;

-- Assign an Academy Session to players and/or squads.
create function public.assign_video(p_video_id uuid, p_player_ids uuid[] default '{}', p_squad_ids uuid[] default '{}', p_message text default null, p_due_date date default null)
returns public.video_assignments
language plpgsql security invoker set search_path = '' as $$
declare
  v_assignment public.video_assignments;
begin
  if private.my_coach_id() is null then raise exception 'Only coaches can assign Academy Sessions'; end if;
  if cardinality(p_player_ids) + cardinality(p_squad_ids) = 0 then raise exception 'Choose who should watch this Session'; end if;
  if not exists (select 1 from public.videos where id = p_video_id and published_at is not null) then raise exception 'Select a valid Academy Session'; end if;
  insert into public.video_assignments (video_id, assigned_by, message, due_date)
  values (p_video_id, private.my_coach_id(), nullif(trim(p_message), ''), p_due_date) returning * into v_assignment;
  insert into public.video_assignment_targets (assignment_id, player_id) select v_assignment.id, unnest(p_player_ids);
  insert into public.video_assignment_targets (assignment_id, squad_id) select v_assignment.id, unnest(p_squad_ids);
  return v_assignment;
end;
$$;

grant execute on function
  public.enrol_member(text, uuid, date, public.player_position, text, public.enrolment_status, text, text, text, text),
  public.update_member(uuid, text, public.player_position, text, public.enrolment_status, uuid, text, text, text, text),
  public.record_payment(uuid, public.payment_method, text),
  public.decide_approval(uuid, public.approval_state),
  public.save_attendance(uuid, jsonb),
  public.publish_assessment(uuid, public.assessment_mode, text, text, text, text, jsonb, uuid[], uuid, text, text, int, text),
  public.assign_video(uuid, uuid[], uuid[], text, date)
to authenticated;
