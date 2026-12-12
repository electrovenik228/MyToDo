-- Tasks, goals and habits.

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid,
  title text not null check (btrim(title) <> ''),
  notes text,
  due_date date,
  due_time time,
  duration_min integer check (duration_min > 0),
  priority smallint not null default 4 check (priority between 1 and 4),
  status public.task_status not null default 'todo',
  position numeric not null default 0,
  checklist jsonb not null default '[]' check (jsonb_typeof(checklist) = 'array'),
  -- {freq, days[], day_of_month}; the full shape is validated by Zod.
  recurrence jsonb,
  remind_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Deleting a project keeps its tasks.
  foreign key (user_id, project_id) references public.projects (user_id, id) on delete set null (project_id),
  check (due_time is null or due_date is not null),
  check ((status = 'done') = (completed_at is not null)),
  check (
    recurrence is null
    or coalesce(recurrence ->> 'freq' in ('daily', 'weekdays', 'weekly', 'monthly'), false)
  )
);
create index tasks_due_idx on public.tasks (user_id, due_date, status);
create index tasks_project_idx on public.tasks (user_id, project_id);
create index tasks_completed_idx on public.tasks (user_id, completed_at) where completed_at is not null;
create index tasks_remind_idx on public.tasks (remind_at) where remind_at is not null and status <> 'done';

create trigger tasks_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();

alter table public.tasks enable row level security;
revoke all on public.tasks from anon, authenticated;
grant select, insert, update, delete on public.tasks to authenticated, service_role;
create policy "own rows" on public.tasks for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  period public.goal_period not null,
  period_start date not null,
  title text not null check (btrim(title) <> ''),
  target_value numeric not null check (target_value > 0),
  current_value numeric not null default 0 check (current_value >= 0),
  unit text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Weeks start on Monday, months on the 1st.
  check (
    case period
      when 'week' then extract(isodow from period_start) = 1
      when 'month' then extract(day from period_start) = 1
    end
  )
);
create index goals_period_idx on public.goals (user_id, period, period_start);

create trigger goals_updated_at before update on public.goals
  for each row execute function public.set_updated_at();

alter table public.goals enable row level security;
revoke all on public.goals from anon, authenticated;
grant select, insert, update, delete on public.goals to authenticated, service_role;
create policy "own rows" on public.goals for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (btrim(title) <> ''),
  icon text,
  kind public.habit_kind not null default 'boolean',
  target_min integer not null default 1 check (target_min > 0),
  target_max integer,
  unit text,
  -- 1 = Monday … 7 = Sunday
  schedule_days smallint[] not null default '{1,2,3,4,5,6,7}',
  remind_time time,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  check (target_max >= target_min),
  check (kind <> 'boolean' or (target_min = 1 and target_max is null)),
  check (schedule_days <@ '{1,2,3,4,5,6,7}'::smallint[] and cardinality(schedule_days) between 1 and 7)
);
create index habits_active_idx on public.habits (user_id) where not archived;

create trigger habits_updated_at before update on public.habits
  for each row execute function public.set_updated_at();

alter table public.habits enable row level security;
revoke all on public.habits from anon, authenticated;
grant select, insert, update, delete on public.habits to authenticated, service_role;
create policy "own rows" on public.habits for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id uuid not null,
  log_date date not null,
  value integer not null check (value >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, log_date),
  foreign key (user_id, habit_id) references public.habits (user_id, id) on delete cascade
);
create index habit_logs_habit_idx on public.habit_logs (user_id, habit_id);
create index habit_logs_date_idx on public.habit_logs (user_id, log_date);

create trigger habit_logs_updated_at before update on public.habit_logs
  for each row execute function public.set_updated_at();

alter table public.habit_logs enable row level security;
revoke all on public.habit_logs from anon, authenticated;
grant select, insert, update, delete on public.habit_logs to authenticated, service_role;
create policy "own rows" on public.habit_logs for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
