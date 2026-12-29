-- GCC Football Academy: audit log. Who changed money, fees, members, family data, attendance,
-- assessments, approvals, squads and coaches, and what changed. Readable by the office only.

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  table_name text not null,
  record_id text not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);
create index audit_log_at on public.audit_log (at desc);
create index audit_log_record on public.audit_log (table_name, record_id);

alter table public.audit_log enable row level security;
create policy audit_office_read on public.audit_log for select to authenticated using (private.is_office());
-- No insert, update or delete policy: rows are written only by the trigger below.

create function private.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := to_jsonb(coalesce(new, old));
  v_id text := coalesce(v_row->>'id', v_row->>'session_id' || ':' || coalesce(v_row->>'player_id', ''), v_row->>'player_id');
begin
  insert into public.audit_log (actor_id, table_name, record_id, action, before, after)
  values (auth.uid(), tg_table_name, v_id, lower(tg_op),
          case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['players', 'guardians', 'player_guardians', 'fees', 'payments', 'income', 'expenses',
                           'attendance', 'assessments', 'approvals', 'squads', 'coaches']
  loop
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$I for each row execute function private.write_audit()', t);
  end loop;
end;
$$;

-- The Admin Overview "Recent activity" list, read from the audit log.
create view public.admin_activity_v with (security_invoker = true) as
  select id, actor_id, table_name, record_id, action, at,
    case
      when table_name = 'payments' and action = 'insert' then 'Fee payment recorded'
      when table_name = 'players' and action = 'insert' then 'New member enrolled'
      when table_name = 'players' and action = 'update' then 'Member record updated'
      when table_name = 'approvals' and action = 'update' then 'Request ' || coalesce(after->>'state', 'reviewed')
      when table_name = 'expenses' and after->>'category' = 'Coach Salary' then 'Coach salary paid'
      when table_name = 'expenses' then 'Money out recorded'
      when table_name = 'income' then 'Money in recorded'
      when table_name = 'coaches' and action = 'insert' then 'Coach added'
      when table_name = 'squads' then 'Squad details updated'
      else initcap(replace(table_name, '_', ' ')) || ' ' || action || 'd'
    end as title
  from public.audit_log
  where table_name in ('payments', 'players', 'approvals', 'expenses', 'income', 'coaches', 'squads');
grant select on public.admin_activity_v to authenticated;
