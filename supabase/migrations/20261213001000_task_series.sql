-- Stage 5: recurring tasks.
--
-- A series holds the rules of a recurring task; each occurrence is an ordinary row of
-- tasks with series_id. Only one occurrence is open at a time: completing it creates
-- the next one from the series. spawned_from is unique, so the next occurrence exists
-- at most once, whatever happens: double taps, two devices, undo and done again.

create table public.task_series (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid,
  title text not null check (btrim(title) <> ''),
  notes text,
  due_time time,
  duration_min integer check (duration_min > 0),
  priority smallint not null default 4 check (priority between 1 and 4),
  -- Items of every new occurrence; stored unchecked.
  checklist jsonb not null default '[]' check (jsonb_typeof(checklist) = 'array'),
  -- {freq: daily | weekdays | weekly | monthly, days: 1..7[], day_of_month: 1..31}.
  -- The exact shape is validated by Zod; here only what the next date depends on.
  recurrence jsonb not null check (
    case recurrence ->> 'freq'
      when 'daily' then true
      when 'weekdays' then true
      when 'weekly' then
        case when jsonb_typeof(recurrence -> 'days') = 'array'
          then jsonb_array_length(recurrence -> 'days') between 1 and 7
          else false end
      when 'monthly' then
        case when jsonb_typeof(recurrence -> 'day_of_month') = 'number'
          then (recurrence ->> 'day_of_month')::numeric between 1 and 31
          else false end
      else false
    end
  ),
  -- Reminder time on the day of each occurrence, Bishkek time.
  remind_time time,
  -- An ended series keeps its occurrences linked but creates no new ones.
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, project_id) references public.projects (user_id, id) on delete set null (project_id)
);
create index task_series_project_idx on public.task_series (user_id, project_id);

create trigger task_series_updated_at before update on public.task_series
  for each row execute function public.set_updated_at();

alter table public.task_series enable row level security;
revoke all on public.task_series from anon, authenticated;
grant select, insert, update, delete on public.task_series to authenticated, service_role;
create policy "own rows" on public.task_series for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- The rules now live in task_series. The table has no rows in production yet:
-- there was no way to create a task before this stage.
alter table public.tasks drop column recurrence;

alter table public.tasks
  add column series_id uuid,
  add column spawned_from uuid,
  add unique (user_id, id),
  add unique (spawned_from),
  add foreign key (user_id, series_id)
    references public.task_series (user_id, id) on delete set null (series_id),
  add foreign key (user_id, spawned_from)
    references public.tasks (user_id, id) on delete set null (spawned_from),
  -- The next date is counted from the current one.
  add check (series_id is null or due_date is not null),
  -- A reminder is a moment on the task's day.
  add check (remind_at is null or due_date is not null);
create index tasks_series_idx on public.tasks (user_id, series_id) where series_id is not null;

-- Creates the next occurrence of t's series on p_next_due, once. Returns it, or nothing
-- when t is not recurring or the series has ended.
create function public.spawn_next_task(t public.tasks, p_next_due date)
returns setof public.tasks
language plpgsql
security invoker
set search_path = ''
as $$
declare
  s public.task_series;
begin
  if t.series_id is null then
    return;
  end if;
  select * into s from public.task_series where id = t.series_id;
  if not found or not s.active then
    return;
  end if;
  if p_next_due is null or p_next_due <= t.due_date then
    raise exception 'next occurrence must come after %', t.due_date
      using errcode = '22023';
  end if;

  insert into public.tasks (
    user_id, project_id, title, notes, due_date, due_time, duration_min,
    priority, checklist, remind_at, series_id, spawned_from
  )
  values (
    t.user_id, s.project_id, s.title, s.notes, p_next_due, s.due_time, s.duration_min,
    s.priority, s.checklist,
    -- The app works in Asia/Bishkek (lib/dates.ts).
    (p_next_due + s.remind_time) at time zone 'Asia/Bishkek',
    s.id, t.id
  )
  on conflict (spawned_from) do nothing;

  return query select * from public.tasks where spawned_from = t.id;
end;
$$;

-- Marks the task done. For a recurring task also creates the next occurrence on
-- p_next_due (computed by lib/tasks/recurrence.ts) and returns it.
create function public.complete_task(p_id uuid, p_next_due date default null)
returns setof public.tasks
language plpgsql
security invoker
set search_path = ''
as $$
declare
  t public.tasks;
begin
  -- Locks the row: a second call waits and then finds the task done.
  select * into t from public.tasks where id = p_id for update;
  if not found then
    raise exception 'task not found' using errcode = 'P0002';
  end if;
  if t.status <> 'done' then
    update public.tasks set status = 'done', completed_at = now() where id = p_id;
  end if;
  return query select * from public.spawn_next_task(t, p_next_due);
end;
$$;

-- Undo of complete_task: back to p_status, and the occurrence it created goes away
-- unless it is done itself.
create function public.reopen_task(
  p_id uuid,
  p_status public.task_status default 'todo'
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_status = 'done' then
    raise exception 'reopen to an open status' using errcode = '22023';
  end if;
  perform 1 from public.tasks where id = p_id for update;
  if not found then
    raise exception 'task not found' using errcode = 'P0002';
  end if;
  update public.tasks
  set status = p_status, completed_at = null
  where id = p_id and status = 'done';
  delete from public.tasks where spawned_from = p_id and status <> 'done';
end;
$$;

-- Deletes only this occurrence of a recurring task: the series goes on from p_next_due.
create function public.skip_task(p_id uuid, p_next_due date)
returns setof public.tasks
language plpgsql
security invoker
set search_path = ''
as $$
declare
  t public.tasks;
  next_task public.tasks;
begin
  select * into t from public.tasks where id = p_id for update;
  if not found then
    raise exception 'task not found' using errcode = 'P0002';
  end if;
  select * into next_task from public.spawn_next_task(t, p_next_due);
  delete from public.tasks where id = p_id;
  if next_task.id is not null then
    return next next_task;
  end if;
end;
$$;

-- Moves tasks to other days in one go: [{id, due_date}]. A reminder keeps its time
-- of day; moving to no date drops the time and the reminder.
create function public.set_task_dates(p_changes jsonb)
returns setof public.tasks
language sql
security invoker
set search_path = ''
as $$
  update public.tasks t
  set
    due_date = c.due_date,
    due_time = case when c.due_date is null then null else t.due_time end,
    remind_at = case
      when c.due_date is null or t.remind_at is null then null
      else (c.due_date + (t.remind_at at time zone 'Asia/Bishkek')::time)
        at time zone 'Asia/Bishkek'
    end
  from jsonb_to_recordset(p_changes) as c (id uuid, due_date date)
  where t.id = c.id
  returning t.*;
$$;

revoke all on function public.spawn_next_task(public.tasks, date) from public, anon;
revoke all on function public.complete_task(uuid, date) from public, anon;
revoke all on function public.reopen_task(uuid, public.task_status) from public, anon;
revoke all on function public.skip_task(uuid, date) from public, anon;
revoke all on function public.set_task_dates(jsonb) from public, anon;
grant execute on function public.spawn_next_task(public.tasks, date) to authenticated, service_role;
grant execute on function public.complete_task(uuid, date) to authenticated, service_role;
grant execute on function public.reopen_task(uuid, public.task_status) to authenticated, service_role;
grant execute on function public.skip_task(uuid, date) to authenticated, service_role;
grant execute on function public.set_task_dates(jsonb) to authenticated, service_role;

-- Project progress counts one-off tasks only: a daily task would add a new
-- occurrence every day and the progress would never move.
create or replace view public.project_stats
with (security_invoker = true)
as
select
  p.id as project_id,
  p.user_id,
  coalesce(t.total, 0)::bigint as tasks_total,
  coalesce(t.done, 0)::bigint as tasks_done,
  coalesce(m.income, 0)::bigint as income,
  coalesce(m.expense, 0)::bigint as expense
from public.projects p
left join lateral (
  select
    count(*) as total,
    count(*) filter (where tasks.status = 'done') as done
  from public.tasks
  where tasks.user_id = p.user_id and tasks.project_id = p.id
    and tasks.series_id is null
) t on true
left join lateral (
  select
    sum(tr.amount) filter (where tr.kind = 'income') as income,
    sum(tr.amount) filter (where tr.kind = 'expense') as expense
  from public.transactions tr
  where tr.user_id = p.user_id and tr.project_id = p.id
) m on true;
