create table if not exists public.pods (
  id text primary key,
  name text not null unique
);

create table if not exists public.employees (
  id text primary key,
  pod_id text not null references public.pods(id) on delete restrict,
  full_name text not null,
  role text not null check (role in ('agent', 'floater', 'lead')),
  preferred_off smallint not null check (preferred_off between 1 and 7),
  max_consecutive_days smallint not null default 6 check (max_consecutive_days between 1 and 7),
  active boolean not null default true
);

create table if not exists public.brands (
  id text primary key,
  pod_id text not null references public.pods(id) on delete restrict,
  name text not null unique,
  active boolean not null default true
);

create table if not exists public.processes (
  id text primary key,
  name text not null unique
);

create table if not exists public.brand_processes (
  id text primary key,
  brand_id text not null references public.brands(id) on delete cascade,
  process_id text not null references public.processes(id) on delete restrict,
  calendar_type text not null check (calendar_type in ('ALL_365', 'HOLIDAYS_OFF', 'SUNDAY_HOLIDAYS_OFF')),
  min_staff smallint not null default 1 check (min_staff > 0),
  weekday_overrides jsonb not null default '{}'::jsonb,
  unique (brand_id, process_id)
);

create table if not exists public.assignments (
  id text primary key,
  brand_process_id text not null references public.brand_processes(id) on delete cascade,
  employee_id text not null references public.employees(id) on delete restrict,
  assignment_type text not null check (assignment_type in ('primary', 'backup')),
  load numeric(3, 2) not null check (load between 0 and 1),
  unique (brand_process_id, employee_id, assignment_type)
);

create table if not exists public.holidays (
  id text primary key,
  holiday_date date not null unique,
  name text not null
);

create table if not exists public.leaves (
  id text primary key,
  employee_id text not null references public.employees(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  leave_type text not null check (leave_type in ('leave', 'comp_off')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text,
  check (end_date >= start_date)
);

create table if not exists public.rosters (
  id text primary key,
  month date not null check (extract(day from month) = 1),
  status text not null default 'draft' check (status in ('draft', 'published')),
  version integer not null check (version > 0),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique (month, version)
);

create table if not exists public.roster_days (
  id text primary key,
  roster_id text not null references public.rosters(id) on delete cascade,
  employee_id text not null references public.employees(id) on delete restrict,
  work_date date not null,
  status text not null check (status in ('work', 'weekly_off', 'leave', 'comp_off', 'holiday')),
  locked boolean not null default false,
  unique (roster_id, employee_id, work_date)
);

create table if not exists public.coverage (
  id text primary key,
  roster_id text not null references public.rosters(id) on delete cascade,
  brand_process_id text not null references public.brand_processes(id) on delete cascade,
  work_date date not null,
  employee_id text references public.employees(id) on delete restrict,
  coverage_type text not null check (coverage_type in ('primary', 'teammate', 'floater', 'lead', 'gap')),
  locked boolean not null default false,
  check ((coverage_type = 'gap' and employee_id is null) or (coverage_type <> 'gap' and employee_id is not null))
);

create index if not exists coverage_roster_date_idx on public.coverage (roster_id, work_date);
create index if not exists coverage_process_date_idx on public.coverage (brand_process_id, work_date);
create index if not exists leaves_employee_dates_idx on public.leaves (employee_id, start_date, end_date);

create table if not exists public.change_log (
  id bigint generated always as identity primary key,
  roster_id text references public.rosters(id) on delete set null,
  changed_at timestamptz not null default now(),
  actor text not null,
  entity text not null,
  entity_id text not null,
  action text not null,
  before_value jsonb,
  after_value jsonb
);

alter table public.pods enable row level security;
alter table public.employees enable row level security;
alter table public.brands enable row level security;
alter table public.processes enable row level security;
alter table public.brand_processes enable row level security;
alter table public.assignments enable row level security;
alter table public.holidays enable row level security;
alter table public.leaves enable row level security;
alter table public.rosters enable row level security;
alter table public.roster_days enable row level security;
alter table public.coverage enable row level security;
alter table public.change_log enable row level security;
