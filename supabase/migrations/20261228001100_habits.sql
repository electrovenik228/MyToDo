-- Stage 6: routine.
--
-- habits holds the current goal and schedule. habit_versions remembers what they were
-- on every past day, so changing them never rewrites completed days and streaks.
-- The rule for a day is the latest version with effective_from <= that day.

create table public.habit_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null,
  -- Calendar day in Bishkek.
  effective_from date not null,
  target_min integer not null check (target_min > 0),
  target_max integer check (target_max >= target_min),
  -- 1 = Monday … 7 = Sunday; empty while the habit is archived: a pause is not a miss.
  schedule_days smallint[] not null
    check (schedule_days <@ '{1,2,3,4,5,6,7}'::smallint[] and cardinality(schedule_days) <= 7),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, effective_from),
  foreign key (user_id, habit_id) references public.habits (user_id, id) on delete cascade
);
create index habit_versions_habit_idx on public.habit_versions (user_id, habit_id);

create trigger habit_versions_updated_at before update on public.habit_versions
  for each row execute function public.set_updated_at();

-- Read-only for the app: only the trigger below writes history.
alter table public.habit_versions enable row level security;
revoke all on public.habit_versions from anon, authenticated;
grant select on public.habit_versions to authenticated;
grant select, insert, update, delete on public.habit_versions to service_role;
create policy "own rows" on public.habit_versions for select to authenticated
  using (user_id = (select auth.uid()));

-- The first version starts 7 days before the habit: those days can be logged too.
insert into public.habit_versions (user_id, habit_id, effective_from, target_min, target_max, schedule_days)
select
  user_id, id, (created_at at time zone 'Asia/Bishkek')::date - 7, target_min, target_max,
  case when archived then '{}'::smallint[] else schedule_days end
from public.habits;

-- Security definer: users have no write access to habit_versions.
create function public.save_habit_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Bishkek')::date;
  v_created date := (new.created_at at time zone 'Asia/Bishkek')::date;
  v_from date := v_today;
begin
  if tg_op = 'INSERT' then
    v_from := v_created - 7;
  elsif (new.target_min, new.target_max, new.schedule_days, new.archived)
    is not distinct from (old.target_min, old.target_max, old.schedule_days, old.archived) then
    return null;
  elsif v_created = v_today and not exists (
    select 1 from public.habit_logs l
    where l.habit_id = new.id and l.log_date < v_today and l.value > 0
  ) then
    -- Fixing a fresh habit on its first day: there is no history to protect yet.
    v_from := v_created - 7;
    delete from public.habit_versions where habit_id = new.id;
  end if;

  insert into public.habit_versions
    (user_id, habit_id, effective_from, target_min, target_max, schedule_days)
  values (
    new.user_id, new.id, v_from, new.target_min, new.target_max,
    case when new.archived then '{}'::smallint[] else new.schedule_days end
  )
  on conflict (habit_id, effective_from) do update set
    target_min = excluded.target_min,
    target_max = excluded.target_max,
    schedule_days = excluded.schedule_days;
  return null;
end;
$$;
revoke execute on function public.save_habit_version() from public, anon, authenticated;

create trigger habits_save_version after insert or update on public.habits
  for each row execute function public.save_habit_version();

-- 10 repetitions must not turn into 10 minutes in the history.
create function public.forbid_habit_kind_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'habit kind cannot be changed' using errcode = '23514';
end;
$$;
revoke execute on function public.forbid_habit_kind_change() from public, anon, authenticated;

create trigger habits_kind_fixed before update on public.habits
  for each row when (new.kind is distinct from old.kind)
  execute function public.forbid_habit_kind_change();

-- FR-H-05: a day can be logged up to 7 days back and never ahead, by Bishkek date.
-- The 7-day limit is for signed-in users only. Cascade deletes run as the table owner
-- and pass; the service role passes too, so server code must check the limit itself.
create function public.check_habit_log_date()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Bishkek')::date;
begin
  if tg_op <> 'DELETE' and new.log_date > v_today then
    raise exception 'habit log is in the future' using errcode = '23514';
  end if;
  if current_user = 'authenticated' and (
    (tg_op <> 'DELETE' and new.log_date < v_today - 7)
    or (tg_op <> 'INSERT' and old.log_date < v_today - 7)
  ) then
    raise exception 'habit log is older than 7 days' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
revoke execute on function public.check_habit_log_date() from public, anon, authenticated;

create trigger habit_logs_date_window before insert or update or delete on public.habit_logs
  for each row execute function public.check_habit_log_date();

-- One row per habit with its whole history. Plain habit_logs would hit the API limit
-- of 1000 rows and silently cut streaks short.
create view public.habit_history
with (security_invoker = true)
as
select
  h.id as habit_id,
  h.user_id,
  to_char(h.created_at at time zone 'Asia/Bishkek', 'YYYY-MM-DD') as created_on,
  coalesce(v.versions, '[]'::jsonb) as versions,
  coalesce(l.logs, '{}'::jsonb) as logs
from public.habits h
left join lateral (
  select jsonb_agg(
    jsonb_build_object(
      'effective_from', to_char(hv.effective_from, 'YYYY-MM-DD'),
      'target_min', hv.target_min,
      'target_max', hv.target_max,
      'schedule_days', to_jsonb(hv.schedule_days)
    ) order by hv.effective_from
  ) as versions
  from public.habit_versions hv
  where hv.user_id = h.user_id and hv.habit_id = h.id
) v on true
left join lateral (
  select jsonb_object_agg(to_char(hl.log_date, 'YYYY-MM-DD'), hl.value) as logs
  from public.habit_logs hl
  where hl.user_id = h.user_id and hl.habit_id = h.id and hl.value > 0
) l on true;

revoke all on public.habit_history from anon, authenticated;
grant select on public.habit_history to authenticated, service_role;
