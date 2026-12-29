-- GCC Football Academy: core schema.
-- Source of truth: docs/DATA_MODEL.md. Money is integer rupees; billing periods are the first day
-- of the month; derived values (fee status, totals, attendance %) live in views, never in columns.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('owner', 'admin', 'coach', 'parent');
create type public.age_category as enum ('U10', 'U13', 'U15');
create type public.enrolment_status as enum ('trial', 'active', 'paused', 'left');
create type public.player_position as enum ('Goalkeeper', 'Defender', 'Midfielder', 'Winger', 'Forward');
create type public.dominant_foot as enum ('Right', 'Left', 'Both', 'Not recorded');
create type public.squad_status as enum ('open', 'full', 'paused');
create type public.coach_engagement as enum ('Full-time', 'Part-time', 'Guest');
create type public.coach_availability as enum ('available', 'on-leave');
create type public.payment_method as enum ('Cash', 'Bank Transfer', 'UPI', 'Online');
create type public.income_category as enum ('Camp Fees', 'Tournament Fees', 'Sponsorship', 'Merchandise', 'Other');
create type public.expense_category as enum ('Coach Salary', 'Ground Rent', 'Equipment', 'Transportation', 'Tournament', 'Events', 'Marketing', 'Maintenance', 'Office', 'Other');
create type public.approval_kind as enum ('enrolment', 'squad-transfer', 'fee-concession', 'coach-leave');
create type public.approval_state as enum ('pending', 'approved', 'declined');
create type public.session_status as enum ('upcoming', 'completed', 'cancelled');
create type public.attendance_mark as enum ('present', 'absent', 'late', 'not-marked');
create type public.assessment_mode as enum ('quick-feedback', 'full-assessment');
create type public.skill_key as enum ('first-touch', 'passing', 'dribbling', 'shooting', 'fitness', 'teamwork', 'discipline');
create type public.video_category as enum ('Technical', 'Tactical', 'Fitness', 'Recovery', 'Nutrition', 'Coach Talks');
create type public.announcement_type as enum ('Match', 'Camp', 'Holiday', 'Schedule Change', 'Academy Event', 'General Notice', 'Payment Reminder');
create type public.announcement_audience as enum ('all-players', 'squads', 'coaches');
create type public.priority as enum ('normal', 'important', 'urgent');
create type public.video_progress_status as enum ('not-started', 'in-progress', 'completed');

-- ---------------------------------------------------------------------------
-- Shared trigger: maintains updated_at / updated_by from the signed-in user.
-- created_by defaults to auth.uid(), so the app never sends who made a change.
-- ---------------------------------------------------------------------------
create function public.touch_row() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'INSERT' then
    new.created_at := coalesce(new.created_at, now());
    new.created_by := coalesce(auth.uid(), new.created_by);
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- People and access
-- ---------------------------------------------------------------------------
create table public.academies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  short_name text not null,
  registration_id text,
  established_year int,
  address text,
  phone text,
  whatsapp text,
  email text,
  office_hours text,
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  academy_id uuid not null references public.academies (id),
  role public.app_role not null,
  display_name text not null,
  phone text,
  email text,
  staff_code text unique,
  language text not null default 'en' check (language in ('en', 'ml')),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid
);

create table public.grounds (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies (id),
  name text not null,
  unique (academy_id, name)
);

create table public.coaches (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies (id),
  profile_id uuid unique references public.profiles (id) on delete set null,
  name text not null,
  role_title text not null,
  engagement public.coach_engagement not null,
  availability public.coach_availability not null default 'available',
  phone text,
  email text,
  certification text,
  joined_on date not null default current_date,
  monthly_salary int not null check (monthly_salary >= 0),
  archived_at timestamptz,
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid
);

create table public.squads (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies (id),
  code text not null,
  name text not null,
  age_category public.age_category not null,
  batch text not null,
  training_days text[] not null default '{}',
  ground_id uuid references public.grounds (id),
  head_coach_id uuid references public.coaches (id),
  capacity int not null check (capacity > 0),
  monthly_fee int not null check (monthly_fee >= 0),
  status public.squad_status not null default 'open',
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (academy_id, code)
);

create table public.squad_coaches (
  squad_id uuid not null references public.squads (id) on delete cascade,
  coach_id uuid not null references public.coaches (id) on delete cascade,
  primary key (squad_id, coach_id)
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies (id),
  player_code text not null unique,
  full_name text not null,
  date_of_birth date,
  position public.player_position not null default 'Midfielder',
  dominant_foot public.dominant_foot not null default 'Not recorded',
  jersey_number int not null check (jersey_number between 1 and 99),
  squad_id uuid not null references public.squads (id),
  enrolment_status public.enrolment_status not null default 'active',
  enrolled_on date not null default current_date,
  plan text not null,
  photo_path text,
  photo_consent boolean not null default false,
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid,
  -- A photo is stored only with consent (decision D15).
  constraint photo_needs_consent check (photo_path is null or photo_consent)
);
-- Jersey numbers are unique among the members still in a squad.
create unique index players_jersey_per_squad on public.players (squad_id, jersey_number) where enrolment_status <> 'left';

create table public.guardians (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies (id),
  profile_id uuid unique references public.profiles (id) on delete set null,
  name text not null,
  relationship text not null,
  phone text not null,
  email text,
  emergency_phone text,
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid
);

create table public.player_guardians (
  player_id uuid not null references public.players (id) on delete cascade,
  guardian_id uuid not null references public.guardians (id) on delete cascade,
  is_primary boolean not null default true,
  primary key (player_id, guardian_id)
);

-- ---------------------------------------------------------------------------
-- Training
-- ---------------------------------------------------------------------------
create table public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid not null references public.squads (id),
  coach_id uuid not null references public.coaches (id),
  session_date date not null,
  start_time time not null,
  end_time time not null,
  ground_id uuid references public.grounds (id),
  focus_note text check (char_length(focus_note) <= 160),
  status public.session_status not null default 'upcoming',
  published_at timestamptz not null default now(),
  notified_at timestamptz,
  attendance_submitted_at timestamptz,
  attendance_submitted_by uuid references auth.users (id),
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid,
  constraint session_times check (end_time > start_time)
);
create index training_sessions_squad_date on public.training_sessions (squad_id, session_date);

create table public.attendance (
  session_id uuid not null references public.training_sessions (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  status public.attendance_mark not null,
  note text check (char_length(note) <= 80),
  marked_at timestamptz not null default now(),
  marked_by uuid default auth.uid(),
  primary key (session_id, player_id)
);
create index attendance_player on public.attendance (player_id);

create table public.training_plans (
  session_id uuid primary key references public.training_sessions (id) on delete cascade,
  focus_area_ids text[] not null default '{}' check (cardinality(focus_area_ids) <= 3),
  drills jsonb not null default '[]',
  objectives jsonb not null default '[]',
  video_ids uuid[] not null default '{}' check (cardinality(video_ids) <= 2),
  notes text not null default '' check (char_length(notes) <= 200),
  status text not null default 'upcoming' check (status in ('upcoming', 'in-progress', 'completed', 'cancelled')),
  completed_at timestamptz,
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid
);

-- ---------------------------------------------------------------------------
-- Learning
-- ---------------------------------------------------------------------------
create table public.videos (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies (id),
  slug text not null,
  title text not null,
  description text not null default '',
  category public.video_category not null,
  presenter_coach_id uuid references public.coaches (id),
  duration_seconds int not null check (duration_seconds > 0),
  storage_path text,
  thumbnail_path text,
  suitable_categories public.age_category[] not null default '{}',
  learning_objective text not null default '',
  practice_points text[] not null default '{}',
  coach_note text not null default '',
  is_recommended boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (academy_id, slug)
);

create table public.video_assignments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos (id),
  assigned_by uuid not null references public.coaches (id),
  message text check (char_length(message) <= 240),
  due_date date,
  created_at timestamptz not null default now(), created_by uuid default auth.uid()
);

create table public.video_assignment_targets (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.video_assignments (id) on delete cascade,
  player_id uuid references public.players (id) on delete cascade,
  squad_id uuid references public.squads (id) on delete cascade,
  -- Exactly one target per row.
  constraint one_target check ((player_id is null) <> (squad_id is null))
);
create index video_assignment_targets_assignment on public.video_assignment_targets (assignment_id);

create table public.video_progress (
  player_id uuid not null references public.players (id) on delete cascade,
  video_id uuid not null references public.videos (id) on delete cascade,
  watched_seconds int not null default 0 check (watched_seconds >= 0),
  status public.video_progress_status not null default 'not-started',
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (player_id, video_id)
);

-- ---------------------------------------------------------------------------
-- Assessments
-- ---------------------------------------------------------------------------
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  coach_id uuid not null references public.coaches (id),
  squad_id uuid not null references public.squads (id),
  session_id uuid references public.training_sessions (id) on delete set null,
  mode public.assessment_mode not null,
  period_label text not null,
  strength text not null,
  improvement_area text not null,
  comment text not null check (char_length(comment) between 1 and 240),
  goal_title text,
  goal_target text,
  goal_progress int check (goal_progress between 0 and 100),
  goal_due_label text,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid
);
create index assessments_player on public.assessments (player_id, published_at desc);

create table public.assessment_ratings (
  assessment_id uuid not null references public.assessments (id) on delete cascade,
  skill public.skill_key not null,
  rating int not null check (rating between 1 and 5),
  primary key (assessment_id, skill)
);

create table public.assessment_videos (
  assessment_id uuid not null references public.assessments (id) on delete cascade,
  video_id uuid not null references public.videos (id) on delete cascade,
  primary key (assessment_id, video_id)
);

-- ---------------------------------------------------------------------------
-- Money
-- ---------------------------------------------------------------------------
create table public.fees (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  squad_id uuid not null references public.squads (id),
  period date not null check (extract(day from period) = 1),
  base_amount int not null check (base_amount >= 0),
  concession_amount int not null default 0 check (concession_amount >= 0),
  due_date date not null,
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (player_id, period),
  constraint concession_within_fee check (concession_amount <= base_amount)
);

create sequence public.receipt_seq start 1001;

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  fee_id uuid not null references public.fees (id) on delete restrict,
  amount int not null check (amount > 0),
  method public.payment_method not null,
  reference text,
  receipt_number text not null unique default ('GCC-R-' || nextval('public.receipt_seq')),
  received_on date not null default current_date,
  gateway_payment_id text unique,
  recorded_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
-- Decision D6: a fee is paid in full, once.
create unique index payments_one_per_fee on public.payments (fee_id);

create table public.income (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies (id),
  category public.income_category not null,
  amount int not null check (amount > 0),
  received_on date not null default current_date,
  period date not null check (extract(day from period) = 1),
  received_from text not null,
  method public.payment_method not null,
  note text not null default '',
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies (id),
  category public.expense_category not null,
  amount int not null check (amount > 0),
  paid_on date not null default current_date,
  period date not null check (extract(day from period) = 1),
  paid_to text not null,
  method public.payment_method not null,
  note text not null default '',
  coach_id uuid references public.coaches (id),
  created_at timestamptz not null default now(), created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(), updated_by uuid,
  constraint salary_names_coach check ((category = 'Coach Salary') = (coach_id is not null))
);
-- A coach's salary is paid once per period.
create unique index expenses_one_salary_per_period on public.expenses (coach_id, period) where category = 'Coach Salary';

-- ---------------------------------------------------------------------------
-- Communication and approvals
-- ---------------------------------------------------------------------------
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies (id),
  author_id uuid not null default auth.uid() references public.profiles (id),
  type public.announcement_type not null default 'General Notice',
  priority public.priority not null default 'normal',
  title text not null check (char_length(title) between 1 and 70),
  message text not null check (char_length(message) between 1 and 1000),
  audience public.announcement_audience not null,
  published_at timestamptz not null default now()
);

create table public.announcement_squads (
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  squad_id uuid not null references public.squads (id) on delete cascade,
  primary key (announcement_id, squad_id)
);

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies (id),
  kind public.approval_kind not null,
  title text not null,
  summary text not null,
  player_id uuid references public.players (id) on delete cascade,
  coach_id uuid references public.coaches (id) on delete cascade,
  target_squad_id uuid references public.squads (id),
  amount int check (amount >= 0),
  requested_by uuid references public.profiles (id),
  requested_by_label text,
  requested_on date not null default current_date,
  state public.approval_state not null default 'pending',
  decided_by uuid references public.profiles (id),
  decided_on timestamptz,
  constraint decided_when_not_pending check ((state = 'pending') = (decided_on is null))
);

create table public.feed_reads (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  item_key text not null,
  read_at timestamptz not null default now(),
  primary key (profile_id, item_key)
);

create table public.notification_preferences (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  training_updates boolean not null default true,
  progress_feedback boolean not null default true,
  fee_reminders boolean not null default true,
  learning_recommendations boolean not null default true,
  academy_announcements boolean not null default true
);

create table public.device_tokens (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  expo_push_token text not null,
  platform text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now(),
  primary key (profile_id, expo_push_token)
);

-- ---------------------------------------------------------------------------
-- updated_at / updated_by maintenance
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['academies', 'profiles', 'coaches', 'squads', 'players', 'guardians', 'training_sessions',
                           'training_plans', 'videos', 'assessments', 'fees', 'income', 'expenses']
  loop
    execute format('create trigger touch_%1$s before insert or update on public.%1$I for each row execute function public.touch_row()', t);
  end loop;
end;
$$;
